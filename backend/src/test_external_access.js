
import fetch from 'node-fetch';
import https from 'https';

const LOCAL_API = 'http://localhost:4000/api';
const PUBLIC_API = 'https://34.46.166.140.nip.io/api';
const CREDENTIALS = {
    email: 'employee@secureguard.local',
    password: 'EmployeePassword123!'
};

const agent = new https.Agent({
    rejectUnauthorized: false // Ignore self-signed/untrusted certs for this test
});

const testExternal = async () => {
    console.log('--- TESTING PUBLIC HTTPS ACCESS VIA NGINX ---');

    // 1. Get Token Locally
    console.log('1. Getting Token from Localhost...');
    const loginRes = await fetch(`${LOCAL_API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(CREDENTIALS)
    });
    const loginData = await loginRes.json();
    if (!loginData.token) {
        console.error('FAILED TO GET TOKEN LOCALLY');
        process.exit(1);
    }
    const token = loginData.token;
    console.log('Token acquired.');

    // 2. Hit Public Endpoint
    console.log(`2. Requesting ${PUBLIC_API}/users?companyId=org-default...`);
    try {
        const res = await fetch(`${PUBLIC_API}/users?companyId=org-default`, {
            headers: { 'Authorization': `Bearer ${token}` },
            agent: agent
        });

        console.log(`STATUS: ${res.status}`);
        if (res.ok) {
            console.log('✅ SUCCESS: Public endpoint accepted token.');
        } else {
            console.log('❌ FAILED:');
            console.log(await res.text());
        }
    } catch (err) {
        console.error('NETWORK ERROR:', err.message);
    }
};

testExternal();
