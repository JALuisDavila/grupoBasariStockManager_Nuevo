# 🚀 Configuración para Render.com

## Variables de Entorno Requeridas

Configura estas variables de entorno en Render.com (Settings → Environment):

### ✅ OBLIGATORIAS:

```bash
# Supabase México (Base de datos principal y Auth)
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key-aqui

# Supabase Colombia (Base de datos secundaria)
SUPABASE_COLOMBIA_URL=https://tu-proyecto-colombia.supabase.co
SUPABASE_COLOMBIA_SERVICE_ROLE_KEY=tu-service-role-key-colombia-aqui
```

### ⚙️ OPCIONALES (con valores por defecto):

```bash
# Puerto del servidor (default: 5000)
PORT=5000

# URL del frontend para CORS (default: http://localhost:5173)
FRONTEND_URL=https://tu-frontend.vercel.app
```

## 📋 Pasos para Desplegar en Render.com

1. **Conecta tu repositorio** a Render.com

2. **Configura el servicio:**
   - **Tipo:** Web Service
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Environment:** Node

3. **Agrega las variables de entorno** en Settings → Environment

4. **Verifica que el build funcione:**
   - Render ejecutará `npm run build` que compila TypeScript a JavaScript
   - El servidor iniciará con `npm start` que ejecuta `node dist/server.js`

## ⚠️ IMPORTANTE

- ❌ **NO** necesitas `CLERK_SECRET_KEY` (ya no se usa)
- ✅ **SÍ** necesitas `SUPABASE_SERVICE_ROLE_KEY` (para operaciones admin en Supabase Auth)
- ✅ **SÍ** necesitas `SUPABASE_COLOMBIA_SERVICE_ROLE_KEY` (para sincronización con Colombia)

## 🔍 Verificación

Una vez desplegado, verifica que el servidor esté corriendo:
- Endpoint de prueba: `https://tu-backend.onrender.com/api/saludo`
- Debe responder: `{ "mensaje": "Hola desde el backend con TypeScript 🚀" }`

## 📝 Notas

- El backend usa TypeScript compilado a JavaScript
- Los logs mostrarán si Supabase se conectó correctamente
- Si falta alguna variable obligatoria, el servidor NO iniciará y mostrará un error claro

