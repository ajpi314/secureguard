
import { dbAll } from './config/db.js';

const checkAllUsers = async () => {
    try {
        console.log('Fetching all users...');
        const users = await dbAll('SELECT id, name, email, role, company_id, password_hash FROM users');
        console.log(JSON.stringify(users.map(u => ({
            email: u.email,
            role: u.role,
            company_id: u.company_id,
            hash_start: u.password_hash ? u.password_hash.substring(0, 15) + '...' : 'NULL'
        })), null, 2));
    } catch (err) {
        console.error('ERROR:', err);
    }
};

checkAllUsers();
