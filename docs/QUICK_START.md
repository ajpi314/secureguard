# SecureGuard - Guia Rapida de Inicio

**Tiempo estimado: 5 minutos**

## 1. Acceso al Dashboard

1. Abre tu navegador en: `http://[servidor-secureguard]`
2. Credenciales: se leen desde `backend/.env`.
3. Si no tienes `.env`, ejecuta `scripts/setup_dev_env.ps1` para generar credenciales de desarrollo.

## 2. Instalacion del Agente (en cada PC a monitorear)

### Opcion A: Instalacion rapida
```powershell
# 1. Descargar agente del servidor
# 2. Copiar a C:\Program Files\SecureGuard\
# 3. Editar appsettings.json con tu API Key
# 4. Ejecutar como servicio
```

### Opcion B: Manual completo
Ver: [AGENT_INSTALL.md](./AGENT_INSTALL.md)

## 3. Configuracion basica

### Obtener API Key
1. Dashboard -> **Configuracion** -> **Claves API**
2. Copiar el valor de "API Key de la compania"

### Configurar el Agente
Editar `C:\Program Files\SecureGuard\appsettings.json`:
```json
{
  "Agent": {
    "BackendUrl": "http://[tu-servidor]:4000",
    "ApiKey": "TU-API-KEY-AQUI",
    "CompanyId": "org-default",
    "IntervalSeconds": 60
  }
}
```

## 4. Verificar funcionamiento

1. **Dashboard**: Ir a **Equipos Monitoreados**
2. Debes ver tu PC listado en ~1 minuto
3. Si no aparece, ver [Troubleshooting](#troubleshooting-rapido)

## 5. Gestionar primera alerta

Cuando aparezca una alerta:
1. **Panel -> Alertas** -> Click en la alerta
2. Revisar detalles (trafico, procesos, destinos)
3. Acciones disponibles:
   - **Investigar**: Marca como bajo analisis
   - **Falso Positivo**: Descarta
   - **Resolver**: Cierra el caso

## Troubleshooting rapido

| Problema | Solucion |
|----------|----------|
| PC no aparece en dashboard | Verificar `BackendUrl` y `ApiKey` en appsettings.json |
| Alerta de "conexion rechazada" | Backend no esta corriendo o firewall bloquea puerto 4000 |
| Dashboard no carga | Verificar que backend responda en http://localhost:4000/api/health |

## Proximos pasos

1. Configurar **Politicas** personalizadas (Configuracion -> Politicas)
2. Crear **Usuarios** adicionales (Configuracion -> Usuarios)
3. Configurar **Email SMTP** para alertas (Configuracion -> Notificaciones)
4. Leer el [Manual Completo](./USER_MANUAL.md) para funciones avanzadas

---

Necesitas ayuda? Ver [USER_MANUAL.md](./USER_MANUAL.md) seccion FAQ
