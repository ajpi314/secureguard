
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { dbGet } from './src/config/db.js';

// Setup Mock Env for DB
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });
process.env.DB_PROVIDER = 'sqlite';

const BASE_URL = 'http://localhost:5173/api';

async function testPolicyAutomation() {
    console.log('--- POLICY AUTOMATION VERIFICATION ---');

    // Fetch correct key
    let API_KEY = process.env.API_KEY;
    try {
        const company = await dbGet('SELECT * FROM companies WHERE id = ?', ['org-default']);
        if (company && company.api_key) {
            API_KEY = company.api_key;
        }
    } catch (e) {
        console.warn('DB Fetch failed, using env key');
    }

    if (!API_KEY) API_KEY = 'a57ef7de031dffbfd3faf9900011a2f9b65b2a81d725f3f703b8df42b6c72107';
    console.log(`Using Key: ${API_KEY.substring(0, 5)}...`);

    // 1. Sensitive File Access
    console.log('\n[Scenario 1] Agent interacts with sensitive system file...');
    const payload1 = {
        deviceId: 'auto-test-device-1',
        companyId: 'org-default',
        recentWorkFiles: ['C:\\Windows\\System32\\cmd.exe'],
        metrics: { cpu: 10, ram: 20 },
        bytesSentTotal: 1000,
        bytesRecvTotal: 2000
    };

    try {
        const res1 = await fetch(`${BASE_URL}/telemetry`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY },
            body: JSON.stringify(payload1)
        });

        const data1 = await res1.json();
        console.log(`[Response 1] Status: ${res1.status}`, JSON.stringify(data1));

        if (data1.riskScore > 50) {
            console.log(`✅ Policy Engine flagged Sensitive File correctly. Risk Score: ${data1.riskScore}`);
        } else {
            console.warn(`❌ Policy Engine MISSED Sensitive File. Risk Score: ${data1.riskScore}`);
        }
    } catch (e) { console.error(e); }

    // 2. Risky Browsing Category
    console.log('\n[Scenario 2] Agent accesses risky gambling site (via DNS/Estats)...');
    const payload2 = {
        deviceId: 'auto-test-device-1',
        companyId: 'org-default',
        connections: [
            { remoteIp: '1.2.3.4', domain: 'poker-online.com', category: 'gambling', bytesSent: 1000, bytesRecv: 2000 }
        ],
        metrics: { cpu: 10, ram: 20 },
        bytesSentTotal: 5000,
        bytesRecvTotal: 6000
    };

    try {
        const res2 = await fetch(`${BASE_URL}/telemetry`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY },
            body: JSON.stringify(payload2)
        });

        const data2 = await res2.json();
        console.log(`[Response 2] Status: ${res2.status}`, JSON.stringify(data2));

        if (data2.riskScore > 50) {
            console.log(`✅ Policy Engine flagged Risky Category (Gambling). Risk Score: ${data2.riskScore}`);
        } else {
            console.warn(`❌ Policy Engine MISSED Risky Category. Risk Score: ${data2.riskScore}`);
        }
    } catch (e) { console.error(e); }
}

testPolicyAutomation().catch(console.error);
