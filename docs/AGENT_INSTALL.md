# Instalación del Agente SecureGuard

**Tiempo estimado: 10-15 minutos por equipo**

## Requisitos del Sistema

### Sistema Operativo
- ✅ Windows 10/11 (64-bit)
- ✅ Windows Server 2016/2019/2022
- ⏳ Linux (próximamente)
- ⏳ macOS (próximamente)

###runtime
- .NET 8 Runtime (se instala automáticamente si no está presente)

### Permisos
- Permisos de Administrador para instalar como servicio
- Acceso a Internet para comunicarse con el servidor

### Puertos de Red
- **Saliente**: Puerto 4000 (HTTP) hacia el servidor SecureGuard
- **Opcional**: Puerto 443 (HTTPS) si el backend usa SSL

## Paso 1: Obtener API Key

1. Inicia sesión en dashboard SecureGuard como **Admin**
2. Navega a: **Configuración → Claves API**
3. Copia el valor mostrado en "API Key de la compañía"
4. Guarda este valor - lo necesitarás en el Paso 3

> 📝 **Nota**: Cada compañía tiene su propia API Key. Nunca compartas esta clave.

## Paso 2: Descargar e Instalar el Agente

### Opción A: Instalación Manual (hasta tener MSI)

1. **Descargar** el agente:
   - Desde el servidor: `http://[servidor]:4000/downloads/secureguard-agent.zip`
   - O copiar desde `/agent/publish/` en el servidor

2. **Extraer** el archivo ZIP a una carpeta temporal

3. **Copiar** todos los archivos a:
   ```
   C:\Program Files\SecureGuard\
   ```

4. **Verificar** que estos archivos existan:
   - `SecureGuard.Agent.exe`
   - `appsettings.json`
   - Archivos DLL (múltiples)

### Opción B: MSI Installer (Próximamente)
```powershell
# Ejecutar el instalador
.\SecureGuard-Agent-Setup.msi
```

## Paso 3: Configurar el Agente

1. Abre el archivo de configuración:
   ```
   C:\Program Files\SecureGuard\appsettings.json
   ```

2. Edita con tu API Key y URL del servidor:

```json
{
  "Agent": {
    "BackendUrl": "http://TU-SERVIDOR:4000",
    "ApiKey": "TU-API-KEY-AQUI",
    "DeviceId": "",
    "CompanyId": "org-default",
    "IntervalSeconds": 60,
    "Attendance": {
      "ShiftStart": "09:00",
      "ShiftEnd": "18:00",
      "LunchStart": "13:00",
      "LunchDuration": 60
    },
    "WatchPaths": [
      "C:\\Users\\Public\\Documents",
      "C:\\Shared\\Work"
    ]
  }
}
```

### Parámetros de Configuración

| Parámetro | Descripción | Ejemplo |
|-----------|-------------|---------|
| `BackendUrl` | URL del servidor SecureGuard | `http://secureguard.empresa.com:4000` |
| `ApiKey` | API Key de tu compañía | `changeme-api-key` |
| `DeviceId` | ID único del dispositivo (opcional, se auto-genera) | `PC-VENTAS-01` |
| `CompanyId` | ID de la compañía | `org-default` |
| `IntervalSeconds` | Frecuencia de reportes (segundos) | `60` (recomendado) |
| `Attendance.ShiftStart` | Hora inicio jornada | `09:00` |
| `Attendance.ShiftEnd` | Hora fin jornada | `18:00` |
| `WatchPaths` | Carpetas a monitorear por actividad | Array de rutas |

## Paso 4: Instalar como Servicio Windows

1. Abre **PowerShell como Administrador**

2. Navega a la carpeta del agente:
   ```powershell
   cd "C:\Program Files\SecureGuard"
   ```

3. Crea el servicio:
   ```powershell
   New-Service -Name "SecureGuardAgent" `
               -BinaryPathName "C:\Program Files\SecureGuard\SecureGuard.Agent.exe" `
               -DisplayName "SecureGuard Agent" `
              -Description "Agente de monitoreo SecureGuard" `
               -StartupType Automatic
   ```

4. Inicia el servicio:
   ```powershell
   Start-Service SecureGuardAgent
   ```

5. Verifica que esté corriendo:
   ```powershell
   Get-Service SecureGuardAgent
   ```
   
   Deberías ver: `Status: Running`

## Paso 5: Verificar Funcionamiento

### Verificación en el Equipo Local

1. Abre **Visor de Eventos** de Windows
2. Va a: **Registros de Windows → Aplicación**
3. Busca eventos de origen "SecureGuard.Agent"
4. Deberías ver mensajes como:
   ```
   SecureGuard Agent starting, interval 60s
   Telemetry sent. Backend response: {...}
   ```

### Verificación en el Dashboard

1. Abre el dashboard SecureGuard
2. Navega a: **Equipos Monitoreados**
3. En ~1-2 minutos deberías ver aparecer el equipo
4. Verifica que el estado sea "Online" (círculo verde)

## Troubleshooting

### El equipo no aparece en el dashboard

**Síntoma**: Después de 5 minutos, el PC no aparece en "Equipos Monitoreados"

**Soluciones**:
1. Verifica que el servicio esté corriendo:
   ```powershell
   Get-Service SecureGuardAgent
   ```

2. Verifica los logs del agente en el Visor de Eventos

3. Revisa la configuración en `appsettings.json`:
   - ✅ `BackendUrl` apunta al servidor correcto
   - ✅ `ApiKey` es correcta (sin espacios extra)
   - ✅ Puerto 4000 es accesible

4. Prueba la conectividad al servidor:
   ```powershell
   Test-NetConnection -ComputerName TU-SERVIDOR -Port 4000
   ```

### Error: "Backend rejected telemetry: 401 Unauthorized"

**Causa**: API Key incorrecta

**Solución**:
1. Verifica el API Key en el dashboard
2. Copia exactamente (sin espacios)
3. Actualiza `appsettings.json`
4. Reinicia el servicio:
   ```powershell
   Restart-Service SecureGuardAgent
   ```

### Error: "Connection refused" o "ECONNREFUSED"

**Causa**: Backend no está accesible

**Soluciones**:
1. Verifica que el backend esté corriendo:
   ```powershell
   Invoke-WebRequest http://TU-SERVIDOR:4000/api/health
   ```

2. Verifica firewall de Windows:
   ```powershell
   New-NetFirewallRule -DisplayName "SecureGuard Backend" `
                       -Direction Outbound `
                       -LocalPort 4000 `
                       -Protocol TCP `
                       -Action Allow
   ```

3. Verifica firewall del servidor que permite tráfico entrante en puerto 4000

### El servicio no inicia

**Síntoma**: `Start-Service` falla o el servicio se detiene inmediatamente

**Soluciones**:
1. Verifica que .NET 8 Runtime esté instalado:
   ```powershell
   dotnet --list-runtimes
   ```
   Debe aparecer: `Microsoft.NETCore.App 8.x.x`

2. Si no está instalado, descarga desde:
   https://dotnet.microsoft.com/download/dotnet/8.0

3. Verifica permisos de la carpeta:
   ```powershell
   icacls "C:\Program Files\SecureGuard" /grant "NT AUTHORITY\SYSTEM:(OI)(CI)F"
   ```

## Desinstalación

Si necesitas remover el agente:

```powershell
# Detener servicio
Stop-Service SecureGuardAgent

# Eliminar servicio
sc.exe delete SecureGuardAgent

# Eliminar archivos
Remove-Item -Recurse -Force "C:\Program Files\SecureGuard"
```

## Actualización del Agente

### Manual
1. Detén el servicio:
   ```powershell
   Stop-Service SecureGuardAgent
   ```

2. Reemplaza los archivos (excepto `appsettings.json`)

3. Inicia el servicio:
   ```powershell
   Start-Service SecureGuardAgent
   ```

### Automática (si está configurada)
El agente verifica actualizaciones cada 12 horas. Si `AutoUpdate: true` en `appsettings.json`, se actualizará automáticamente.

## Mejores Prácticas

### Seguridad
- ✅ Usa HTTPS (no HTTP) en producción
- ✅ No compartas el API Key
- ✅ Configura firewall para permitir solo IPs autorizadas

### Rendimiento
- ✅ `IntervalSeconds`: 60-300 (1-5 minutos) es óptimo
- ✅ Valores menores a 30 segundos pueden generar carga innecesaria
- ✅ No monitorees carpetas muy grandes en `WatchPaths`

### Monitoreo
- ✅ Exporta logs del agente regularmente
- ✅ Configura alertas si un equipo queda offline >10 minutos
- ✅ Revisa la sección "Estado de Agentes" en el dashboard semanalmente

---

**¿Problemas?** Consulta la sección FAQ del [Manual de Usuario](./USER_MANUAL.md)
