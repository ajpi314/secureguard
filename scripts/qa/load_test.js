const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '../backend/.env');
// Hardcoded key to match DB record for org-default
let API_KEY = 'changeme-api-key';

const BASE_URL = 'http://localhost:4000/api';
// Increased concurrency for demonstration (User Request: 1000 style load)
// Note: 1000 might hit OS file limits on Windows, safe limit 500 for demo
const CONCURRENT_AGENTS = 500;
const REQUESTS_PER_AGENT = 5;
const DELAY_MS = 50;

const log = (msg) => console.log(`[LOAD-TEST] ${msg}`);

const sendTelemetry = async (agentId) => {
    const payload = {
        deviceId: `load-test-agent-${agentId}`,
        hostname: `LOAD-TEST-HOST-${agentId}`,
        companyId: 'org-default',
        os: 'Windows 11 LoadTest',
        ip: `10.0.0.${agentId}`,
        cpu_usage: Math.floor(Math.random() * 100),
        ram_usage: Math.floor(Math.random() * 100),
        disk_usage: Math.floor(Math.random() * 100),
        bytesSentTotal: 1000 + Math.floor(Math.random() * 5000),
        bytesRecvTotal: 2000 + Math.floor(Math.random() * 5000),
        timestamp: new Date().toISOString()
    };

    try {
        const start = performance.now();
        const res = await fetch(`${BASE_URL}/telemetry`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': API_KEY
            },
            body: JSON.stringify(payload)
        });
        const Duration = (performance.now() - start).toFixed(2);

        if (res.ok) return { success: true, duration: Duration, status: res.status };
        const text = await res.text();
        console.log(`[FAIL] ${res.status}: ${text}`);
        return { success: false, duration: Duration, status: res.status, error: text };
    } catch (err) {
        return { success: false, duration: 0, error: err.message };
    }
};

const runAgent = async (id) => {
    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < REQUESTS_PER_AGENT; i++) {
        const result = await sendTelemetry(id);
        if (result.success) successCount++;
        else failCount++;
        // Small delay
        await new Promise(r => setTimeout(r, Math.random() * DELAY_MS));
    }
    return { id, successCount, failCount };
};

const startLoadTest = async () => {
    log(`Starting Stress Test: ${CONCURRENT_AGENTS} Agents x ${REQUESTS_PER_AGENT} Requests`);

    const agents = [];
    const startTime = performance.now();

    for (let i = 0; i < CONCURRENT_AGENTS; i++) {
        agents.push(runAgent(i));
    }

    const results = await Promise.all(agents);
    const endTime = performance.now();

    const totalRequests = CONCURRENT_AGENTS * REQUESTS_PER_AGENT;
    const totalSuccess = results.reduce((acc, r) => acc + r.successCount, 0);
    const totalFail = results.reduce((acc, r) => acc + r.failCount, 0);
    const totalTime = ((endTime - startTime) / 1000).toFixed(2);
    const rps = (totalRequests / totalTime).toFixed(2);

    log('xxx TEST COMPLETE xxx');
    log(`Total Requests: ${totalRequests}`);
    log(`Successful:     ${totalSuccess} ✅`);
    log(`Failed:         ${totalFail} ❌`);
    log(`Total Time:     ${totalTime}s`);
    log(`Throughput:     ${rps} Req/sec`);

    if (totalFail > 0) {
        console.error('⚠️ Load Test had failures.');
        console.log('Ensure the server is running and API_KEY is correct.');
        process.exit(1);
    } else {
        console.log('✅ Load Test Passed with 100% Success.');
    }
};

startLoadTest();
