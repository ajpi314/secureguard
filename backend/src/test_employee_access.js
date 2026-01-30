
import fetch from 'node-fetch';

const BASE_URL = 'http://localhost:4000/api';
const CREDENTIALS = {
    email: 'employee@secureguard.local',
    password: 'EmployeePassword123!'
};

const testAccess = async () => {
    console.log('--- TESTING EMPLOYEE (USER ROLE) ACCESS - FULL DASHBOARD CHECK ---');

    // 1. Login
    console.log(`Logging in as ${CREDENTIALS.email}...`);
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(CREDENTIALS)
    });

    if (!loginRes.ok) {
        console.error('LOGIN FAILED:', await loginRes.text());
        process.exit(1);
    }
    const loginData = await loginRes.json();
    console.log('LOGIN SUCCESS. Token obtained.');
    const token = loginData.token;
    const companyId = 'org-default';

    // Helper function for checks
    const checkEndpoint = async (name, url) => {
        console.log(`\n[TEST] ${name} (${url})...`);
        try {
            const res = await fetch(`${BASE_URL}${url}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                console.log(`✅ ACCESS GRANTED (${res.status})`);
            } else {
                console.error(`❌ DENIED (${res.status}):`, await res.text());
            }
        } catch (err) {
            console.error(`❌ CRITICAL ERROR:`, err.message);
        }
    };

    // 2. Systematic Check of All Dashboard Modules
    await checkEndpoint('Companies List', '/companies');
    await checkEndpoint('Policy Config', `/companies/${companyId}/policy-config`);
    await checkEndpoint('Audit Logs', `/audit?companyId=${companyId}&limit=5`);
    await checkEndpoint('Users List', `/users?companyId=${companyId}`);

    // New checks for previously untested modules
    await checkEndpoint('Alerts', `/alerts?companyId=${companyId}`);
    await checkEndpoint('Devices', `/devices?companyId=${companyId}`);
    await checkEndpoint('Destinations', `/destinations`);
    await checkEndpoint('Telemetry', `/telemetry?deviceId=test-device&limit=5`);
};

testAccess();
