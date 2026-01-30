export const BYTES_IN_MB = 1024 * 1024;
export const DAY_IN_MS = 24 * 60 * 60 * 1000;

export const RETENTION_TELEMETRY_DAYS = 90;
export const RETENTION_ALERT_DAYS = 90;
export const RETENTION_AUDIT_DAYS = 365;
export const RETENTION_DAYS = 30;
export const RETENTION_INTERVAL_MINUTES = 360;

export const SESSION_TTL_HOURS = 8;
export const ALERT_COOLDOWN_MINUTES = 60;
export const ALERT_DEDUP_ENABLED = true;

// Baseline Constants
export const BASELINE_MIN_SAMPLES = 20;
export const BASELINE_HOUR_MIN_SAMPLES = 5;
export const BASELINE_LOOKBACK_DAYS = 30;
export const BASELINE_REFRESH_MINUTES = 60;
export const BASELINE_MAX_ROWS = 5000;
export const TIMEZONE_OFFSET_MINUTES = 0; // UTC default

// Risk Analysis Constants
export const UPLOAD_SMOOTHING_ALPHA = 0.3;
export const MIN_CONNECTION_CONFIDENCE = 0.5;
export const MIN_DOMAIN_CONFIDENCE = 0.5;
export const MIN_ESTAT_COVERAGE = 0.8;
export const MIN_DNS_COVERAGE = 0.8;
export const DESTINATION_CONSISTENT_MIN_COUNT = 5;
export const DESTINATION_CONSISTENT_MIN_DAYS = 3;
export const DESTINATION_TRUST_TTL_DAYS = 30;
export const QUALITY_SCORE_SCALE_MIN = 0.5;

// Validation Constants
export const MAX_EMAIL_LENGTH = 150;
export const MAX_DEVICE_ID_LENGTH = 128;
export const MAX_HOSTNAME_LENGTH = 128;
export const MAX_USERNAME_LENGTH = 128;
export const MAX_NAME_LENGTH = 100;

// Alert Outbox
export const ALERT_OUTBOX_BATCH_SIZE = 50;
export const ALERT_OUTBOX_POLL_SECONDS = 10;
export const ALERT_OUTBOX_RETRY_BASE_SECONDS = 30;
export const ALERT_OUTBOX_RETRY_MAX_SECONDS = 3600;
export const ALERT_OUTBOX_MAX_ATTEMPTS = 10;

// Feature Flags
export const AFTER_HOURS_RULE_ENABLED = true;
