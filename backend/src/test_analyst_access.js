
import fetch from 'node-fetch';

const BASE_URL = 'http://localhost:4000/api';
const CREDENTIALS = {
    email: 'analyst@secureguard.local',
    password: 'GEWREn9S%rCKyjAD3m'
};

const testAccess = async () => {
    console.log('--- TESTING ANALYST ACCESS ---');

    // 1. Login
    console.log(`Logging in as ${CREDENTIALS.email}...`);
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(CREDENTIALS)
    });

    const loginData = await loginRes.json();
    if (!loginRes.ok) {
        console.error('LOGIN FAILED:', loginData);
        process.exit(1);
    }
    console.log('LOGIN SUCCESS. Token obtained.');
    const token = loginData.token;

    // 2. Test Get Company (List)
    console.log('\nRequesting GET /companies...');
    const listRes = await fetch(`${BASE_URL}/companies`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    console.log(`STATUS: ${listRes.status}`);
    const listData = await listRes.json();
    console.log('RESPONSE:', JSON.stringify(listData, null, 2).substring(0, 500) + '...');

    // 3. Test Get Specific Company
    const companyId = 'org-default';
    console.log(`\nRequesting GET /companies/${companyId}/schedule...`);
    const scheduleRes = await fetch(`${BASE_URL}/companies/${companyId}/schedule`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    console.log(`STATUS: ${scheduleRes.status}`);
    if (!scheduleRes.ok) {
        console.log('ERROR BODY:', await scheduleRes.text());
    } else {
        console.log('ACCESS GRANTED');
    }
};

testAccess();
