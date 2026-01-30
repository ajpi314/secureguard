# Manual de Usuario SecureGuard
**Para: Espacio Automatizado**
**Versión 1.0 - Enero 2026**

---

## Índice

1. [Introducción](#1-introducción)
2. [Primeros Pasos](#2-primeros-pasos)
3. [Dashboard - Navegación](#3-dashboard---navegación)
4. [Gestión de Alertas](#4-gestión-de-alertas)
5. [Configuración del Sistema](#5-configuración-del-sistema)
6. [Reportes y Análisis](#6-reportes-y-análisis)
7. [Instalación de Agentes](#7-instalación-de-agentes)
8. [Auditoría y Cumplimiento](#8-auditoría-y-cumplimiento)

---

## 1. Introducción

✅ **Monitoreo de Red**: Tráfico, conexiones, destinos  
✅ **Análisis de Riesgo**: Detección basada en IA y umbrales  
✅ **Alertas Inteligentes**: Notificaciones email/webhook/Teams  
✅ **Control de Acceso**: RBAC con 5 niveles  
✅ **Auditoría Completa**: Registro inmutable de todas las acciones  
✅ **Productividad**: Asistencia, horarios, archivos de trabajo  

---

## 2. Primeros Pasos

### 2.1 Requisitos

- **Navegador**: Chrome 90+, Firefox 88+, Edge 91+, Safari 14+
- **Resolución**: 1366x768 mínimo (1920x1080 recomendado)
- **Conexión**: Internet estable

### 2.2 Acceso Inicial

1. Abre el navegador en: `http://[servidor-secureguard]`
2. Ingresa credenciales:
   - Email: Proporcionado por tu administrador
   - Contraseña: Temporal (cambiar en primer acceso)

### 2.3 Roles y Permisos

| Rol | Permisos | Uso Típico |
|-----|----------|-----------|
| **SUPERADMIN** | Control total del sistema | DevOps, IT Manager |
| **ADMIN** | Gestión de compañía | CTO, CISO |
| **ANALYST** | Ver alertas y equipos | SOC Analyst |
| **HR** | Horarios y asistencia | Recursos Humanos |
| **USER** | Solo vista de reportes | Manager, Supervisor |

---

## 3. Dashboard - Navegación

### 3.1 Panel de Resumen (MVP)

**Ubicación**: Inicio / Resumen

**Métricas principales**:
- **Alertas Activas**: Número de alertas no resueltas
- **Equipos Monitoreados**: Count de agentes reportando
- **Puntaje de Riesgo**: Score promedio de la organización

**Gráficos**:
- **Tráfico de Red**: Volumen total en el tiempo seleccionado
- **Top Equipos por Subida**: Ranking de PCs con mayor upload
- **Alertas Recientes**: Últimas 3 alertas con acciones rápidas

**Acciones rápidas**:
- Ver detalles de alerta: Click en título de alerta
- Investigar: Botón directo desde lista
- Filtro temporal: 1H / 24H para gráficos

### 3.2 Alertas

**Ubicación**: Menú → Alertas

**Estados de alerta**:
- 🔴 **ACTIVE**: Nueva, requiere atención
- 🟡 **INVESTIGATING**: Bajo análisis (asignada)
- 🟢 **RESOLVED**: Cerrada (acción tomada)
- ⚪ **FALSE_POSITIVE**: Descartada (regla creada)

**Filtros disponibles**:
- Severidad: HIGH, MEDIUM, LOW
- Estado: ACTIVE, INVESTIGATING, RESOLVED
- Tipo: data_leak, suspicious_activity, policy_violation
- Rango de fechas
- Dispositivo específico

**Detalle de alerta**:
1. **Encabezado**: Tipo, score, dispositivo, timestamp
2. **Evidencia**:
   - Tráfico total (upload/download)
   - Procesos activos en el momento
   - Conexiones sospechosas
   - Destinos (IPs/dominios)
3. **Contexto**:
   - Horario (dentro/fuera de jornada)
   - Archivos de trabajo modificados
   - Baselines de usuario/compañía
4. **Historial**: Comentarios y cambios de estado

**Acciones**:
- **Asignar**: Asignar a un analista específico
- **Comentar**: Agregar notas privadas
- **Investigar**: Cambiar a estado INVESTIGATING
- **Resolver**: Marcar como resuelta con resolución
- **Falso Positivo**: Descartar y ajustar políticas

### 3.3 Equipos Monitoreados

**Ubicación**: Menú → Equipos Monitoreados

**Vista de lista**:
- Nombre del equipo (hostname)
- Usuario actual
- Estado (Online/Offline)
- Última conexión
- Puntaje de riesgo
- Sistema operativo
- Asignación (empleado vinculado)

**Detalle de equipo**:
1. **Información general**: SO, IP, versión del agente
2. **Métricas**: Tráfico diario, procesos top
3. **Historial de alertas**: Todas las alertas de este equipo
4. **Configuración**: Horarios, carpetas vigiladas

**Acciones**:
- Asignar a empleado
- Ver historial

 completo
- Desactivar monitoreo temporal

### 3.4 Reportes

**Ubicación**: Menú → Reportes

**Tipos de reporte**:

1. **Reporte de Actividad**
   - Usuario: Comportamiento individual
   - Equipo: Métricas por PC
   - Departamento: Agregado por área

2. **Reporte de Cumplimiento**
   - Violaciones de política
   - Accesos fuera de horario
   - Uso de aplicaciones no autorizadas

3. **Reporte de Productividad**
   - Asistencia horaria
   - Tiempo activo vs inactivo
   - Archivos de trabajo creados

**Exportación**:
- CSV: Para análisis en Excel
- JSON: Para sistemas externos
- PDF: Para presentaciones (próximamente)

### 3.5 Auditoría

**Ubicación**: Menú → Auditoría

**Eventos auditados**:
- Inicio de sesión (éxito/fallo)
- Cambios de configuración
- Creación/modificación/eliminación de usuarios
- Cambios de políticas
- Rotación de API keys
- Resolución de alertas

**Campos del log**:
- Timestamp
- Actor (quién realizó la acción)
- Acción (qué hizo)
- Target (sobre qué/quién)
- IP origen
- User-Agent
- Metadata adicional

**Filtros**:
- Rango de fechas
- Usuario específico
- Tipo de acción
- Búsqueda de texto

### 3.6 RR.HH.

**Ubicación**: Menú → RR.HH.

**Funcionalidades**:

1. **Asistencia**:
   - Estado actual de empleados (Online/Offline)
   - Llegadas tarde
   - Salidas tempranas
   - Extensiones de almuerzo

2. **Configuración de Horarios**:
   - Por equipo/empleado
   - Inicio de jornada
   - Fin de jornada
   - Ventana de almuerzo
   - Tolerancia de llegada

**Vista del día**:
- Timeline visual de asistencia
- Códigos de color: Verde (puntual), Amarillo (tarde), Rojo (ausente)

### 3.7 Configuración

**Ubicación**: Menú → Configuración

Ver sección completa: [5. Configuración del Sistema](#5-configuración-del-sistema)

---

## 4. Gestión de Alertas

### 4.1 Tipos de Alertas

#### 4.1.1 Data Leak (Fuga de Datos)

**Triggers**:
- Upload > [umbral] MB en [tiempo]
- Upload a destino desconocido
- Upload fuera de horario
- Upload a dominio de riesgo (cloud storage personal)

**Indicadores**:
- `type: data_leak_suspected`
- Score típico: 60-90

**Qué revisar**:
1. ¿A dónde se envió? (dominio/IP)
2. ¿Qué proceso lo hizo?
3. ¿Está dentro de la jornada laboral?
4. ¿Es un patrón repetitivo?

#### 4.1.2 Suspicious Activity (Actividad Sospechosa)

**Triggers**:
- Proceso sospechoso detectado (ej: PowerShell ofuscado)
- Múltiples conexiones a IPs desconocidas
- Uso de aplicaciones no autorizadas

**Indicadores**:
- `type: suspicious_activity`
- Score típico: 40-70

#### 4.1.3 Policy Violation (Violación de Política)

**Triggers**:
- Exceso de conexiones simultáneas
- Ratio upload/download anómalo
- Acceso a categorías bloqueadas

**Indicadores**:
- `type: policy_violation`
- Score típico: 20-60

#### 4.1.4 Attendance (Asistencia)

**Triggers**:
- Late Arrival (llegada tarde)
- Extended Lunch (almuerzo extendido)
- Early Departure (salida temprana)

**Indicadores**:
- `type: attendance_*`
- Score típico: 10-30

### 4.2 Sistema de Scoring

**Cálculo del puntaje de riesgo (0-100)**:

```
Score = Base_Score + Modifiers

Modifiers:
+ Upload excesivo (+10-40)
+ Fuera de horario (+10)
+ Destino desconocido (+20)
+ Proceso sospechoso (+30)
+ Patrón repetitivo (+10)
- Destino confiable (-20)
- Dentro de baseline (-10)
```

**Severidades**:
- 🔴 **HIGH**: Score ≥ 70
- 🟡 **MEDIUM**: Score 40-69
- 🟢 **LOW**: Score < 40

### 4.3 Flujo de Investigación

#### Paso 1: Triage Inicial (2-5 min)

1. Review el score y tipo
2. Check si es horario laboral
3. Identifica el proceso responsable
4. Verifica el destino (¿conocido?)

**Decisión rápida**:
- ✅ Obvio falso positivo → **Descartar**
- ⚠️ Requiere análisis → **Investigar**
- 🔴 Urgente → **Escalar y asignar**

#### Paso 2: Investigación Profunda (10-30 min)

1. **Contexto del usuario**:
   - Rol/departamento
   - Historial de alertas previas
   - Baseline de comportamiento

2. **Análisis técnico**:
   - ¿Qué dominio/IP exactamente?
   - ¿WHOIS/categorización del destino?
   - ¿El proceso es legítimo?

3. **Correlación**:
   - Busca otros equipos con patrón similar
   - Revisa si hay campaña coordinada

#### Paso 3: Acción y Resolución

**Opciones**:

1. **Legítimo (Falso Positivo)**:
   - Agregar dominio a whitelist
   - Ajustar umbrales de política
   - Resolver como FALSE_POSITIVE

2. **Política violada (pero inofensivo)**:
   - Advertencia al usuario
   - Actualizar política si needed
   - Resolver como RESOLVED

3. **Incidente real**:
   - Contactar usuario/manager
   - Bloquear acceso temporal (si aplicable)
   - Escalar a CISO
   - Resolver con nota de acción tomada

### 4.4 Mejores Prácticas

✅ **Responder en tiempos**:
- HIGH: < 1 hora
- MEDIUM: < 4 horas
- LOW: < 24 horas

✅ **Documentar siempre**:
- Agregar comentario en cada cambio de estado
- Explicar decisión tomada

✅ **Feedback loop**:
- Si muchos falsos positivos del mismo tipo → ajustar políticas
- Compartir patrones con el equipo

---

## 5. Configuración del Sistema

### 5.1 Usuarios

**Ubicación**: Configuración → Usuarios

**Crear nuevo usuario**:
1. Click en **"+ Nuevo Usuario"**
2. Completar:
   - Nombre completo
   - Email (será username)
   - Rol
   - Contraseña temporal
3. Guardar

**Roles disponibles**:
- SUPERADMIN
- ADMIN
- ANALYST
- HR
- USER

**Editar usuario**:
- Click en el usuario en la lista
- Modificar campos
- Cambiar contraseña (opcional)
- Guardar

**Eliminar usuario**:
- Click en ícono de papelera
- Confirmar
- ⚠️ Queda en audit log pero no se puede recuperar

### 5.2 Políticas de Seguridad

**Ubicación**: Configuración → Políticas

**Categorías de política**:

#### 5.2.1 Umbrales de Tráfico

| Parámetro | Descripción | Valor Default | Recomendado |
|-----------|-------------|---------------|-------------|
| Upload Spike (MB) | Alerta si upload excede este valor en 10 min | 50 MB | 30-100 MB |
| After Hours (MB) | Upload fuera de horario | 10 MB | 5-20 MB |
| Upload Ratio | Multiplier upload/download | 5x | 3-10x |

#### 5.2.2 Baselines

El sistema aprende el comportamiento normal de usuarios/equipos.

| Parámetro | Descripción | Default |
|-----------|-------------|---------|
| Baseline Lookback Days | Días históricos para calcular baseline | 30 |
| Baseline Refresh Minutes | Frecuencia de actualización | 60 |
| Baseline Upload Multiplier | Alerta si > [multiplier] × baseline | 3.0 |
| Baseline Dest Multiplier | Alerta si destinos > [multiplier] × baseline | 2.5 |

#### 5.2.3 Procesos Sospechosos

Lista de procesos que generan alerta automática:

- `powershell` (con ciertos flags)
- `tor`
- `wireshark`
- `mimikatz`

**Modificar lista**:
1. Configuración → Políticas → Procesos Sospechosos
2. Agregar/eliminar procesos (case-insensitive)
3. Guardar

#### 5.2.4 Dominios Cloud

Categorías de servicios cloud (Dropbox, WeTransfer, etc.):

- `dropbox.com`
- `wetransfer.com`
- `drive.google.com`

Uploads a estos dominios pueden ser legítimos o no según contexto.

**Umbral**: Alert si > X MB a cloud en Y minutos

### 5.3 Notificaciones

**Ubicación**: Configuración → Notificaciones

#### 5.3.1 Email (SMTP)

**Configurar servidor SMTP**:
```
Host: smtp.gmail.com
Port: 587
Secure: STARTTLS
Username: alerts@tuempresa.com
Password: ********
From: secureguard@tuempresa.com
```

**Destinatarios de alertas**:
- Email principal de la compañía
- Lista separada por comas para múltiples

#### 5.3.2 Webhooks

**URL destino**: `https://hooks.slack.com/...` o Teams webhook

**Tipo**:
- Slack
- Microsoft Teams
- Generic (JSON POST)

**Eventos**:
- Nueva alerta (severidad >= MEDIUM)
- Alerta resuelta
- Equipo offline > 10 min

#### 5.3.3 Microsoft Teams

Integración directa con Teams para notificaciones enriquecidas.

**Setup**:
1. Crear Incoming Webhook en Teams
2. Copiar URL
3. Pegar en SecureGuard
4. Tipo: "teams"
5. Test → deberías ver mensaje en canal

### 5.4 Claves API

**Ubicación**: Configuración → Claves API

**API Key de la compañía**:
- Usado por agentes para autenticarse
- **CRÍTICO**: No compartir públicamente
- Rotación recomendada cada 90 días

**Rotar API Key**:
1. Click en "Generar Nueva Clave"
2. Confirmar (⚠️ los agentes dejarán de conectar con la antigua)
3. Copiar nueva clave
4. Actualizar `appsettings.json` en TODOS los agentes
5. Reiniciar servicios de agentes

### 5.5 Integraciones

**Ubicación**: Configuración → Integraciones

#### 5.5.1 Microsoft Teams

Ver sección 5.3.3

#### 5.5.2 Reportes Automatizados

**Configurar**:
- Frecuencia: Diario, Semanal, Mensual
- Destinatarios: Emails
- Contenido: Resumen de alertas, Top 10 equipos, etc.

---

## 6. Reportes y Análisis

### 6.1 Reporte de Actividad

**Generar**:
1. Reportes → Actividad
2. Seleccionar:
   - Rango de fechas
   - Nivel (Usuario/Equipo/Compañía)
   - Filtros adicionales
3. Click "Generar Reporte"

**Salida**:
- Gráfico de tráfico total
- Top 10 equipos por upload
- Top 10 destinos
- Lista de alertas generadas

### 6.2 Exportación de Datos

**Formatos**:
- **CSV**: Compatible con Excel, Tableau, Power BI
- **JSON**: Para integración con sistemas externos

**Datos exportables**:
- Alertas (con todos los campos)
- Equipos y su estado
- Logs de auditoría
- Métricas de tráfico

---

## 7. Administración de Usuarios

### 7.1 Gestión de Empleados

**Vincular equipo a empleado**:
1. Equipos Monitoreados
2. Click en equipo
3. "Asignar a Empleado"
4. Seleccionar empleado de la lista o crear nuevo
5. Guardar

**Beneficio**:
- Reportes por persona (no solo por equipo)
- Seguimiento cuando cambia de PC
- Alertas de asistencia personalizadas

### 7.2 Control de Acceso (RBAC)

**Matriz de permisos**:

| Acción | SUPERADMIN | ADMIN | ANALYST | HR | USER |
|--------|------------|-------|---------|----|----|
| Ver alertas | ✅ | ✅ | ✅ | ❌ | ❌ |
| Resolver alertas | ✅ | ✅ | ✅ | ❌ | ❌ |
| Crear usuarios | ✅ | ✅ | ❌ | ❌ | ❌ |
| Cambiar políticas | ✅ | ✅ | ❌ | ❌ | ❌ |
| Ver asistencia | ✅ | ✅ | ❌ | ✅ | ❌ |
| Ver reportes | ✅ | ✅ | ✅ | ✅ | ✅ |
| Rotar API Key | ✅ | ✅ | ❌ | ❌ | ❌ |
| Ver auditoría | ✅ | ✅ | ❌ | ❌ | ❌ |

---

## 8. Auditoría y Cumplimiento

### 8.1 Trazabilidad

Todas las acciones quedan registradas de forma **inmutable** en el log de auditoría.

**Información capturada**:
- Quién (actor)
- Qué (acción)
- Cuándo (timestamp)
- Sobre qué/quién (target)
- Desde dónde (IP)
- Con qué (user-agent)

### 8.2 Retención de Datos

**Default**:
- Telemetría: 90 días
- Alertas: 365 días
- Audit logs: Indefinido (o según política de empresa)

**Configurar retención**:
(Requiere acceso backend - contactar administrador técnico)

### 8.3 Exportación para Compliance

Para auditorías externas o cumplimiento normativo:

1. Auditoría → Exportar
2. Seleccionar rango de fechas
3. Formato: CSV o JSON
4. Incluir: Todos los campos + metadata

---

## 9. FAQ - Preguntas Frecuentes

### 9.1 Generales

**P: ¿Qué información recopila el agente?**  
R: Tráfico de red (bytes enviados/recibidos), lista de procesos activos, conexiones de red activas, resolución de dominios. **NO** captura contenido de archivos ni keystrokes.

**P: ¿Los empleados deben ser notificados?**  
R: Depende de la legislación local. En muchos países es obligatorio informar a empleados que están siendo monitoreados. Consulta con tu legal/RRHH.

**P: ¿Se puede monitorear tráfico HTTPS?**  
R: El agente ve volumen (cantidad de bytes) y destino (IP/dominio), pero NO puede descifrar el contenido cifrado por HTTPS.

### 9.2 Alertas

**P: ¿Por qué tengo tantos falsos positivos?**  
R: Probablemente los umbrales son muy bajos al inicio. Ajusta las políticas basándote en tu baseline real. Después de 30 días, el sistema aprenderá mejor.

**P: ¿Puedo silenciar alertas de un equipo/usuario específico?**  
R: No directamente, pero puedes ajustar baselines individuales o crear excepciones por equipo (funcionalidad avanzada - contacta soporte).

**P: ¿Las alertas se envían en tiempo real?**  
R: Casi. Hay un delay de 1-5 minutos entre la detección y la notificación (depende del intervalo de reporte del agente).

### 9.3 Agentes

**P: ¿Cuánto impacto tiene el agente en el rendimiento de la PC?**  
R: Mínimo. Típicamente <1% CPU y ~50 MB RAM. No interfiere con aplicaciones.

**P: ¿Qué pasa si el agente pierde conexión con el servidor?**  
R: El agente continúa recopilando datos localmente y los envía cuando se restablece la conexión (buffering). Dashboard mostrará el equipo como "Offline".

**P: ¿Puedo pausar el monitoreo temporalmente?**  
R: Sí, desde el dashboard: Equipos → [equipo] → Acciones → "Pausar Monitoreo". Reactivar manualmente después.

### 9.4 Seguridad y Privacidad

**P: ¿Quién puede ver las alertas?**  
R: Solo usuarios con rol ADMIN o ANALYST. SUPERADMIN también. HR y USER no tienen acceso.

**P: ¿Los datos están cifrados?**  
R: Sí. En tránsito (HTTPS) y en reposo (PostgreSQL con cifrado de columnas sensibles).

**P: ¿Cuánto tiempo se guardan los datos?**  
R: Ver sección 8.2 (Retención de Datos). Configurable según necesidades de compliance.

---

## 10. Troubleshooting

### 10.1 Dashboard

#### No puedo iniciar sesión

**Síntomas**:
- "Invalid credentials"
- "User not found"

**Soluciones**:
1. Verifica que estás usando el email correcto (no nombre de usuario)
2. Contraseña es case-sensitive
3. Si olvidaste contraseña: Click en "¿Olvidaste tu contraseña?" (si está habilitado)
4. Contacta administrador para reset manual

#### El dashboard está lento

**Causas comunes**:
- Muchas alertas sin resolver (>1000)
- Rango de fechas muy amplio en reportes
- Conexión lenta al servidor

**Soluciones**:
1. Resuelve/archiva alertas antiguas
2. Usa rangos de fechas más cortos
3. Verifica conectividad: `ping [servidor]`

### 10.2 Agentes

#### Equipo aparece "Offline" pero está encendido

**Causas**:
- Servicio detenido
- Configuración incorrecta
- Firewall bloqueando

**Soluciones**:
```powershell
# Verificar servicio
Get-Service SecureGuardAgent

# Si está detenido
Start-Service SecureGuardAgent

# Ver logs
Get-EventLog -LogName Application -Source "SecureGuard.Agent" -Newest 10
```

#### Error "401 Unauthorized"

**Causa**: API Key incorrecta

**Solución**:
1. Dashboard → Configuración → Claves API
2. Copiar API Key correcta
3. Editar `C:\Program Files\SecureGuard\appsettings.json`
4. Reemplazar valor en `ApiKey`
5. Reiniciar servicio

### 10.3 Alertas

#### No llegan notificaciones por email

**Verificar**:
1. Configuración → Notificaciones → SMTP está configurado
2. Test de conexión SMTP funciona
3. Revisar spam/junk en email
4. Verificar que severidad de alerta justifica notificación

#### Alertas duplicadas

**Causa**: Mismo evento detectado múltiples veces por falta de deduplicación

**Solución**: 
- Backend implementa deduplicación automática (ventana de 5 minutos)
- Si persiste, contacta soporte técnico

### 10.4 Rendimiento

#### Backend consume mucha CPU/memoria

**Causas**:
- Muchos agentes reportando simultáneamente
- Queries pesadas de reportes
- Base de datos sin optimizar

**Soluciones**:
1. Escalar a servidor más potente
2. Migrar a PostgreSQL (si aún usas SQLite)
3. Configurar índices de BD
4. Limitar concurrencia de agentes (aumentar `IntervalSeconds`)

---

## Apéndice A: Glosario

| Término | Definición |
|---------|----------|
| **Alerta** | Evento de seguridad/productividad que requiere atención |
| **Baseline** | Comportamiento normal aprendido de usuario/equipo |
| **Device ID** | Identificador único del equipo monitoreado |
| **DLP** | Data Loss Prevention (Prevención de Pérdida de Datos) |
| **RBAC** | Role-Based Access Control (Control de Acceso Basado en Roles) |
| **Score** | Puntaje de riesgo (0-100) |
| **Telemetría** | Datos enviados por el agente al backend |
| **Threshold** | Umbral que al superarse genera alerta |

---

## Apéndice B: Atajos de Teclado

| Atajo | Acción |
|-------|--------|
| `Ctrl + K` | Buscar global |
| `Alt + 1`-`9` | Navegar a sección (1=Resumen, 2=Alertas, etc.) |
| `Ctrl + Shift + T` | Toggle tema (Dark/Light) |
| `Ctrl + /` | Abrir ayuda rápida |

---

## Soporte Técnico

**Para asistencia**:
- Email: soporte@secureguard.com
- Documentación: https://docs.secureguard.com
- Teléfono: +1 (XXX) XXX-XXXX

**Horario de atención**:
- Lun-Vie 9:00-18:00 (horario local)
- Emergencias 24/7 (clientes enterprise)

---

*Documento actualizado: Enero 2026*  
*Versión: 1.0*
