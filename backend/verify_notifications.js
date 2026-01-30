
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { dbAll, dbRun } from './src/config/db.js';
import { processOutboxRow } from './src/services/alertService.js';

// Setup Mock Env
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });
process.env.DB_PROVIDER = 'sqlite';
process.env.DISABLE_CACHE = 'true'; // Bypass redis

async function run() {
    console.log('--- NOTIFICATION DISPATCH VERIFICATION ---');

    console.log('1. Checking Outbox for previous alerts...');
    const rows = await dbAll(`SELECT * FROM alert_outbox ORDER BY created_at DESC LIMIT 5`);

    if (rows.length === 0) {
        console.warn('⚠️ No alerts found in outbox. Did "functional_test_alert.js" run?');
    } else {
        console.log(`✅ Found ${rows.length} pending/processed notifications.`);
        rows.forEach(r => {
            console.log(`   - ID: ${r.id} | Channel: ${r.channel} | Status: ${r.status} | Last Error: ${r.last_error || 'none'}`);
        });
    }

    console.log('\n2. Simulating Teams Webhook...');
    // Create a dummy outbox entry that forces specific logic
    const testId = `test-outbox-${Date.now()}`;
    // Mock fetch for this process
    global.fetch = async (url, options) => {
        console.log(`[MOCK FETCH] POST ${url}`);
        return { ok: true, status: 200, json: async () => ({}) };
    };

    const mockPayload = {
        id: 'al-test-teams',
        type: 'test_alert',
        severity: 'high',
        hostname: 'test-host',
        score: 99
    };

    const testRow = {
        id: testId,
        company_id: 'org-test',
        alert_id: 'al-test',
        channel: 'webhook', // This triggers deliverAlertWebhook
        payload_json: JSON.stringify(mockPayload),
        status: 'pending',
        attempt_count: 0
    };

    // Inject temporary company config for webhook?
    // Actually alertService tries to read company from DB.
    // Let's rely on process.env fallback or just mock the dbGet inside service?
    // Too complex to mock valid imports.
    // Instead, we set the ENV VAR for the duration of this script.
    process.env.ALERT_WEBHOOK_URL = 'https://teams.webhook.office.com/webhook/test';
    process.env.ALERT_WEBHOOK_TYPE = 'teams';

    // Insert into DB to be accurate
    await dbRun(`INSERT INTO alert_outbox (id, channel, payload_json, status, created_at) VALUES (?, ?, ?, ?, ?)`,
        [testId, 'webhook', JSON.stringify(mockPayload), 'pending', Date.now()]
    );

    console.log('   - Processing test row...');
    await processOutboxRow({ ...testRow, company_id: null }); // null company_id forces ENV fallback

    // Verify result
    const result = await dbAll(`SELECT * FROM alert_outbox WHERE id = ?`, [testId]);
    const finalStatus = result[0]?.status;
    console.log(`   - Final Status: ${finalStatus}`);

    if (finalStatus === 'sent') {
        console.log('✅ Teams Webhook simulation SUCCESS (Mocked Fetch hit).');
    } else {
        console.error(`❌ Teams Webhook simulation FAILED: ${result[0]?.last_error}`);
    }
}

run().catch(console.error);
