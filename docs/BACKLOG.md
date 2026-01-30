# SecureGuard Backlog

## MVP+ (proximo)
- API contract (OpenAPI) y schema central.
- Validacion estricta de payloads.
- Auditoria de acciones en dashboard.
- Scheduler de reportes automaticos.

## V1
- Autenticacion real (login + MFA) y RBAC completo.
- Politicas por empresa persistentes.
- Scheduler y calendario por zona horaria.
- Dashboard con vistas guardadas.

## Seguridad
- mTLS para agentes criticos.
- Firma HMAC de telemetria.
- Rate limit + replay protection.
- Cifrado en reposo y rotacion de llaves.

## Testing
- Unit tests del motor de reglas.
- Integration tests de ingesta y alertas.
- E2E UI con Playwright.

## Observabilidad
- Logs estructurados + request_id.
- Metricas de ingesta y alertas.
- Alertas internas por fallos.
