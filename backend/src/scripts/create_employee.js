
import { dbRun, dbGet } from '../config/db.js';
import { hashPassword } from '../utils/security.js';
import { v4 as uuidv4 } from 'uuid';

const createEmployee = async () => {
    const email = 'employee@secureguard.local';
    const password = 'EmployeePassword123!';
    const role = 'USER';
    const name = 'Empleado Demo';
    const companyId = 'org-default';

    console.log(`Checking if ${email} exists...`);
    const existing = await dbGet('SELECT id FROM users WHERE email = ?', [email]);
    if (existing) {
        console.log('User already exists.');
        return;
    }

    console.log('Creating user...');
    await dbRun(
        `INSERT INTO users (id, company_id, name, email, role, password_hash, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [uuidv4(), companyId, name, email, role, hashPassword(password), Date.now()]
    );
    console.log('User created successfully.');
};

createEmployee().catch(console.error);
