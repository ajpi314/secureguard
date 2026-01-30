# Deployment (Docker Compose)

This setup runs Postgres, the backend API, and the web dashboard behind Nginx.

## Prerequisites
- Docker Desktop

## Quick start
1) Copy env template:
```
copy deploy\\.env.example deploy\\.env
```
2) Start services:
```
cd deploy
docker compose --env-file .env up -d --build
```
3) Verify:
```
curl http://localhost:4000/api/health
```
4) Open UI:
- http://localhost

## TLS (optional)
If you want HTTPS in Nginx:
1) Place certs at `deploy/certs/tls.crt` and `deploy/certs/tls.key`.
2) Replace the default Nginx config:
```
copy deploy\\nginx.ssl.conf deploy\\nginx.conf
```
3) Rebuild the web container:
```
cd deploy
docker compose --env-file .env up -d --build web
```

### mTLS for agent endpoints (optional)
1) Add a client CA bundle at `deploy/certs/ca.crt`.
2) Ensure `MTLS_ENFORCE=true` and `TRUST_PROXY=true` in `deploy/.env`.
3) Keep `nginx.ssl.conf` to enforce mTLS on `/api/telemetry` and `/api/attendance`.

## Notes
- The backend container uses Postgres by default.
- Data persists in Docker volumes: `pg_data`, `backend_data`.
