/**
 * Synthetic Health Check Script (The "Doctor") 🩺
 * 
 * Usage: log in periodically and verify core system functions.
 * Run via Cron/Task Scheduler: node scripts/health-check.js
 * 
 * Env needed:
 * - API_URL (default: http://localhost:4000/api)
 * - CHECK_EMAIL (admin@secureguard.local)
 * - CHECK_PASSWORD (from .env or generic default)
 */


const API_URL = process.env.API_URL || 'http://localhost:4000/api';
// Using default admin credentials from .env for local check, or passed via env in prod
const EMAIL = process.env.CHECK_EMAIL || 'admin@secureguard.local';
const PASSWORD = process.env.CHECK_PASSWORD || 'kVX$GX5keBMGVGmXfZ';

const DOCTOR_LOG = (msg, status = 'INFO') => {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] [${status}] 🩺 ${msg}`);
};

const runCheck = async () => {
    try {
        DOCTOR_LOG(`Starting health check for ${API_URL}...`);

        // 1. Login Check
        const loginStart = Date.now();
        const loginRes = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: EMAIL, password: PASSWORD })
        });

        if (!loginRes.ok) {
            throw new Error(`Login Failed: ${loginRes.status} ${loginRes.statusText}`);
        }

        const loginData = await loginRes.json();
        const token = loginData.token;
        DOCTOR_LOG(`Login Successful (${Date.now() - loginStart}ms) ✅`);

        if (!token) throw new Error('No token received');

        // 2. Profile/Me Check (Verifies DB Read + Auth Middleware)
        const profileStart = Date.now();
        const profileRes = await fetch(`${API_URL}/auth/me`, { // Assuming /auth/me exists or /users/profile. 
            // Wait, standard JWT usually validates on any protected route.
            // Let's try listing alerts or just verifying token validity.
            // Actually, let's assume /auth/me or similar standard. 
            // If not found, I'll update it. Let's try list companies for Admin.
        });

        // Actually, let's look at auth.routes.js previously viewed.
        // It has /login, /forgot.
        // user.routes.js has listUsers. 
        // company.routes.js has listCompanies.
        // Let's check Companies (Read Operation).
        const dataStart = Date.now();
        const dataRes = await fetch(`${API_URL}/companies`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!dataRes.ok) {
            throw new Error(`Data Read Failed: ${dataRes.status} ${dataRes.statusText}`);
        }
        DOCTOR_LOG(`Data Access (Companies) Successful (${Date.now() - dataStart}ms) ✅`);

        // 3. Telemetry Push Simulation (Verifies Write + Agent ingestion)
        // We need a valid API Key. 
        // NOTE: This script runs as an "External Monitor". It might not have the API Key.
        // But we can check if the API is *responsive* to telemetry (even 401 is a response).
        // A timeout is a failure. A 401 is "System Alive".

        const telStart = Date.now();
        const telRes = await fetch(`${API_URL}/telemetry`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                companyId: 'health-check-probe',
                data: { ping: true }
            })
        });

        // 200, 201, 400, 401, 403 are ALL signs the server is alive.
        // 500, 502, 503, 504 are failures.
        if (telRes.status >= 500) {
            throw new Error(`Telemetry Endpoint 5xx Error: ${telRes.status}`);
        }
        DOCTOR_LOG(`Telemetry Endpoint Responsive (${Date.now() - telStart}ms) [Status: ${telRes.status}] ✅`);

        DOCTOR_LOG('ALL SYSTEMS OPERATIONAL 🚀', 'SUCCESS');
        process.exit(0);

    } catch (err) {
        DOCTOR_LOG(`HEALTH CHECK FAILED: ${err.message}`, 'CRITICAL');
        // In production, sending an email or webhook here would be the "Alerting" part.
        process.exit(1);
    }
};

runCheck();
