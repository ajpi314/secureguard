
import http from 'http';
import { randomUUID } from 'crypto';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const CONFIG = {
    target: {
        hostname: '127.0.0.1', // Force IPv4
        port: 4000,
        path: '/api/telemetry',
        method: 'POST'
    },
    durationSeconds: 60, // Full Run
    targetRPS: 50,      // High Load
    apiKey: process.env.PILOT_API_KEY || process.env.API_KEY || ''
};

const stats = {
    totalRequests: 0,
    success: 0,
    errors: 0,
    latencies: []
};

const generatePayload = () => JSON.stringify({
    deviceId: `load-test-${randomUUID()}`,
    companyId: 'org-default', // Correct ID from initDb
    hostname: 'stress-host',
    username: 'stress-user',
    os: 'Windows 10',
    agentVersion: '1.0.0',
    metrics: {
        deltaSent: Math.floor(Math.random() * 5000),
        deltaRecv: Math.floor(Math.random() * 5000)
    },
    bytesSentTotal: 100000,
    bytesRecvTotal: 100000,
    topProcesses: [],
    connections: []
});

const sendRequest = () => {
    return new Promise((resolve) => {
        const start = process.hrtime();
        const payload = generatePayload();

        const req = http.request({
            ...CONFIG.target,
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload),
                'x-api-key': CONFIG.apiKey
            }
        }, (res) => {
            res.on('data', () => { }); // Consume stream
            res.on('end', () => {
                const diff = process.hrtime(start);
                const latencyMs = (diff[0] * 1000) + (diff[1] / 1e6);

                stats.totalRequests++;
                stats.latencies.push(latencyMs);

                if (res.statusCode >= 200 && res.statusCode < 300) {
                    stats.success++;
                } else {
                    stats.errors++;
                    console.error(`Status Error: ${res.statusCode}`);
                }
                resolve();
            });
        });

        req.on('error', (e) => {
            console.error(`Request error: ${e.message} (${e.code})`);
            stats.errors++;
            resolve();
        });

        req.write(payload);
        req.end();
    });
};

const runLoadTest = async () => {
    console.log(`Starting Load Test against ${CONFIG.target.hostname}:${CONFIG.target.port}...`);
    console.log(`Target RPS: ${CONFIG.targetRPS}`);
    console.log(`Duration: ${CONFIG.durationSeconds}s`);

    const startTime = Date.now();
    let interval;

    // Reporting Loop
    const reportInterval = setInterval(() => {
        const elapsed = (Date.now() - startTime) / 1000;
        const currentRPS = elapsed > 0 ? stats.totalRequests / elapsed : 0;
        console.log(`T+${elapsed.toFixed(0)}s | Avg RPS: ${currentRPS.toFixed(2)} | Success: ${stats.success} | Errors: ${stats.errors}`);
    }, 2000);

    // Request Generation Loop
    const intervalMs = 1000 / CONFIG.targetRPS;

    interval = setInterval(() => {
        sendRequest();
    }, intervalMs);

    // Stop after duration
    setTimeout(() => {
        clearInterval(interval);
        clearInterval(reportInterval);

        // Wait a bit for pending requests
        setTimeout(() => {
            printFinalStats();
            process.exit(stats.errors > 0 ? 1 : 0);
        }, 2000);
    }, CONFIG.durationSeconds * 1000);
};

const printFinalStats = () => {
    console.log('\n--- Final Results ---');
    console.log(`Total Requests: ${stats.totalRequests}`);
    console.log(`Success: ${stats.success}`);
    console.log(`Errors: ${stats.errors}`);

    if (stats.latencies.length > 0) {
        stats.latencies.sort((a, b) => a - b);
        const avg = stats.latencies.reduce((a, b) => a + b, 0) / stats.latencies.length;
        const p95 = stats.latencies[Math.floor(stats.latencies.length * 0.95)];
        const max = stats.latencies[stats.latencies.length - 1];

        console.log(`Average Latency: ${avg.toFixed(2)}ms`);
        console.log(`p95 Latency: ${p95.toFixed(2)}ms`);
        console.log(`Max Latency: ${max.toFixed(2)}ms`);

        if (p95 > 200) {
            console.error('FAIL: p95 Latency > 200ms');
        } else if (stats.errors > 0) {
            console.error('FAIL: Errors detected');
        } else {
            console.log('PASS: Load Test Passed');
        }
    }
};

runLoadTest();
