# Documentación de Entrega - SecureGuard v1.0
**Cliente:** Espacio Automatizado
**Fecha:** 26 de Enero, 2026

---

## 1. Accesos del Sistema

| Componente | URL / IP | Estado |
|------------|----------|--------|
| **Panel de Control (Frontend)** | [https://monitor.espacioautomatizado.cl](https://monitor.espacioautomatizado.cl) | 🟢 **EN LÍNEA** |
| **API Servidor (Backend)** | *Pendiente de VPS* (DigitalOcean) | ⏳ *En Espera* |
| **Documentación Técnica** | `/docs/` en repositorio | 🟢 Completa |

## 2. Credenciales Administrativas
*(Estas son las credenciales por defecto para el primer inicio. Se recomienda cambiarlas inmediatamente).*

- **Usuario Superadmin**: `admin@secureguard.internal`
- **Contraseña Inicial**: `Admin123!` (o la que se haya configurado en base de datos)

---

## 3. Resumen de Arquitectura (Híbrida)

El sistema utiliza una arquitectura moderna y eficiente en costos:

1.  **Frontend (cPanel)**:
    - Aloja toda la interfaz visual.
    - Aprovecha el hosting existente de la empresa.
    - Protegido con SSL (Candado verde) y reglas anti-hackers.

2.  **Backend (VPS DigitalOcean)** (Pendiente):
    - Procesará la inteligencia artificial y las alertas.
    - Manejará la base de datos segura.
    - Costo estimado: ~$6-12 USD/mes.

---

## 4. Estado Actual del Proyecto

✅ **Diseño y Desarrollo**: Completado al 100%.
✅ **Pruebas de Calidad (QA)**: Aprobadas (Unitarias, E2E y Carga).
✅ **Seguridad**: Implementada (Roles, Encriptación, Headers de seguridad).
✅ **Despliegue Frontend**: Completado en cPanel.

🛑 **Bloqueante Actual**: Falta provisión del servidor VPS (Método de pago).

---

## 5. Próximos Pasos (Inmediatos)

1.  **Activar VPS**: Ingresar método de pago en DigitalOcean.
2.  **Desplegar Backend**: Subir el "cerebro" del sistema al VPS.
3.  **Conexión Final**: Apuntar el Frontend al nuevo Backend.
4.  **Capacitación**: Sesión de 30 min para enseñar el uso del panel.
