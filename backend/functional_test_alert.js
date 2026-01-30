
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load env
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });

const BASE_URL = 'http://localhost:5173/api'; // Use Proxy
const DEVICE_ID = 'test-device-audit-1';
const API_KEY = process.env.API_KEY;

// 1. Ingest Telemetry (Late Arrival Logic)
async function ingestTelemetry() {
    const payload = {
        deviceId: DEVICE_ID,
        companyId: 'org-default',
        attendanceConfig: {
            shiftStart: '09:00',
            shiftEnd: '18:00',
            toleranceMinutes: 15
        },
        metrics: {
            cpu: 10,
            ram: 20
        }
    };

    // We rely on the backend "Date.now()" so we can't easily force "Late" 
    // unless we mock the backend time or if the current real time is "Late".
    // 
    // ALTERNATIVE: triggering a "High Risk" score via "Suspicious Process" 
    // to verify alerts appear generally.

    // Let's add a suspicious process to force risk > 60
    payload.topProcesses = [
        { name: 'mimikatz.exe', pid: 1234 }
        // Assuming mimikatz is in the default risky_categories or we can rely on generic risk
    ];

    // Actually, let's use the 'late_arrival' IF the current time allows, 
    // but to be safe/deterministic, we'll force a high risk score via data.
    // The previous test suite mocked time. Here we are live.

    // Let's just create a generic HIGH volume upload to trigger 'upload_spike' 
    // if configured, or just trust 'evaluateRisk' returns *something*.

    // BETTER: Use 'connections' known to be risky if we have a blacklist? 
    // Or just check if the ingestion returns 200 and a riskScore.

    try {
        const res = await fetch(`${BASE_URL}/telemetry`, {
            method: 'POST',
            headers: {
                'x-api-key': API_KEY,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        console.log('[TELEMETRY] Response:', res.status, data);
        return data;
    } catch (e) {
        console.error('[TELEMETRY] Error:', e.message);
    }
}

async function checkAlerts(token) {
    try {
        const res = await fetch(`${BASE_URL}/alerts?deviceId=${DEVICE_ID}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        console.log(`[ALERTS] Found ${data.alerts?.length || 0} alerts for device ${DEVICE_ID}`);
        if (data.alerts?.length > 0) {
            console.log('Sample Alert:', JSON.stringify(data.alerts[0], null, 2));
        }
    } catch (e) {
        console.error('[ALERTS] Error:', e.message);
    }
}

// Login as Admin to check alerts
async function getAdminToken() {
    const res = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: process.env.DEFAULT_ADMIN_EMAIL || 'admin@secureguard.local',
            password: process.env.DEFAULT_ADMIN_PASSWORD
        })
    });
    const data = await res.json();
    return data.token;
}

async function run() {
    console.log('--- TELEMETRY & ALERT FLOW ---');
    console.log('1. Sending Telemetry...');
    await ingestTelemetry();

    console.log('2. checking Alerts...');
    const token = await getAdminToken();
    if (token) {
        await checkAlerts(token);
    } else {
        console.error('Failed to get Admin token');
    }
}

run();
