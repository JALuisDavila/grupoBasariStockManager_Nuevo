# 🚀 INSTRUCCIONES DE DEPLOYMENT - GRUPO BASARI

## 📋 TABLA DE CONTENIDO
1. [Configuración de Variables de Entorno](#1-configuración-de-variables-de-entorno)
2. [Deploy del Backend](#2-deploy-del-backend)
3. [Deploy del Frontend (Netlify)](#3-deploy-del-frontend-netlify)
4. [Verificación Post-Deploy](#4-verificación-post-deploy)

---

## 1. CONFIGURACIÓN DE VARIABLES DE ENTORNO

### 🔧 BACKEND - Crear archivo `backend/.env`

Para **DESARROLLO**, crea `backend/.env`:

```bash
# DESARROLLO
NODE_ENV=development
PORT=5000

# CLERK (Development Keys)
CLERK_SECRET_KEY=sk_test_tu_key_de_clerk_aqui

# SUPABASE MÉXICO
SUPABASE_URL=https://nyrtlqmdanupkgrlriwc.supabase.co
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key_mexico

# SUPABASE COLOMBIA
SUPABASE_COLOMBIA_URL=https://rqxgxkjngsdhxgfxpshd.supabase.co
SUPABASE_COLOMBIA_SERVICE_ROLE_KEY=tu_service_role_key_colombia

# JWT
JWT_SECRET=tu_jwt_secret_super_seguro_32_caracteres_minimo

# FRONTEND URL
FRONTEND_URL=http://localhost:5173
```

Para **PRODUCCIÓN**, en tu plataforma de hosting (Render/Railway/Heroku), configura estas mismas variables pero con:
- `NODE_ENV=production`
- `CLERK_SECRET_KEY=sk_live_...` (Production key)
- `FRONTEND_URL=https://tu-app.netlify.app`
- Mismo JWT_SECRET (o diferente si prefieres separar desarrollo/producción)

---

### 🎨 FRONTEND - Crear archivo `frontend/.env`

Para **DESARROLLO**, crea `frontend/.env`:

```bash
# DESARROLLO
VITE_CLERK_PUBLISHABLE_KEY=pk_test_tu_publishable_key_de_clerk
VITE_API_URL=http://localhost:5000/api
```

Para **PRODUCCIÓN** en Netlify:
**NO CREAR ARCHIVO .env.production**, sino configurar en Netlify UI:

1. Ve a tu proyecto en Netlify
2. **Site settings** → **Build & deploy** → **Environment variables**
3. Agrega:
   ```
   VITE_CLERK_PUBLISHABLE_KEY=pk_live_tu_publishable_key_live
   VITE_API_URL=https://tu-backend.onrender.com/api
   ```

---

## 2. DEPLOY DEL BACKEND

### 🔹 OPCIÓN A: Render.com (Recomendado - GRATIS)

1. **Crear cuenta en [Render.com](https://render.com)**

2. **Crear nuevo Web Service:**
   - Click en "New +" → "Web Service"
   - Conecta tu repositorio de GitHub/GitLab
   - Configuración:
     ```
     Name: basari-backend
     Root Directory: backend
     Environment: Node
     Build Command: npm install && npm run build
     Start Command: npm start
     ```

3. **Agregar variables de entorno:**
   - En la sección "Environment"
   - Agrega TODAS las variables del archivo `.env` de producción:
     - `NODE_ENV=production`
     - `CLERK_SECRET_KEY=sk_live_...`
     - `SUPABASE_URL=...`
     - `SUPABASE_SERVICE_ROLE_KEY=...`
     - `SUPABASE_COLOMBIA_URL=...`
     - `SUPABASE_COLOMBIA_SERVICE_ROLE_KEY=...`
     - `JWT_SECRET=...`
     - `FRONTEND_URL=https://tu-app.netlify.app`

4. **Deploy**
   - Render automáticamente hará el deploy
   - Tu backend estará en: `https://basari-backend.onrender.com`

---

### 🔹 OPCIÓN B: Railway.app

1. **Crear cuenta en [Railway.app](https://railway.app)**

2. **Crear nuevo proyecto:**
   - "New Project" → "Deploy from GitHub repo"
   - Selecciona tu repo → Selecciona carpeta `backend`

3. **Configurar variables de entorno:**
   - Settings → Variables
   - Agrega todas las variables de producción

4. **Deploy automático**
   - Railway detecta Node.js y hace deploy automáticamente

---

## 3. DEPLOY DEL FRONTEND (NETLIFY)

### 📦 Paso 1: Preparar el proyecto

1. **Actualizar `frontend/.env` (desarrollo):**
   ```bash
   VITE_CLERK_PUBLISHABLE_KEY=pk_test_tu_key
   VITE_API_URL=http://localhost:5000/api
   ```

2. **Verificar que compile localmente:**
   ```bash
   cd frontend
   npm run build
   # Debe crear carpeta dist/ sin errores
   ```

---

### 🌐 Paso 2: Deploy en Netlify

#### OPCIÓN A: Deploy desde GitHub (Recomendado)

1. **Ir a [Netlify](https://netlify.com)** y crear cuenta

2. **Nuevo sitio desde Git:**
   - "Add new site" → "Import an existing project"
   - Conecta tu repositorio de GitHub
   - Configuración:
     ```
     Base directory: frontend
     Build command: npm run build
     Publish directory: frontend/dist
     ```

3. **Configurar variables de entorno en Netlify:**
   - Site settings → Build & deploy → Environment variables
   - Agregar:
     ```
     VITE_CLERK_PUBLISHABLE_KEY=pk_live_tu_key_live_de_clerk
     VITE_API_URL=https://basari-backend.onrender.com/api
     ```
   - ⚠️ **IMPORTANTE:** Cambiar `VITE_API_URL` por la URL real de tu backend

4. **Deploy:**
   - Netlify automáticamente hace build y deploy
   - Tu app estará en: `https://random-name-123.netlify.app`
   - Puedes cambiar el nombre en Site settings

---

#### OPCIÓN B: Deploy manual

```bash
cd frontend
npm run build
npx netlify-cli deploy --prod
```

---

### 🔧 Paso 3: Configurar CORS en Backend

1. **Editar `backend/src/server.ts`** (ya debería estar así):

```typescript
const corsOptions = {
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
};

app.use(cors(corsOptions));
```

2. **Actualizar variable en Render/Railway:**
   ```
   FRONTEND_URL=https://tu-app-real.netlify.app
   ```

3. **Redeploy del backend** para aplicar cambios

---

## 4. VERIFICACIÓN POST-DEPLOY

### ✅ Checklist de Verificación

#### Backend:
- [ ] Backend arrancó sin errores
- [ ] Logs muestran conexión a Supabase México
- [ ] Logs muestran conexión a Supabase Colombia
- [ ] Endpoint de salud funciona: `https://tu-backend.com/api/health`

#### Frontend:
- [ ] App carga sin errores
- [ ] Login con Clerk funciona
- [ ] Se pueden ver productos de México
- [ ] Se pueden cambiar a BD de Colombia
- [ ] Indicador "Solo lectura" aparece correctamente
- [ ] Permisos funcionan (no se puede editar en BD ajena)

#### CORS:
- [ ] No hay errores de CORS en la consola del navegador
- [ ] Las requests del frontend al backend funcionan

---

## 🔐 SEGURIDAD - CHECKLIST

Antes de producción, verifica:

- [ ] Todas las `CLERK_SECRET_KEY` son de **PRODUCCIÓN** (`sk_live_...`)
- [ ] Todas las `VITE_CLERK_PUBLISHABLE_KEY` son de **PRODUCCIÓN** (`pk_live_...`)
- [ ] `JWT_SECRET` es diferente al de desarrollo y muy seguro
- [ ] Variables de entorno NO están en el código (solo en .env)
- [ ] Archivos `.env` están en `.gitignore`
- [ ] CORS apunta solo a tu dominio de Netlify
- [ ] Backups de Supabase están habilitados

---

## 📱 OBTENER KEYS DE CLERK

### Development Keys:
1. Ir a [Clerk Dashboard](https://dashboard.clerk.com)
2. Selecciona tu aplicación
3. API Keys → Copiar:
   - `CLERK_SECRET_KEY` (empieza con `sk_test_...`)
   - `CLERK_PUBLISHABLE_KEY` (empieza con `pk_test_...`)

### Production Keys:
1. En Clerk Dashboard
2. **Switch to Production** (arriba a la derecha)
3. API Keys → Copiar:
   - `CLERK_SECRET_KEY` (empieza con `sk_live_...`)
   - `CLERK_PUBLISHABLE_KEY` (empieza con `pk_live_...`)

---

## 🔄 WORKFLOW DE DESARROLLO

### Desarrollo local:
```bash
# Terminal 1: Backend
cd backend
npm run dev

# Terminal 2: Frontend
cd frontend
npm run dev
```

### Deploy a producción:
1. Hacer commit de cambios
2. Push a GitHub
3. Netlify y Render automáticamente detectan y redeploy

---

## 🆘 TROUBLESHOOTING

### Error: "Invalid API Key" en Clerk
- ✅ Verifica que uses `sk_live_...` en producción
- ✅ Verifica que la key esté en las variables de entorno de Render/Railway

### Error: CORS
- ✅ Verifica que `FRONTEND_URL` en backend apunte a Netlify
- ✅ Redeploy del backend después de cambiar CORS

### Error: No se ven datos
- ✅ Verifica logs del backend
- ✅ Verifica que Supabase keys sean correctas
- ✅ Revisa Network tab en DevTools del navegador

### Error: 500 en `/api/movements`
- ✅ Normal si la BD está vacía
- ✅ El sistema retorna array vacío automáticamente

---

## 📞 CONTACTO

Si tienes problemas:
1. Revisa los logs del backend en Render/Railway
2. Revisa la consola del navegador (F12)
3. Verifica que todas las variables de entorno estén configuradas

---

**¡LISTO PARA PRODUCCIÓN! 🚀**

