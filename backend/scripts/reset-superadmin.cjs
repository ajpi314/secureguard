const path = require('path');
const dotenv = require('dotenv');
const sqlite3 = require('sqlite3');
const crypto = require('crypto');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const email = (process.env.DEFAULT_SUPERADMIN_EMAIL || 'root@secureguard.local').toLowerCase();
const password = process.env.DEFAULT_SUPERADMIN_PASSWORD;
if (!password) {
  console.error('Missing DEFAULT_SUPERADMIN_PASSWORD in backend/.env');
  process.exit(1);
}
const passwordSalt = process.env.PASSWORD_SALT || 'secureguard-salt';
const iterations = Number(process.env.PASSWORD_HASH_ITERATIONS || 120000);
const keylen = Number(process.env.PASSWORD_HASH_KEYLEN || 32);
const digest = process.env.PASSWORD_HASH_DIGEST || 'sha256';
const dbPath = process.env.DB_PATH || './data/secureguard.db';

const salt = crypto.randomBytes(16).toString('hex');
const derived = crypto.pbkdf2Sync(
  `${password}${passwordSalt}`,
  salt,
  Math.max(1, iterations),
  Math.max(16, keylen),
  digest
).toString('hex');
const hash = `pbkdf2$${iterations}$${salt}$${derived}`;

const db = new sqlite3.Database(path.join(__dirname, '..', dbPath));
db.get('SELECT id FROM users WHERE lower(email) = ?', [email], (err, row) => {
  if (err) {
    console.error('lookup_failed', err.message);
    process.exitCode = 1;
    return db.close();
  }
  if (row?.id) {
    return db.run(
      'UPDATE users SET password_hash = ? WHERE lower(email) = ?',
      [hash, email],
      function onUpdate(updateErr) {
        if (updateErr) {
          console.error('update_failed', updateErr.message);
          process.exitCode = 1;
        } else {
          console.log(`updated ${this.changes} user(s) for ${email}`);
        }
        db.close();
      }
    );
  }
  const now = Date.now();
  const userId = `user-${crypto.randomUUID()}`;
  db.run(
    `INSERT INTO users (id, company_id, name, email, role, password_hash, created_at, last_login)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [userId, 'org-default', 'SuperAdmin', email, 'SUPERADMIN', hash, now, null],
    function onInsert(insertErr) {
      if (insertErr) {
        console.error('insert_failed', insertErr.message);
        process.exitCode = 1;
      } else {
        console.log(`created ${this.changes} user(s) for ${email}`);
      }
      db.close();
    }
  );
});
