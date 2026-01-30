
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load env
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });

const BASE_URL = 'http://localhost:5173/api';

const USERS = [
    { role: 'SUPERADMIN', email: process.env.DEFAULT_SUPERADMIN_EMAIL || 'root@secureguard.local', password: process.env.DEFAULT_SUPERADMIN_PASSWORD },
    { role: 'ADMIN', email: process.env.DEFAULT_ADMIN_EMAIL || 'admin@secureguard.local', password: process.env.DEFAULT_ADMIN_PASSWORD },
    { role: 'ANALYST', email: process.env.DEFAULT_ANALYST_EMAIL || 'analyst@secureguard.local', password: process.env.DEFAULT_ANALYST_PASSWORD },
    { role: 'HR', email: process.env.DEFAULT_HR_EMAIL || 'hr@secureguard.local', password: process.env.DEFAULT_HR_PASSWORD },
];

async function login(email, password) {
    try {
        const res = await fetch(`${BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        if (res.status === 200 && data.token) return data.token;
        console.error(`[LOGIN FAIL] ${email}: ${res.status} ${JSON.stringify(data)}`);
        return null;
    } catch (e) {
        console.error(`[LOGIN ERROR] ${email}:`, e.message);
        return null;
    }
}

async function checkAccess(token, method, endpoint, description) {
    try {
        const res = await fetch(`${BASE_URL}${endpoint}`, {
            method,
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        return { status: res.status, ok: res.status !== 403 && res.status !== 401 };
    } catch (e) {
        return { status: 'error', error: e.message };
    }
}

async function run() {
    console.log('--- RBAC VERIFICATION START ---');

    let allPass = true;
    const tokens = {};

    // 1. Get Tokens
    for (const u of USERS) {
        if (!u.password) {
            console.warn(`[SKIP] Missing password for ${u.role}`);
            continue;
        }
        tokens[u.role] = await login(u.email, u.password);
        if (tokens[u.role]) console.log(`[AUTH] ${u.role} Logged in successfully.`);
        else {
            console.error(`[AUTH] ${u.role} Login FAILED.`);
            allPass = false;
        }
    }

    // 2. Test Cases
    const cases = [
        {
            role: 'ANALYST',
            method: 'GET', url: '/users/deleted',
            shouldAllow: false,
            desc: 'Analyst accessing Deleted Users'
        },
        {
            role: 'HR',
            method: 'GET', url: '/users/deleted',
            shouldAllow: true,
            desc: 'HR accessing Deleted Users'
        },
        {
            role: 'ANALYST',
            method: 'POST', url: '/alerts/fake-id/status',
            shouldAllow: true,
            desc: 'Analyst managing Alerts (expect 404/400 but NOT 403)'
        },
        {
            role: 'HR',
            method: 'POST', url: '/alerts/fake-id/status',
            shouldAllow: false,
            desc: 'HR managing Alerts'
        },
        {
            role: 'ADMIN',
            method: 'GET', url: '/users/deleted',
            shouldAllow: true,
            desc: 'Admin accessing Deleted Users'
        }
    ];

    for (const test of cases) {
        if (!tokens[test.role]) continue;
        const result = await checkAccess(tokens[test.role], test.method, test.url, test.desc);

        let pass = false;
        if (test.shouldAllow) {
            // Pass if NOT 403/401 (404/400/200 are "Access Granted" in terms of Middleware)
            // Ideally we get 200, but for 'fake-id' alert update we might get 400 or 404
            pass = (result.status !== 403 && result.status !== 401);
        } else {
            // Should be 403
            pass = result.status === 403;
        }

        console.log(`[RBAC] ${test.desc}: ${pass ? 'PASS' : 'FAIL'} (Status: ${result.status})`);
        if (!pass) allPass = false;
    }

    if (allPass) console.log('\n✅ ALL RBAC TESTS PASSED');
    else {
        console.error('\n❌ SOME TESTS FAILED');
        process.exit(1);
    }
}

run();
