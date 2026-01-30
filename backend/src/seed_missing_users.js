
import { dbGet, dbRun } from './config/db.js';
import { hashPassword } from './utils/security.js';
import { v4 as uuidv4 } from 'uuid';

const USERS = [
    { email: 'admin@secureguard.local', password: 'kVX$GX5keBMGVGmXfZ', name: 'Admin User', role: 'ADMIN', companyId: 'org-default' },
    { email: 'analyst@secureguard.local', password: 'GEWREn9S%rCKyjAD3m', name: 'Analyst User', role: 'ANALYST', companyId: 'org-default' },
    { email: 'hr@secureguard.local', password: 'Z7dV%2mre$5ufKf3t_', name: 'HR Manager', role: 'HR', companyId: 'org-default' },
    { email: 'employee@secureguard.local', password: 'EmployeePassword123!', name: 'Employee User', role: 'USER', companyId: 'org-default' },
    { email: 'superadmin@secureguard.local', password: 'SuperPassword123!', name: 'Super Admin', role: 'SUPERADMIN', companyId: 'org-default' }
];

const seedUsers = async () => {
    console.log('Starting user seed...');

    // Ensure company exists
    const company = await dbGet('SELECT id FROM companies WHERE id = ?', ['comp-001']);
    if (!company) {
        console.log('Creating default company...');
        await dbRun('INSERT INTO companies (id, name, plan, created_at) VALUES (?, ?, ?, ?)', ['comp-001', 'SecureGuard Demo', 'enterprise', Date.now()]);
    }

    for (const u of USERS) {
        const existing = await dbGet('SELECT id FROM users WHERE email = ?', [u.email]);
        const hashed = hashPassword(u.password);

        if (existing) {
            console.log(`Updating password for ${u.email}...`);
            await dbRun('UPDATE users SET password_hash = ?, company_id = ?, role = ? WHERE id = ?', [hashed, u.companyId, u.role, existing.id]);
        } else {
            console.log(`Creating user ${u.email}...`);
            const id = `user-${uuidv4()}`;
            await dbRun(
                'INSERT INTO users (id, email, password_hash, name, role, company_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [id, u.email, hashed, u.name, u.role, u.companyId, Date.now()]
            );
        }
    }
    console.log('SEED_COMPLETE');
};

seedUsers();
