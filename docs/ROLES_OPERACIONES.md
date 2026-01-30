# Guía de Roles y Operaciones - SecureGuard

Esta guía detalla **exactamente** qué puede hacer cada perfil de usuario en cada pantalla del sistema.

---

## 1. Resumen de Roles

| Rol | Nivel | Descripción |
| :--- | :--- | :--- |
| **SUPERADMIN** | Dios | Control total de todas las empresas. Mantenimiento del sistema. |
| **ADMIN** | Gerente | Control total SU empresa. Ve todo de sus empleados. |
| **ANALYST** | Técnico | Solo ve alertas técnicas y seguridad. No ve datos sensibles de RRHH. |
| **HR** (RRHH) | Recursos Humanos | Ve asistencia y productividad. No ve detalles técnicos de red. |

---

## 2. Operaciones por Pantalla (Dashboard)

### 🏠 2.1 Pantalla: Overview (Inicio)
**URL:** `/`

| Elemento Visual | SUPERADMIN | ADMIN | ANALYST | HR |
| :--- | :---: | :---: | :---: | :---: |
| **Gráfico Riesgo Global** | ✅ (Todas) | ✅ (Suya) | ✅ | ❌ |
| **Top Usuarios Riesgosos** | ✅ | ✅ | ✅ (Anonimizado) | ✅ |
| **Mapa de Calor Conexiones** | ✅ | ✅ | ✅ | ❌ |
| **Estado de Agentes (Offline/Online)** | ✅ | ✅ | ✅ | ❌ |

---

### 🚨 2.2 Pantalla: Alertas
**URL:** `/alerts`

| Operación | SUPERADMIN | ADMIN | ANALYST | HR |
| :--- | :---: | :---: | :---: | :---: |
| **Ver Lista de Alertas** | ✅ | ✅ | ✅ | ❌ |
| **Ver Captura de Pantalla (Evidencia)** | ✅ | ✅ | ✅ | ❌ |
| **Marcar como "Falso Positivo"** | ✅ | ✅ | ✅ | ❌ |
| **Resolver Alerta** | ✅ | ✅ | ✅ | ❌ |
| **Asignar Alerta a Investigador** | ✅ | ✅ | ✅ | ❌ |

---

### 👥 2.3 Pantalla: Empleados / Personas
**URL:** `/employees`

| Operación | SUPERADMIN | ADMIN | ANALYST | HR |
| :--- | :---: | :---: | :---: | :---: |
| **Ver Lista Empleados** | ✅ | ✅ | ✅ | ✅ |
| **Crear Nuevo Empleado** | ✅ | ✅ | ❌ | ✅ |
| **Editar Empleado** | ✅ | ✅ | ❌ | ✅ |
| **Desactivar Empleado** | ✅ | ✅ | ❌ | ✅ |
| **Ver Productividad (Horas)** | ✅ | ✅ | ❌ | ✅ |
| **Ver Detalle Técnico (IP/PC)** | ✅ | ✅ | ✅ | ❌ |

---

### ⚙️ 2.4 Pantalla: Configuración (Settings)
**URL:** `/settings`

| Operación | SUPERADMIN | ADMIN | ANALYST | HR |
| :--- | :---: | :---: | :---: | :---: |
| **Crear Nuevas Empresas** | ✅ | ❌ | ❌ | ❌ |
| **Editar Datos Empresa** | ✅ | ✅ | ❌ | ❌ |
| **Rotar API Key (Seguridad)** | ✅ | ✅ | ❌ | ❌ |
| **Configurar SMTP (Email)** | ✅ | ✅ | ❌ | ❌ |
| **Cambiar Políticas (Umbrales DLP)** | ✅ | ✅ | ✅ | ❌ |

---

## 3. Matriz de Permisos Críticos

### ¿Quién puede ver qué?

1.  **Evidencia Forense (Screenshots/Logs)**
    *   **ADMIN**: SÍ
    *   **ANALYST**: SÍ
    *   **HR**: NO (Protección de privacidad técnica)

2.  **Gestión de Usuarios Admin**
    *   **SUPERADMIN**: Puede crear Admins para cualquier empresa.
    *   **ADMIN**: Puede crear Analistas o HR solo para SU empresa.

3.  **Facturación / Planes**
    *   Solo **SUPERADMIN**.

---

## 4. Flujos de Trabajo Típicos

### A. Flujo de Investigación de Fuga (DLP)
**Actor: ANALYST**
1. Recibe notificación email "Data Leak Detected".
2. Entra a `/alerts`.
3. Revisa el **payload** (qué archivo se subió).
4. Revisa **captura de pantalla**.
5. Marca como `CONFIRMED`.
6. Escala al ADMIN.

### B. Flujo de Asistencia (RRHH)
**Actor: HR**
1. Entra a `/employees`.
2. Filtra por "Llegadas tarde hoy".
3. Exporta reporte a Excel/PDF.
4. Contacta al empleado.

### C. Flujo de Alta de Cliente
**Actor: SUPERADMIN**
1. Entra a `/settings`.
2. Crea nueva organización "Cliente Nuevo S.A.".
3. Genera API Key.
4. Crea usuario "admin@clientenuevo.com".
5. Entrega credenciales.
