
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load env
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });

const BASE_URL = 'http://localhost:5173/api';

async function testRateLimit() {
    console.log('\n--- 1. RATE LIMIT TEST (Auth) ---');
    const MAX_ATTEMPTS = 110;
    console.log(`Sending up to ${MAX_ATTEMPTS} login requests...`);

    let blocked = false;
    for (let i = 1; i <= MAX_ATTEMPTS; i++) {
        try {
            const res = await fetch(`${BASE_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: 'fake@spam.com', password: 'random' }) // Invalid creds, but hits DB/Auth logic
            });
            if (res.status === 429) {
                console.log(`✅ Request ${i} BLOCKED with 429 (Too Many Requests). Rate Limit Active.`);
                blocked = true;
                break;
            }
            if (i % 20 === 0) process.stdout.write(`${i}..`);
        } catch (e) {
            console.error('Network Error:', e.message);
            break;
        }
    }
    if (!blocked) console.warn('⚠️ Rate limit did not trigger within 110 requests. Check env RATE_LIMIT_LOGIN_MAX.');
}

async function testApiKey() {
    console.log('\n--- 2. API KEY SECURITY ---');

    // Case A: No Key
    const res1 = await fetch(`${BASE_URL}/telemetry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: 'test' })
    });
    const log1 = `No Key: ${res1.status}`;
    if (res1.status === 401 || res1.status === 403) console.log(`✅ ${log1} (Blocked)`);
    else console.error(`❌ ${log1} (Allowed?)`);

    // Case B: Bad Key
    const res2 = await fetch(`${BASE_URL}/telemetry`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-api-key': 'INVALID_KEY_123'
        },
        body: JSON.stringify({ deviceId: 'test' })
    });
    const log2 = `Bad Key: ${res2.status}`;
    if (res2.status === 401 || res2.status === 403) console.log(`✅ ${log2} (Blocked)`);
    else console.error(`❌ ${log2} (Allowed?)`);
}

async function testMalformed() {
    console.log('\n--- 3. MALFORMED PAYLOAD RESILIENCE ---');

    const key = process.env.API_KEY;

    // Case A: Invalid JSON body (Fetch logic actually prevents sending invalid JSON string as body easily unless we manually construct stream, 
    // but sending wrong types is easier).
    // Let's send a String where an Object is expected or missing fields.

    const res1 = await fetch(`${BASE_URL}/telemetry`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-api-key': key
        },
        body: JSON.stringify({
            deviceId: 'test-malformed',
            // Missing metrics, etc.
            metrics: "This should be an object"
        })
    });

    // The server should probably 400 or 500, but NOT output a stack trace to the user (500 is okay if handled, 400 is better).
    // If Joi validation is active, it should be 400.
    console.log(`Malformed Body Status: ${res1.status}`);
    if (res1.status === 400) console.log('✅ Correctly rejected as 400 Bad Request.');
    else if (res1.status === 500) console.warn('⚠️ Server returned 500 (Internal Error). Check logs for unhandled exception.');
    else console.log(`⚠️ received ${res1.status}`);
}

async function run() {
    await testApiKey();
    await testMalformed();
    // Rate limit last as it might block IP
    await testRateLimit();
}

run();
