# SecureGuard Testing Strategy

## Unit tests
- Motor de reglas: umbrales, ventanas de 10m, puertos no comunes.
- Horarios: llegada tarde, almuerzo extendido.
- SLA: vencimiento, overdue, transicion de estados.

## Integration tests
- Ingesta de telemetria -> DB -> alertas.
- Endpoints de asignacion y cambio de estado.
- Exportes CSV/PDF con filtros.

## End to End (UI)
- Login por rol.
- Triage: filtro, asignacion, resolucion.
- Reportes: exportes y columnas.
- Panel HR y Empleado.

## Performance / Soak
- Ingesta concurrente desde N agentes.
- Crecimiento de telemetry table y tiempos de consulta.
- Dashboard con 10k alertas.

## Security tests
- SAST y dependencias.
- Validacion de input y rate limit.
- Simulacion de payloads malformados.

## Tooling sugerido
- Backend: node:test o vitest.
- Frontend: playwright.
- CI: lint + tests + build.

## Smoke / Ops
- `scripts/verify.ps1`: valida health + endpoints clave.
- `scripts/hardening-check.ps1`: alerta si hay secrets por defecto en `.env`.
- `scripts/run-all-tests.ps1`: corre tests de backend + dashboard en un solo paso.
