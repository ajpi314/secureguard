import { v4 as uuidv4 } from 'uuid';
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import path from 'path';

// Config
const DB_PATH = './data/secureguard.db';

async function onboard() {
    const args = process.argv.slice(2);
    if (args.length < 2) {
        console.log('Usage: node scripts/onboard_pilot.js <CompanyName> <AdminEmail>');
        process.exit(1);
    }

    const [companyName, adminEmail] = args;
    console.log(`Onboarding Pilot: ${companyName}...`);

    try {
        const db = await open({
            filename: DB_PATH,
            driver: sqlite3.Database
        });

        // 1. Create Company
        const companyId = `org-${uuidv4().substring(0, 8)}`;
        const apiKey = `sg_live_${uuidv4().replace(/-/g, '')}`;
        const now = Date.now();

        await db.run(
            `INSERT INTO companies (id, name, plan, alert_email, api_key, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
            [companyId, companyName, 'PILOT_Premium', adminEmail, apiKey, now]
        );

        console.log('\nCompany Created');
        console.log(`ID:      ${companyId}`);
        console.log(`API Key: ${apiKey}`);
        console.log('(Share this API Key with the client for the Agent)');

        // 2. Create Default Admin User (handled via SuperAdmin in the UI)
        console.log('\nNext Steps:');
        console.log('1. Log in as SuperAdmin.');
        console.log(`2. Go to Users -> Create User -> Select "${companyName}".`);
        console.log('3. Send credentials to client.');

    } catch (err) {
        console.error('Error:', err);
    }
}

onboard();
