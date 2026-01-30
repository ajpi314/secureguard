# Detalle Técnico del Dashboard - SecureGuard

Este documento describe en profundidad los componentes, configuraciones y elementos técnicos que conforman el Dashboard de SecureGuard.

---

## 1. Stack Tecnológico

| Componente | Tecnología | Versión | Justificación |
| :--- | :--- | :--- | :--- |
| **Framework** | React + Vite | 18.x | Velocidad de carga extrema y SPA. |
| **Lenguaje** | TypeScript | 5.x | Tipado estático para evitar bugs en producción. |
| **Estilos** | TailwindCSS | 3.x | Diseño consistente y responsivo móvil. |
| **Gráficos** | Recharts | 2.x | Visualización de datos ligera y animada. |
| **Iconos** | Lucide React | Latest | Iconografía moderna estándar. |
| **Estado** | React Query | 5.x | Caché inteligente y revalidación de datos. |

---

## 2. Elementos Realizados y Características

### A. Módulo de Autenticación (`/login`)
- **JWT Handling**: Manejo seguro de tokens en `localStorage` con rotación automática.
- **Protección de Rutas**: Sistema de rutas privadas (`PrivateRoute`) que redirige si no hay sesión.
- **Role-Based Redirect**: Superadmin va a `/overview`, Empleados van a `/me` (si se implementa portal empleado).

### B. Dashboard en Tiempo Real (`/`)
- **WebSockets (Preparado)**: Arquitectura lista para recibir eventos `socket.io` del backend.
- **Polling Inteligente**: Actualización cada 30s de estados de agentes y alertas si no hay socket.
- **Widgets**:
  - *Risk Score*: Calibrador visual de riesgo 0-100.
  - *Activity Chart*: Gráfico de área para ver volumen de datos transferidos.

### C. Sistema de Alertas (`/alerts`)
- **Filtros Avanzados**: Filtrado local y remoto por Severidad, Estado y Fecha.
- **Modal de Evidencia**: Visualizador de capturas de pantalla con zoom.
- **Resolución One-Click**: Botones rápidos para cerrar incidentes comunes.

### D. Gestión de Políticas (`/settings`)
- **Configuración Dinámica**: Formulario JSON-Schema para editar reglas de DLP sin redesplegar.
- **Validación de Tipos**: Evita que se ingresen valores erróneos (ej: letras en un campo de "MB máximos").

---

## 3. Configuraciones de Seguridad Implementadas

### A. En el Código (Frontend)
1.  **Sanitización de HTML**: Previene inyección XSS al renderizar logs.
2.  **No-Cache Headers**: Configurado para que datos sensibles no queden en caché del navegador en PC público.
3.  **Auto-Logout**: Cierre de sesión por inactividad (token expirado).

### B. En el Servidor (cPanel / .htaccess)
1.  **SPA Routing**: Redirección de todas las rutas a `index.html` para soportar React Router.
2.  **Compresión GZIP/Brotli**: Activada para reducir carga de JS/CSS en un 70%.
3.  **Security Headers**:
    - `X-Frame-Options: SAMEORIGIN` (Nadie puede incrustar tu dashboard en un iframe falso).
    - `X-Content-Type-Options: nosniff`.
    - `Strict-Transport-Security` (Forzar HTTPS).

---

## 4. Trabajo Realizado y Operaciones Soportadas

### Operaciones de Datos
- **CRUD Completo de Usuarios**: Crear, Leer, Actualizar, Borrar (Soft Delete).
- **CRUD de Empresas**: Solo Superadmin.
- **Auditoría**: Visualización de logs de quién hizo qué (ej: "Admin X borró alerta Y").

### Operaciones de Reportes
- **Exportación Data**: Capacidad de ver tablas grandes con paginación desde el servidor.
- **Rango de Fechas**: Selectores de fecha `Desde - Hasta` integrados en todas las vistas de análisis.

---

## 5. Elementos Pendientes (Futuros)
*Estas funciones están en diseño pero no en esta versión v1.0:*
- [ ] Modo Oscuro / Claro (Toggle).
- [ ] Exportar a PDF directamente desde el navegador.
- [ ] Integración con Slack (Solo Teams y Email soportados hoy).
