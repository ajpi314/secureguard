import fetch from 'node-fetch';

const TARGET_URL = 'http://localhost:4000/api/auth/login';
const ITERATIONS = 50;

// The "Big List of Naughty Strings" (Representative Subset)
const NAUGHTY_STRINGS = [
    undefined, null, true, false, 0, 1, -1, 10e50,
    "", " ", "\t", "\n", "\r\n",
    "null", "undefined", "[object Object]",
    "<script>alert(1)</script>", // XSS
    "' OR 1=1 --", // SQLi
    "admin' --",
    "../../etc/passwd", // Path Traversal
    "A".repeat(10000), // Buffer Overflow (Small)
    "A".repeat(10 * 1024 * 1024), // 10MB Payload
    "🎉".repeat(1000), // Unicode Flood
    "¥·£·€·$", // Currency
    "{\"broken\": json", // Malformed JSON
    { nested: { deeper: { and: { deeper: "value" } } } }, // Deep nesting
    Array(1000).fill("data"), // Large Array
];

async function fuzz() {
    console.log(`[FUZZ] Starting Stress Test against ${TARGET_URL}`);
    console.log(`[FUZZ] Payloads: ${NAUGHTY_STRINGS.length} types. Iterations: ${ITERATIONS}`);

    let crashes = 0;
    let handledErrors = 0;
    let successes = 0;

    for (let i = 0; i < ITERATIONS; i++) {
        // Pick random payload for 'email' and 'password'
        const payload = {
            email: NAUGHTY_STRINGS[Math.floor(Math.random() * NAUGHTY_STRINGS.length)],
            password: NAUGHTY_STRINGS[Math.floor(Math.random() * NAUGHTY_STRINGS.length)]
        };

        // Occasional "Type Mismatch" (Send literal string instead of JSON object)
        const bodyToSend = Math.random() > 0.9
            ? "THIS IS NOT JSON"
            : JSON.stringify(payload);

        try {
            const start = Date.now();
            const res = await fetch(TARGET_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: bodyToSend
            });
            const duration = Date.now() - start;

            if (res.status >= 500) {
                console.log(`[FAIL] 500 Error detected! Payload: ${JSON.stringify(payload).slice(0, 50)}...`);
                crashes++;
            } else if (res.status >= 400) {
                // 4xx is GOOD (Handled)
                // process.stdout.write('.');
                handledErrors++;
            } else {
                console.log(`[UNK] Unexpected Success (200)? Payload: ${JSON.stringify(payload)}`);
                successes++;
            }

        } catch (err) {
            console.error(`[CRASH] Connection Failed! Backend might be down. Error: ${err.message}`);
            crashes++;
            // Try to wait a bit if server crashed
            await new Promise(r => setTimeout(r, 1000));
        }
    }

    console.log('\n--- FUZZING REPORT ---');
    console.log(`Total Requests: ${ITERATIONS}`);
    console.log(`✅ Handled (4xx): ${handledErrors}`);
    console.log(`❌ Server Errors (5xx): ${crashes}`);
    console.log(`❓ Unexpected 2xx: ${successes}`);

    if (crashes > 0) {
        console.log('RESULT: ⚠️ VULNERABLE or UNSTABLE');
        process.exit(1);
    } else {
        console.log('RESULT: ✅ ROBUST');
        process.exit(0);
    }
}

fuzz();
