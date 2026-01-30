# SecureGuard MVP Demo Checklist

## 1) Agente como servicio (permanente)
- Abrir PowerShell como Administrador.
- Ejecutar:
  - `cd C:\Users\edu\Documents\trabajos AGILIZAPRO\trabajos oficiales\SecureGuard`
  - `powershell -ExecutionPolicy Bypass -File agent\scripts\install-service.ps1`
- Verificar:
  - `sc.exe query SecureGuardAgent`

Notas:
- El servicio usa `agent/appsettings.json` para companyId/deviceId.
- Recomendado: deviceId unico por equipo (ej: `dev-demo-local`).

## 2) Telemetria real en dashboard
- Confirmar que el agente este enviando a `http://localhost:4000`.
- En el dashboard:
  - Login con admin de la empresa.
  - Revisar dispositivos, procesos y conexiones en la vista de detalle.

Validacion API:
- `GET /api/devices?companyId=org-demo` (debe devolver `dev-demo-local`).

## 3) Alertas y SMTP real
- Generar un evento con alto volumen (o simular payload).
- Verificar alerta creada:
  - `GET /api/alerts?companyId=org-demo`
- Verificar correo en Mailpit:
  - `http://localhost:8025`

## 4) Demo end-to-end
- Superadmin crea empresa + admin inicial.
- Admin crea usuarios, asigna dispositivos.
- Se disparan alertas y se envian emails.
- Exportar alertas (CSV/PDF) desde el triage.

