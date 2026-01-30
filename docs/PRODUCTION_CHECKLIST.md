# SecureGuard - Production Checklist (Minimal)

Use this list before offering the service to companies.

## 1) Infra
- VPS with static public IP (DigitalOcean or similar).
- Docker + Docker Compose installed.
- Domain and DNS pointing to the VPS.
- HTTPS (Nginx + LetsEncrypt).

## 2) Backend
- POSTGRES enabled in production (no SQLite).
- Database migrations applied.
- Backups scheduled and tested (restore works).
- Env secrets stored outside repo (use vault or managed secrets).
- Rate limits tuned per tenant.

## 3) SMTP
- Real SMTP provider configured.
- SPF + DKIM + DMARC added in DNS.
- Test real emails (deliver + spam score).
- Rotation plan for SMTP credentials.

## 4) Agent
- MSI installer signed.
- Auto-update channel enabled.
- Service runs with required privileges.
- Telemetry uses HTTPS endpoint.

## 5) Observability
- Central logs (filebeat, loki, or cloud logging).
- Health checks and uptime monitor.
- Alerting for errors/queue failures.

## 6) Security & Legal
- RBAC enforced for all endpoints.
- Consent + privacy policy.
- Data retention policy applied.
- Incident response runbook.

## 7) Demo Readiness
- Seed multi-tenant data.
- Verify alerts, triage, and exports.
- Validate mail delivery.
