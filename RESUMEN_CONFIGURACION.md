# 📋 RESUMEN RÁPIDO - CONFIGURACIÓN PARA PRODUCCIÓN

## 🎯 OBJETIVO
Configurar el proyecto para funcionar tanto en **DESARROLLO** como en **PRODUCCIÓN** (Netlify).

---

## 📂 ARCHIVOS QUE DEBES CREAR AHORA

### 1️⃣ BACKEND - `backend/.env` 

```bash
NODE_ENV=development
PORT=5000
CLERK_SECRET_KEY=sk_test_COPIAR_DE_CLERK_DASHBOARD
SUPABASE_URL=https://nyrtlqmdanupkgrlriwc.supabase.co
SUPABASE_SERVICE_ROLE_KEY=COPIAR_DE_SUPABASE_MEXICO
SUPABASE_COLOMBIA_URL=https://rqxgxkjngsdhxgfxpshd.supabase.co
SUPABASE_COLOMBIA_SERVICE_ROLE_KEY=COPIAR_DE_SUPABASE_COLOMBIA
JWT_SECRET=genera_uno_aleatorio_aqui
FRONTEND_URL=http://localhost:5173
```

**📍 Dónde obtener las keys:**
- `CLERK_SECRET_KEY`: [Clerk Dashboard](https://dashboard.clerk.com) → API Keys → Secret Key (`sk_test_...`)
- `SUPABASE_SERVICE_ROLE_KEY`: [Supabase](https://supabase.com/dashboard) → Settings → API → service_role key

---

### 2️⃣ FRONTEND - `frontend/.env`

```bash
VITE_CLERK_PUBLISHABLE_KEY=pk_test_COPIAR_DE_CLERK_DASHBOARD
VITE_API_URL=http://localhost:5000/api
```

**📍 Dónde obtener:**
- `VITE_CLERK_PUBLISHABLE_KEY`: Clerk Dashboard → API Keys → Publishable Key (`pk_test_...`)

---

## 🚀 PARA DESPLEGAR EN PRODUCCIÓN

### PASO 1: Deploy Backend (Render.com)

1. Ir a [render.com](https://render.com) y crear cuenta
2. **New +** → **Web Service**
3. Conectar tu repositorio de GitHub
4. Configuración:
   ```
   Name: basari-backend
   Root Directory: backend
   Build Command: npm install && npm run build
   Start Command: npm start
   ```

5. **Environment Variables** (agregar todas):
   ```
   NODE_ENV=production
   CLERK_SECRET_KEY=sk_live_... ← CAMBIAR A LIVE
   SUPABASE_URL=https://nyrtlqmdanupkgrlriwc.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=tu_key_aqui
   SUPABASE_COLOMBIA_URL=https://rqxgxkjngsdhxgfxpshd.supabase.co
   SUPABASE_COLOMBIA_SERVICE_ROLE_KEY=tu_key_aqui
   JWT_SECRET=un_secret_diferente_mas_seguro
   FRONTEND_URL=https://tu-app.netlify.app ← CAMBIAR DESPUÉS
   ```

6. **Deploy** → Esperar a que termine
7. **Copiar URL del backend:** `https://basari-backend.onrender.com`

---

### PASO 2: Deploy Frontend (Netlify)

1. Ir a [netlify.com](https://netlify.com) y crear cuenta
2. **Add new site** → **Import from Git**
3. Conectar tu repositorio de GitHub
4. Configuración:
   ```
   Base directory: frontend
   Build command: npm run build
   Publish directory: frontend/dist
   ```

5. **Site settings** → **Environment variables** → Agregar:
   ```
   VITE_CLERK_PUBLISHABLE_KEY=pk_live_... ← CAMBIAR A LIVE
   VITE_API_URL=https://basari-backend.onrender.com/api ← URL del paso 1
   ```

6. **Deploy site** → Esperar a que termine
7. **Copiar URL de Netlify:** `https://tu-app.netlify.app`

---

### PASO 3: Actualizar CORS del Backend

1. Volver a Render.com → Tu servicio de backend
2. **Environment** → Editar `FRONTEND_URL`
3. Cambiar a: `https://tu-app.netlify.app` (la URL real de Netlify)
4. **Guardar** → Render automáticamente redeploy

---

## ✅ VERIFICACIÓN

### ✓ Backend funcionando:
```bash
# Prueba este URL en el navegador
https://basari-backend.onrender.com/api/saludo

# Debe responder:
{"mensaje": "Hola desde el backend con TypeScript 🚀"}
```

### ✓ Frontend funcionando:
1. Abrir `https://tu-app.netlify.app`
2. Hacer login con Clerk
3. Ver productos de México
4. Cambiar a Colombia con los botones 🇲🇽 🇨🇴
5. Verificar badge "Solo lectura" si no eres de ese país

---

## 🔄 FLUJO DE TRABAJO

### En Desarrollo:
```bash
# Terminal 1
cd backend
npm run dev

# Terminal 2
cd frontend
npm run dev

# Abrir: http://localhost:5173
```

### En Producción:
1. Hacer cambios en el código
2. `git add .` → `git commit -m "mensaje"` → `git push`
3. Netlify y Render automáticamente detectan y redeploy ✅

---

## 📁 ARCHIVOS CREADOS

✅ `backend/package.json` - Scripts actualizados
✅ `frontend/package.json` - Scripts actualizados
✅ `netlify.toml` - Configuración de Netlify
✅ `DEPLOY_INSTRUCTIONS.md` - Guía completa paso a paso
✅ `CONFIGURACION_ENV.md` - Explicación detallada de variables
✅ `RESUMEN_CONFIGURACION.md` - Este archivo (resumen rápido)

---

## 🆘 SI ALGO NO FUNCIONA

### Error: "Invalid API Key" en login
❌ Problema: Estás usando `sk_test_...` en producción
✅ Solución: Cambiar a `sk_live_...` en Render y `pk_live_...` en Netlify

### Error: CORS en el navegador
❌ Problema: `FRONTEND_URL` no coincide
✅ Solución: Actualizar `FRONTEND_URL` en Render con la URL real de Netlify

### Error: No se ven datos
❌ Problema: Keys de Supabase incorrectas
✅ Solución: Copiar nuevamente las keys desde Supabase Dashboard

---

## 🎯 LO QUE NECESITAS AHORA

1. ✅ Crear `backend/.env` con tus keys
2. ✅ Crear `frontend/.env` con tus keys
3. ✅ Probar en desarrollo: `npm run dev` en ambos
4. ✅ Si funciona → Seguir `DEPLOY_INSTRUCTIONS.md` para producción

---

**¿TODO CLARO? 🚀**

Lee el archivo `DEPLOY_INSTRUCTIONS.md` para el proceso completo de deployment.

