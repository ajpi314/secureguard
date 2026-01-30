# SecureGuard Security

## Principios
- Least privilege
- Default deny
- Auditabilidad total
- Minimizar datos personales

## Amenazas principales
- Suplantacion del agente
- Manipulacion de telemetria
- Exfiltracion via API
- Acceso no autorizado a evidencia
- Uso fuera de horario sin control

## Controles recomendados
- API key por empresa + rotacion programada
- mTLS para agentes de alto riesgo
- Firma de payload (HMAC) con timestamp y nonce
- Rate limiting global y por telemetria (por API key)
- Validacion estricta de esquema (payload)
- Cifrado en reposo y backup cifrado
- Segregacion por empresa (multi-tenant)
- Password hashing fuerte (PBKDF2) con upgrade automatico
- JWT con issuer y audience para evitar tokens reutilizados

## Identidad y acceso
- RBAC: Admin / Analyst / HR / User
- MFA para roles privilegiados
- Logs de auditoria: login, export, cambios de estado
- Sesiones con expiracion y refresh tokens

## mTLS (opcional)
- MTLS_ENFORCE=true obliga a certificados de cliente en endpoints del agente.
- Requiere proxy confiable (TRUST_PROXY=true) y header X-SSL-CLIENT-VERIFY=SUCCESS.
- Definir TRUST_PROXY_IPS para limitar IPs del proxy.

## API Keys por empresa
- Cada empresa puede tener su propia API key para agentes.
- Endpoints: `POST /api/companies/:id/api-key` (SUPERADMIN) rota la clave.

## Privacidad y cumplimiento
- Consentimiento explicito por usuario
- Politica de retencion configurable
- Redaccion de datos sensibles en UI
- Exportes con watermark y trazabilidad

## Respuesta a incidentes
- Playbooks por severidad
- Escalamiento automatico
- Retencion de evidencia forense
