import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

const cwd = process.cwd();
const envPath = path.join(cwd, '.env');

if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

const ensure = (key, value) => {
  if (!process.env[key]) {
    process.env[key] = value;
  }
};

const randomHex = (bytes = 32) => crypto.randomBytes(bytes).toString('hex');
const randomPassword = (length = 16) => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%_-';
  const bytes = crypto.randomBytes(length);
  let value = '';
  for (let i = 0; i < bytes.length; i += 1) {
    value += chars[bytes[i] % chars.length];
  }
  if (!/[A-Za-z]/.test(value)) {
    value = `A${value.slice(1)}`;
  }
  if (!/[0-9]/.test(value)) {
    value = `${value.slice(0, -1)}7`;
  }
  return value;
};

process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.DB_PROVIDER = 'sqlite';
process.env.DB_PATH = `./data/secureguard-test-${process.pid}.db`;

ensure('API_KEY', randomHex(32));
ensure('PILOT_API_KEY', randomHex(32));
ensure('JWT_SECRET', randomHex(32));
ensure('PASSWORD_SALT', randomHex(32));
ensure('DEFAULT_SUPERADMIN_EMAIL', 'root@secureguard.local');
ensure('DEFAULT_ADMIN_EMAIL', 'admin@secureguard.local');
ensure('DEFAULT_ANALYST_EMAIL', 'analyst@secureguard.local');
ensure('DEFAULT_HR_EMAIL', 'hr@secureguard.local');

const defaultPassword = randomPassword(18);
ensure('DEFAULT_SUPERADMIN_PASSWORD', defaultPassword);
ensure('DEFAULT_ADMIN_PASSWORD', defaultPassword);
ensure('DEFAULT_ANALYST_PASSWORD', defaultPassword);
ensure('DEFAULT_HR_PASSWORD', defaultPassword);

process.env.SMTP_HOST = process.env.SMTP_HOST || '';
