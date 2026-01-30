
import { dbGet } from './config/db.js';

const checkUser = async () => {
    try {
        const user = await dbGet('SELECT * FROM users WHERE email = ?', ['root@secureguard.local']);
        if (user) {
            console.log('USER_FOUND:', user.email, 'ID:', user.id, 'HASH:', user.password_hash.substring(0, 10) + '...');
        } else {
            console.log('USER_NOT_FOUND');
        }
    } catch (err) {
        console.error('ERROR:', err);
    }
};

checkUser();
