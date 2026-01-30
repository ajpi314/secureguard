# Guía de Preparación para Video Demo 🎥

Como el servidor VPS aún no está listo, grabaremos el video usando tu PC como **"Servidor Local"**. Esto permitirá que todo funcione rápido y perfecto para la grabación.

---

## 🏗️ Paso 1: Levantar el "Cerebro" (Backend)

Necesitamos que el backend corra en tu PC para procesar los datos.

1.  Abre una terminal en VS Code.
2.  Ve a la carpeta backend: `cd backend`
3.  Inicia el servidor: `npm run dev`
    *   *Deberías ver: "Server running on port 4000" y "Connected to Database".*

## 🖥️ Paso 2: Levantar el Dashboard (Frontend)

Usaremos la versión local para que conecte con tu backend local.

1.  Abre **otra** terminal en VS Code.
2.  Ve a la carpeta dashboard: `cd dashboard`
3.  Inicia la web: `npm run dev`
4.  Abre el link que te da (ej: `http://localhost:5173`) en tu navegador.

### 🕵️ Paso 3: Preparar el Agente (Simulación Empleado)

El agente vigilará TU propio PC para la demo.

1.  Abre una terminal nueva (PowerShell o CMD).
2.  Ve a la carpeta del proyecto.
3.  Ejecuta el agente (C#): `dotnet run --project agent/SecureGuard.Agent.csproj`
    *   *Nota: Si no tienes dotnet instalado, avísame. Debería decir "Worker running at: ..."*

---

## 🧪 Cómo simular las pruebas del video

### Escena: "Empleado abre PowerShell"
1.  Asegúrate que el agente esté corriendo.
2.  Abre el menú inicio y busca "PowerShell". Abrelo.
3.  En 5-10 segundos, deberías ver la alerta aparecer en el Dashboard (en la pantalla del Admin).

### Escena: "Archivos Ocultos / Sensibles"
1.  Crea una carpeta llamada `CONFIDENCIAL` en tu escritorio.
2.  El agente debe estar configurado para vigilarla (revisar `policies`).
3.  Copia un archivo adentro.
4.  Debería saltar la alerta.

### Escena: "Teams"
1.  Si tienes configurado el Webhook de Teams en `.env`, las alertas llegarán ahí automáticamente.

---

## 🧹 Limpieza Post-Demo
Cuando termines de grabar, simplemente cierra las terminales con `Ctrl + C` para detener todo.
