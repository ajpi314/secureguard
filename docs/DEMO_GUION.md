# Guion de Video Demo - SecureGuard v1.0 🎬

**Duración estimada:** 3-5 minutos
**Objetivo:** Demostrar el flujo completo desde la gestión hasta la detección de incidentes.

---

## 🎭 Escena 1: Introducción y Superadmin (1 min)

**Acción:** Login como `admin` (Superadmin).
**Narración:**
"Hola, esta es la demo de SecureGuard. Iniciaremos sesión como Superadministrador para configurar el entorno."

1.  **Dashboard Global:**
    *   Muestra el mapa y gráficos.
    *   "Desde aquí tengo visión global de todas las empresas protegidas."
2.  **Crear Empresa:**
    *   Ir a *Configuración* -> *Nueva Empresa*.
    *   Llenar: "Demo Corp".
    *   "Creamos un entorno aislado para un nuevo cliente en segundos."
3.  **Crear Admin de Empresa:**
    *   Ir a *Usuarios* -> *Nuevo Usuario*.
    *   Crear: `gerente@demo.com` asignado a "Demo Corp".
    *   "Asignamos un administrador que solo podrá ver sus propios datos."

---

## 🎭 Escena 2: El Administrador Local (1 min)

**Acción:** Logout Superadmin -> Login como `gerente@demo.com`.
**Narración:**
"Ahora soy el Gerente de Demo Corp. Noten que mi vista está limpia y solo veo mi organización."

1.  **Invitar Empleado:**
    *   Ir a *Empleados* -> *Nuevo*.
    *   "Doy de alta a un operador para monitorear."
    *   Muestra las opciones de políticas (Bloquear USB, Grabar pantalla: ON).
2.  **Configurar Política:**
    *   Ir a *Políticas*.
    *   "Configuramos una regla estricta: Nadie puede abrir PowerShell ni carpetas ocultas."

---

## 🎭 Escena 3: El Incidente (Live Action) ⚡ (1.5 min)

**Acción:**
*   Minimizar el navegador.
*   Mostrar el escritorio de Windows (Simulando ser el Empleado).

**Narración:**
"Ahora soy el empleado trabajando en mi día a día. El agente de SecureGuard está corriendo invisible en segundo plano."

1.  **Intento de Hacking (PowerShell):**
    *   Abrir PowerShell.
    *   Escribir un comando cualquiera (`ls`).
    *   **Corte rápido al Dashboard:** Mostrar cómo aparece la alerta instantánea "Proceso Prohibido Detectado".
2.  **Acceso a Archivos Sensibles:**
    *   Intentar entrar a una carpeta oculta o llamada "Secretos".
    *   **Corte al Dashboard:** Nueva alerta CRÍTICA.
    *   **Mostrar Teams:** Mostrar la notificación llegando al celular/PC en Microsoft Teams.

---

## 🎭 Escena 4: Resolución y Evidencia (1 min)

**Acción:** Volver al Dashboard como Admin.

1.  **Revisión Forense:**
    *   Clic en la Alerta roja.
    *   **ZOOM a la evidencia:** Mostrar que capturó el nombre del PC, la hora exacta y qué proceso era.
2.  **Resolución:**
    *   Clic en botón "Resolver" (o "Bloquear Usuario").
## 🎭 Escena 4: El Analista de Seguridad (Investigación Técnica) (1 min)

**Acción:** Logout -> Login como `analista@demo.com`.
**Narración:**
"Entramos ahora como el Analista de Seguridad. Observen que mi menú es más técnico."

1.  **Investigación Profunda:**
    *   Ir a la alerta que acabamos de generar.
    *   "A diferencia del Admin, yo puedo ver detalles forenses: IP de origen, Hash del proceso y tráfico de red."
    *   "Confirmo que fue un intento real y lo marco como 'Investigación en curso'."
2.  **Mapa de Amenazas:**
    *   Ir a *Mapa en vivo*.
    *   Ver desde dónde se conectan los agentes.

---

## 🎭 Escena 5: Recursos Humanos (Productividad) (1 min)

**Acción:** Logout -> Login como `rrhh@demo.com`.
**Narración:**
"Finalmente, el rol de RRHH. Aquí NO vemos alertas de seguridad ni datos técnicos. Solo personas."

1.  **Asistencia:**
    *   Ir a *Empleados*.
    *   "Vemos quién llegó tarde hoy y quién está activo."
2.  **Productividad:**
    *   Entrar al perfil del empleado "Eduardo".
    *   "El sistema calcula automáticamente las horas trabajadas vs. tiempos de ocio, sin invadir la privacidad técnica del PC."

---

## 🎭 Escena 6: Cierre y Conclusión
