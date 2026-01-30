import { dbRun, dbAll, dbGet, ensureColumns } from './db.js';
import { hashPassword, isValidApiKey } from '../utils/security.js';
import { normalizeEmail } from '../utils/validation.js';
import { v4 as uuidv4 } from 'uuid';
// Actually COMPANY_POLICY_CONTEXT_COLUMNS was in index.js. I should move it to policyService or constants.
// For now I will redefine it here or try to import it if I added it to policyService (I didn't).
// I'll redefine it here to be safe.

const COMPANY_POLICY_CONTEXT_COLUMNS_DEF = [
  ['alert_score_threshold', 'INTEGER'],
  ['alert_severity_high_threshold', 'INTEGER'],
  ['upload_spike_mb', 'INTEGER'],
  ['after_hours_mb', 'INTEGER'],
  ['upload_ratio_mb', 'INTEGER'],
  ['upload_ratio_multiplier', 'REAL'],
  ['dest_fanout_count', 'INTEGER'],
  ['conn_fanout_count', 'INTEGER'],
  ['new_dest_fanout_count', 'INTEGER'],
  ['new_dest_min_mb', 'INTEGER'],
  ['new_dest_mb', 'INTEGER'],
  ['raw_ip_mb', 'INTEGER'],
  ['suspicious_proc_mb', 'INTEGER'],
  ['cloud_app_threshold_mb', 'INTEGER'],
  ['baseline_upload_multiplier', 'REAL'],
  ['baseline_dest_multiplier', 'REAL'],
  ['baseline_raw_ip_multiplier', 'REAL'],
  ['baseline_lookback_days', 'INTEGER'],
  ['baseline_min_samples', 'INTEGER'],
  ['baseline_refresh_minutes', 'INTEGER'],
  ['baseline_hour_enabled', 'INTEGER'],
  ['baseline_weekday_enabled', 'INTEGER'],
  ['baseline_hour_min_samples', 'INTEGER'],
  ['timezone_offset_minutes', 'INTEGER'],
  ['min_connection_confidence', 'REAL'],
  ['min_domain_confidence', 'REAL'],
  ['min_estats_coverage', 'REAL'],
  ['min_dns_coverage', 'REAL'],
  ['destination_consistent_min_count', 'INTEGER'],
  ['destination_consistent_min_days', 'INTEGER'],
  ['destination_trust_ttl_days', 'INTEGER'],
  ['trusted_categories_json', 'TEXT'],
  ['risky_categories_json', 'TEXT'],
  ['role_baseline_multipliers_json', 'TEXT'],
  ['quality_score_scale_min', 'REAL'],
  ['risky_category_mb', 'REAL'],
  ['upload_smoothing_alpha', 'REAL'],
  ['created_at', 'BIGINT'],
  ['updated_at', 'BIGINT']
];

const MIGRATIONS = [
  {
    id: '2026-01-15-001-company-api-key',
    description: 'companies api_key and alert_email',
    up: async () => ensureColumns('companies', [
      ['alert_email', 'TEXT'],
      ['alert_recipients', 'TEXT'],
      ['api_key', 'TEXT'],
      ['schedule_json', 'TEXT']
    ])
  },
  {
    id: '2026-01-15-002-telemetry-quality',
    description: 'telemetry deltas and quality stats',
    up: async () => ensureColumns('telemetry', [
      ['bytes_sent_delta', 'BIGINT'],
      ['bytes_recv_delta', 'BIGINT'],
      ['activity_tags_json', 'TEXT'],
      ['recent_files_json', 'TEXT'],
      ['connection_stats_json', 'TEXT']
    ])
  },
  {
    id: '2026-01-15-003-alert-occurrence',
    description: 'alerts occurrence tracking',
    up: async () => ensureColumns('alerts', [
      ['assigned_to', 'TEXT'],
      ['assigned_at', 'BIGINT'],
      ['occurrence_count', 'INTEGER'],
      ['last_occurrence_at', 'BIGINT']
    ])
  },
  {
    id: '2026-01-15-004-company-policy-context',
    description: 'company policies context fields',
    up: async () => ensureColumns('company_policies', COMPANY_POLICY_CONTEXT_COLUMNS_DEF)
  },
  {
    id: '2026-01-15-005-alert-outbox',
    description: 'alert outbox table columns',
    up: async () => ensureColumns('alert_outbox', [
      ['id', 'TEXT'],
      ['company_id', 'TEXT'],
      ['alert_id', 'TEXT'],
      ['channel', 'TEXT'],
      ['payload_json', 'TEXT'],
      ['status', 'TEXT'],
      ['attempt_count', 'INTEGER'],
      ['next_attempt_at', 'BIGINT'],
      ['last_error', 'TEXT'],
      ['created_at', 'BIGINT'],
      ['updated_at', 'BIGINT']
    ])
  },
  {
    id: '2026-01-17-001-company-webhook',
    description: 'company webhook configuration',
    up: async () => ensureColumns('companies', [
      ['webhook_url', 'TEXT'],
      ['webhook_type', 'TEXT']
    ])
  },
  {
    id: '2026-01-17-002-company-reports',
    description: 'company automated reports',
    up: async () => ensureColumns('companies', [
      ['report_frequency', 'TEXT'],
      ['report_recipients', 'TEXT']
    ])
  },
  {
    id: '2026-01-19-001-company-alert-recipients',
    description: 'company alert recipients list',
    up: async () => ensureColumns('companies', [
      ['alert_recipients', 'TEXT']
    ])
  },
  {
    id: '2026-01-19-002-company-alert-recipients-table',
    description: 'company alert recipients table',
    up: async () => dbRun(`
      CREATE TABLE IF NOT EXISTS company_alert_recipients (
        company_id TEXT,
        email TEXT,
        added_at BIGINT,
        added_by TEXT,
        added_by_email TEXT,
        PRIMARY KEY (company_id, email)
      )
    `)
  }
];

const runMigrations = async () => {
  await dbRun(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
        id TEXT PRIMARY KEY,
        description TEXT,
        applied_at BIGINT
      )`
  );
  const rows = await dbAll(`SELECT id FROM schema_migrations`);
  const applied = new Set(rows.map((row) => row.id));
  for (const migration of MIGRATIONS) {
    if (applied.has(migration.id)) continue;
    await migration.up();
    await dbRun(
      `INSERT OR IGNORE INTO schema_migrations (id, description, applied_at) VALUES (?, ?, ?)`,
      [migration.id, migration.description || '', Date.now()]
    );
  }
};

const seedDefaultUsers = async () => {
  const existing = await dbGet(`SELECT COUNT(1) as count FROM users`);
  if (Number(existing?.count || 0) > 0) return;
  const now = Date.now();

  // Define users with their required Env Var keys
  const usersDef = [
    {
      role: 'SUPERADMIN',
      name: 'SuperAdmin',
      emailEnv: 'DEFAULT_SUPERADMIN_EMAIL',
      passEnv: 'DEFAULT_SUPERADMIN_PASSWORD'
    },
    {
      role: 'ADMIN',
      name: 'Administrador',
      emailEnv: 'DEFAULT_ADMIN_EMAIL',
      passEnv: 'DEFAULT_ADMIN_PASSWORD'
    },
    {
      role: 'ANALYST',
      name: 'Analista',
      emailEnv: 'DEFAULT_ANALYST_EMAIL',
      passEnv: 'DEFAULT_ANALYST_PASSWORD'
    },
    {
      role: 'HR',
      name: 'RRHH',
      emailEnv: 'DEFAULT_HR_EMAIL',
      passEnv: 'DEFAULT_HR_PASSWORD'
    }
  ];

  for (const def of usersDef) {
    let password;
    let email;

    // [SECURITY] Unified Enforcement: Zero Secrets in Code
    // We require Environment Variables for BOTH Production and Development.
    // This moves all "default passwords" out of the source code and into the local .env file.

    if (process.env.NODE_ENV === 'production') {
      if (!process.env[def.passEnv]) {
        throw new Error(`[CRITICAL] PRODUCTION SECURITY: Missing environment variable ${def.passEnv}. Default account creation aborted.`);
      }
      password = process.env[def.passEnv];
      email = normalizeEmail(process.env[def.emailEnv] || `no-reply-${def.role.toLowerCase()}@secureguard.local`);
    } else {
      // [DEV]
      if (!process.env[def.passEnv]) {
        console.warn(`[DEV WARNING] Missing ${def.passEnv}. User ${def.name} will NOT be seeded.`);
        continue;
      }
      password = process.env[def.passEnv];
      // For Dev email, we can still fall back to a constructed string as it's not a secret
      email = normalizeEmail(process.env[def.emailEnv] || `${def.role.toLowerCase()}@secureguard.local`);
    }

    await dbRun(
      `INSERT OR IGNORE INTO users (id, company_id, name, email, role, password_hash, created_at, last_login)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `user-${uuidv4()}`,
        'org-default',
        def.name,
        email,
        def.role,
        hashPassword(password),
        now,
        null
      ]
    );
  }
};

const isWeakPassword = (value) => {
  const trimmed = `${value || ''}`.trim();
  if (!trimmed) return true;
  if (trimmed.length < 12) return true;
  const hasLetter = /[A-Za-z]/.test(trimmed);
  const hasNumber = /[0-9]/.test(trimmed);
  return !(hasLetter && hasNumber);
};

export const initDb = async () => {
  const DB_PROVIDER = (process.env.DB_PROVIDER || 'sqlite').toLowerCase();

  // [SECURITY] Production Hardening: Fail if using weak defaults or missing keys
  if (process.env.NODE_ENV === 'production') {
    const currentKey = process.env.API_KEY;
    const pilotKey = process.env.PILOT_API_KEY;
    const password = process.env.DEFAULT_SUPERADMIN_PASSWORD;

    // Check 1: Missing Required Keys
    if (!currentKey || !pilotKey || !password) {
      throw new Error('[CRITICAL] PRODUCTION SECURITY FAILURE: API_KEY, PILOT_API_KEY, and DEFAULT_SUPERADMIN_PASSWORD must be set.');
    }

    if (!isValidApiKey(currentKey) || !isValidApiKey(pilotKey)) {
      throw new Error('[CRITICAL] PRODUCTION SECURITY FAILURE: API_KEY and PILOT_API_KEY must be strong hex keys (32-128 chars).');
    }

    if (isWeakPassword(password)) {
      throw new Error('[CRITICAL] PRODUCTION SECURITY FAILURE: DEFAULT_SUPERADMIN_PASSWORD is too weak. Use a strong password.');
    }

    const weakKeys = ['changeme-api-key', 'secureguard-dev-secret', 'pilot-key-123'];
    if (weakKeys.includes(currentKey) || weakKeys.includes(pilotKey)) {
      throw new Error('[CRITICAL] PRODUCTION SECURITY FAILURE: You are using insecure default credentials. Set strong secrets in environment variables.');
    }
  }

  // Enable WAL Mode for better concurrency (SQLite only)
  if (DB_PROVIDER !== 'postgres') {
    await dbRun(`PRAGMA journal_mode = WAL;`);
    await dbRun(`PRAGMA synchronous = NORMAL;`);
  }

  // 1. Create Tables
  const serialType = DB_PROVIDER === 'postgres' ? 'SERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  const timeType = 'BIGINT';

  await dbRun(`
      CREATE TABLE IF NOT EXISTS companies (
        id TEXT PRIMARY KEY,
        name TEXT,
        plan TEXT,
        alert_email TEXT,
        alert_recipients TEXT,
        api_key TEXT,
        created_at ${timeType}
      )
    `);

  await dbRun(`
      CREATE TABLE IF NOT EXISTS company_policies (
        company_id TEXT PRIMARY KEY,
        alert_score_threshold INTEGER,
        alert_severity_high_threshold INTEGER,
        upload_spike_mb INTEGER,
        after_hours_mb INTEGER,
        upload_ratio_mb INTEGER,
        upload_ratio_multiplier REAL,
        dest_fanout_count INTEGER,
        conn_fanout_count INTEGER,
        new_dest_fanout_count INTEGER,
        new_dest_min_mb INTEGER,
        new_dest_mb INTEGER,
        raw_ip_mb INTEGER,
        suspicious_proc_mb INTEGER,
        cloud_app_threshold_mb INTEGER,
        baseline_upload_multiplier REAL,
        baseline_dest_multiplier REAL,
        baseline_raw_ip_multiplier REAL,
        baseline_lookback_days INTEGER,
        baseline_min_samples INTEGER,
        baseline_refresh_minutes INTEGER,
        baseline_hour_enabled INTEGER,
        baseline_weekday_enabled INTEGER,
        baseline_hour_min_samples INTEGER,
        timezone_offset_minutes INTEGER,
        min_connection_confidence REAL,
        min_domain_confidence REAL,
        min_estats_coverage REAL,
        min_dns_coverage REAL,
        destination_consistent_min_count INTEGER,
        destination_consistent_min_days INTEGER,
        destination_trust_ttl_days INTEGER,
        trusted_categories_json TEXT,
        risky_categories_json TEXT,
        role_baseline_multipliers_json TEXT,
        quality_score_scale_min REAL,
        risky_category_mb REAL DEFAULT 1,
        upload_smoothing_alpha REAL DEFAULT 0.3,
        suspicious_processes_json TEXT,
        cloud_domains_json TEXT,
        created_at ${timeType},
        updated_at ${timeType}
      )
    `);

  await dbRun(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          company_id TEXT,
          name TEXT,
          email TEXT UNIQUE,
          role TEXT,
          password_hash TEXT,
          reset_token TEXT,
          reset_token_expires BIGINT,
          created_at ${timeType},
          last_login ${timeType}
        )
      `);

  await dbRun(`
        CREATE TABLE IF NOT EXISTS user_audit (
          id TEXT PRIMARY KEY,
          user_id TEXT,
          company_id TEXT,
          name TEXT,
          email TEXT,
          role TEXT,
          deleted_at ${timeType},
          deleted_by TEXT,
          deleted_by_email TEXT
        )
      `);

  await dbRun(`
        CREATE TABLE IF NOT EXISTS device_assignment_audit (
          id TEXT PRIMARY KEY,
          device_id TEXT,
          company_id TEXT,
          previous_user_id TEXT,
          previous_user_email TEXT,
          previous_user_name TEXT,
          new_user_id TEXT,
          new_user_email TEXT,
          new_user_name TEXT,
          assigned_at ${timeType},
          assigned_by TEXT,
          assigned_by_email TEXT
        )
      `);

  await dbRun(`
        CREATE TABLE IF NOT EXISTS audit_logs (
          id TEXT PRIMARY KEY,
          company_id TEXT,
          actor_id TEXT,
          actor_name TEXT,
          actor_email TEXT,
          actor_role TEXT,
          action TEXT,
          target_type TEXT,
          target_id TEXT,
          metadata_json TEXT,
          ip TEXT,
          user_agent TEXT,
          created_at ${timeType}
        )
      `);

  await dbRun(`
        CREATE TABLE IF NOT EXISTS consents (
          id TEXT PRIMARY KEY,
          user_id TEXT,
          company_id TEXT,
          consent_type TEXT,
          consent_version TEXT,
          accepted_at ${timeType},
          ip TEXT,
          user_agent TEXT
        )
      `);

  await dbRun(`
        CREATE TABLE IF NOT EXISTS devices (
          id TEXT PRIMARY KEY,
          company_id TEXT,
          hostname TEXT,
          username TEXT,
          os TEXT,
          agent_version TEXT,
          ip TEXT,
          last_seen ${timeType},
          status TEXT,
          risk_score INTEGER DEFAULT 0,
          attendance_config TEXT,
          attendance_status TEXT,
          assigned_user_id TEXT,
          assigned_user_name TEXT,
          assigned_user_email TEXT,
          assigned_at ${timeType},
          assigned_by TEXT,
          assigned_by_email TEXT
        )
      `);

  await dbRun(`
      CREATE TABLE IF NOT EXISTS telemetry (
        id ${serialType},
        device_id TEXT,
        ts ${timeType},
        bytes_sent_total ${timeType},
        bytes_recv_total ${timeType},
        bytes_sent_delta ${timeType},
        bytes_recv_delta ${timeType},
        top_processes_json TEXT,
        conns_json TEXT,
        activity_tags_json TEXT,
        recent_files_json TEXT,
        connection_stats_json TEXT
      )
    `);

  await dbRun(`
      CREATE TABLE IF NOT EXISTS alerts (
        id TEXT PRIMARY KEY,
        device_id TEXT,
        ts ${timeType},
        severity TEXT,
        type TEXT,
        details_json TEXT,
        status TEXT,
        ack_by TEXT,
        ack_at ${timeType},
        score INTEGER,
        assigned_to TEXT,
        assigned_at ${timeType},
        occurrence_count INTEGER,
        last_occurrence_at ${timeType}
      )
    `);

  await dbRun(`
      CREATE TABLE IF NOT EXISTS alert_outbox (
        id TEXT PRIMARY KEY,
        company_id TEXT,
        alert_id TEXT,
        channel TEXT,
        payload_json TEXT,
        status TEXT,
        attempt_count INTEGER,
        next_attempt_at ${timeType},
        last_error TEXT,
        created_at ${timeType},
        updated_at ${timeType}
      )
    `);

  await dbRun(`
      CREATE TABLE IF NOT EXISTS known_destinations (
        device_id TEXT,
        domain TEXT,
        first_seen ${timeType},
        PRIMARY KEY (device_id, domain)
      )
    `);

  await dbRun(`
      CREATE TABLE IF NOT EXISTS company_destinations (
        company_id TEXT,
        destination TEXT,
        category TEXT,
        trust_level TEXT,
        first_seen ${timeType},
        last_seen ${timeType},
        bytes_sent_total ${timeType},
        bytes_recv_total ${timeType},
        seen_count INTEGER DEFAULT 0,
        PRIMARY KEY (company_id, destination)
      )
    `);

  await dbRun(`
      CREATE TABLE IF NOT EXISTS device_baselines (
        device_id TEXT PRIMARY KEY,
        company_id TEXT,
        lookback_days INTEGER,
        sample_count INTEGER,
        avg_upload_10m ${timeType},
        avg_destinations_10m REAL,
        avg_raw_ip_10m ${timeType},
        avg_cloud_10m ${timeType},
        hourly_json TEXT,
        weekday_json TEXT,
        updated_at ${timeType}
      )
    `);

  await dbRun(`
      CREATE TABLE IF NOT EXISTS company_baselines (
        company_id TEXT PRIMARY KEY,
        lookback_days INTEGER,
        sample_count INTEGER,
        avg_upload_10m ${timeType},
        avg_destinations_10m REAL,
        avg_raw_ip_10m ${timeType},
        avg_cloud_10m ${timeType},
        hourly_json TEXT,
        weekday_json TEXT,
        updated_at ${timeType}
      )
    `);

  // 2. Run Migrations
  await runMigrations();

  // 3. Create Indexes
  await dbRun(`CREATE INDEX IF NOT EXISTS idx_telemetry_device_ts ON telemetry (device_id, ts)`);
  await dbRun(`CREATE INDEX IF NOT EXISTS idx_alerts_device_ts ON alerts (device_id, ts)`);
  await dbRun(`CREATE INDEX IF NOT EXISTS idx_alert_outbox_status ON alert_outbox (status, next_attempt_at)`);
  await dbRun(`CREATE INDEX IF NOT EXISTS idx_audit_company_ts ON audit_logs (company_id, created_at)`);
  await dbRun(`CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs (action)`);
  await dbRun(`CREATE UNIQUE INDEX IF NOT EXISTS uq_consents_user_type ON consents (user_id, consent_type, consent_version)`);
  await dbRun(`CREATE INDEX IF NOT EXISTS idx_company_destinations_company ON company_destinations (company_id, destination)`);
  await dbRun(`CREATE INDEX IF NOT EXISTS idx_device_baselines_company ON device_baselines (company_id, device_id)`);
  await dbRun(`CREATE INDEX IF NOT EXISTS idx_company_baselines_company ON company_baselines (company_id)`);
  await dbRun(`CREATE INDEX IF NOT EXISTS idx_company_alert_recipients_company ON company_alert_recipients (company_id)`);

  // 4. Seed Data (ONLY AFTER TABLES)
  // Pilot Company
  const pilotCompanyId = 'org-default';
  const pilotKey = process.env.PILOT_API_KEY || (process.env.NODE_ENV === 'production' ? null : 'pilot-key-123');

  // Note: Production check already ensures pilotKey is not null/default if active, but safe guard here
  if (pilotKey) {
    await dbRun(`INSERT OR IGNORE INTO companies (id, name, plan, alert_email, alert_recipients, api_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [pilotCompanyId, 'Pilot Client Ltd', 'PRO', 'admin@pilot-client.com', null, pilotKey, Date.now()]);
  }

  // Users
  // [SECURITY] In Production, do NOT seed default users unless explicitly requested via env var.
  // In Development, seed by default for convenience.
  const shouldSeedUsers = process.env.NODE_ENV !== 'production' || process.env.SEED_DEFAULT_USERS === 'true';

  if (shouldSeedUsers) {
    await seedDefaultUsers();
  } else {
    console.log('[INFO] Skipping default user seeding (Production Mode enforced).');
  }
};
