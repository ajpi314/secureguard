
import { dbRun } from './config/db.js';
import { hashPassword } from './utils/security.js';

const NEW_PASSWORD = 'uGnZGxGG@mxpti2NBb';

const resetPassword = async () => {
    try {
        console.log('Resetting password for root@secureguard.local...');
        const hashed = hashPassword(NEW_PASSWORD);
        await dbRun(`UPDATE users SET password_hash = ? WHERE email = ?`, [hashed, 'root@secureguard.local']);
        console.log('PASSWORD_RESET_SUCCESS');
    } catch (err) {
        console.error('ERROR:', err);
    }
};

resetPassword();
