import fetch from 'node-fetch';

const HEALTH_URL = process.env.HEALTH_URL || 'http://localhost:4000/api/health';

async function checkHealth() {
    try {
        const start = Date.now();
        const res = await fetch(HEALTH_URL, { timeout: 5000 });
        const duration = Date.now() - start;

        if (res.ok) {
            const data = await res.json();
            console.log(`[PASS] Health Check OK (${duration}ms):`, JSON.stringify(data));
            process.exit(0);
        } else {
            console.error(`[FAIL] Health Check returned status ${res.status}`);
            process.exit(1);
        }
    } catch (err) {
        console.error(`[FAIL] Network Error or Timeout connecting to ${HEALTH_URL}:`, err.message);
        process.exit(1);
    }
}

checkHealth();
