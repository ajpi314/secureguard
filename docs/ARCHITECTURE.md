# SecureGuard Architecture

## Objetivo
Construir una plataforma de seguridad que detecte comportamientos anormales de red y genere alertas accionables con trazabilidad, sin bloquear acciones en el MVP.

## Componentes
- Agente Windows (.NET Worker Service): captura telemetria (bytes, procesos, conexiones) cada 5-10s y envia al backend.
- Backend API (Node/Express + SQLite/Postgres): recibe telemetria, evalua riesgo, guarda evidencia y dispara alertas.
- Dashboard (React + Tailwind): triage de alertas, evidencia, reportes y paneles por rol.

## Flujo de datos
1) Agente recoge telemetria local.
2) Envia payload firmado al backend (TLS + API key/mTLS).
3) Backend guarda telemetria y aplica reglas de riesgo.
4) Si el score supera umbral, crea alerta y notifica.
5) Dashboard consulta alertas, evidencia y estados.
6) Analista asigna y resuelve, queda audit trail.

## Modelo de datos (minimo)
- companies(id, name, plan, alert_email, api_key, created_at)
- users(id, company_id, name, email, role, status)
- devices(id, company_id, hostname, username, os, agent_version, last_seen, status, risk_score)
- telemetry(id, device_id, ts, bytes_sent_total, bytes_recv_total, top_processes_json, conns_json)
- alerts(id, device_id, ts, severity, type, details_json, status, ack_by, ack_at, score)
- known_destinations(device_id, domain, first_seen)
- company_destinations(id, company_id, domain, trust, category, created_at, updated_at)
- device_baselines(device_id, computed_at, bytes_sent_p10, bytes_sent_p50, bytes_sent_p90, dest_fanout_p10, dest_fanout_p50, dest_fanout_p90)
- company_policies(company_id, config_json)
- consents(id, user_id, company_id, consent_type, consent_version, accepted_at, ip, user_agent)
- audit_logs(id, company_id, actor_id, action, target_type, target_id, metadata, created_at)
- user_audit(id, user_id, company_id, name, email, role, deleted_at, deleted_by, deleted_by_email)
- device_assignment_audit(id, device_id, company_id, previous_user_id, new_user_id, assigned_at, assigned_by, assigned_by_email)

## Seguridad
- Autenticacion agente: API key por empresa + opcion mTLS.
- Integridad: firma de payload con timestamp y nonce.
- Datos en reposo: cifrado a nivel DB o volumen.
- Auditoria: logs de cambios de estado, asignaciones y exports.
- Minimizacion: solo telemetria necesaria, retention por politica.

## Observabilidad
- Logs estructurados con request_id.
- Metricas: tasa de ingesta, latencia, alertas por severidad.
- Alertas internas: fallos de ingesta, cola atrasada.

## Escalabilidad
- Migrar SQLite -> Postgres.
- Ingesta asincrona con cola (Redis/Kafka).
- Procesamiento en batch para ventanas de 10m.
- Almacenamiento de evidencias en object storage.

## Riesgos y decisiones
- Tradeoff: precision vs. privacidad.
- En MVP, reglas heuristicas; en v1, modelos estadisticos/ML.
