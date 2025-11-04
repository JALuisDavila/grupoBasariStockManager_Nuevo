# 🔐 CONFIGURACIÓN DE VARIABLES DE ENTORNO

## 📁 Archivos que debes crear

### 🔧 BACKEND

#### 1. Crear `backend/.env` (DESARROLLO)

```bash
# ========================================
# DESARROLLO - BACKEND
# ========================================
NODE_ENV=development
PORT=5000

# CLERK (Development Keys - obtener de https://dashboard.clerk.com)
# Usa las keys que empiezan con "sk_test_..."
CLERK_SECRET_KEY=sk_test_AQUI_TU_KEY_DE_CLERK

# SUPABASE MÉXICO (Development)
SUPABASE_URL=https://nyrtlqmdanupkgrlriwc.supabase.co
SUPABASE_SERVICE_ROLE_KEY=AQUI_TU_SERVICE_ROLE_KEY_MEXICO

# SUPABASE COLOMBIA (Development)
SUPABASE_COLOMBIA_URL=https://rqxgxkjngsdhxgfxpshd.supabase.co
SUPABASE_COLOMBIA_SERVICE_ROLE_KEY=AQUI_TU_SERVICE_ROLE_KEY_COLOMBIA

# JWT Secret (genera uno aleatorio)
# Puedes usar: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
JWT_SECRET=tu_jwt_secret_super_seguro_minimo_32_caracteres

# FRONTEND URL (para CORS)
FRONTEND_URL=http://localhost:5173
```

---

### 🎨 FRONTEND

#### 2. Crear `frontend/.env` (DESARROLLO)

```bash
# ========================================
# DESARROLLO - FRONTEND
# ========================================

# CLERK (Development Keys - obtener de https://dashboard.clerk.com)
# Usa la key que empieza con "pk_test_..."
VITE_CLERK_PUBLISHABLE_KEY=pk_test_AQUI_TU_KEY_PUBLISHABLE_DE_CLERK

# BACKEND API URL
VITE_API_URL=http://localhost:5000/api
```

---

## 🚀 PARA PRODUCCIÓN (NETLIFY + RENDER/RAILWAY)

### Backend en Render/Railway

**NO crear archivo .env en producción**, sino configurar en la plataforma:

```bash
NODE_ENV=production
PORT=5000

# CLERK - Cambiar a Production Keys (sk_live_...)
CLERK_SECRET_KEY=sk_live_AQUI_TU_KEY_LIVE_DE_CLERK

# SUPABASE (mismo URL o proyectos separados)
SUPABASE_URL=https://nyrtlqmdanupkgrlriwc.supabase.co
SUPABASE_SERVICE_ROLE_KEY=TU_KEY_PRODUCCION

SUPABASE_COLOMBIA_URL=https://rqxgxkjngsdhxgfxpshd.supabase.co
SUPABASE_COLOMBIA_SERVICE_ROLE_KEY=TU_KEY_PRODUCCION

# JWT (DEBE SER DIFERENTE al de desarrollo)
JWT_SECRET=jwt_secret_DIFERENTE_mas_seguro_64_caracteres

# FRONTEND URL (Tu dominio de Netlify)
FRONTEND_URL=https://tu-app.netlify.app
```

---

### Frontend en Netlify

**Configurar en Netlify UI (Site Settings → Environment Variables):**

```bash
VITE_CLERK_PUBLISHABLE_KEY=pk_live_AQUI_TU_KEY_LIVE_PUBLISHABLE
VITE_API_URL=https://tu-backend.onrender.com/api
```

---

## 📝 CÓMO OBTENER LAS KEYS

### 🔑 CLERK KEYS

#### Para Desarrollo:
1. Ve a [Clerk Dashboard](https://dashboard.clerk.com)
2. Selecciona tu aplicación
3. **API Keys** (lado izquierdo)
4. Copia:
   - **Secret Key** → `CLERK_SECRET_KEY` (empieza con `sk_test_...`)
   - **Publishable Key** → `VITE_CLERK_PUBLISHABLE_KEY` (empieza con `pk_test_...`)

#### Para Producción:
1. En Clerk Dashboard
2. **Switch to Production** (toggle arriba a la derecha)
3. **API Keys**
4. Copia las keys **LIVE**:
   - Secret Key: `sk_live_...`
   - Publishable Key: `pk_live_...`

---

### 🗄️ SUPABASE KEYS

#### Service Role Key (Backend):
1. Ve a tu proyecto en [Supabase Dashboard](https://supabase.com/dashboard)
2. **Project Settings** → **API**
3. En la sección **Project API keys**
4. Copia **`service_role`** (secret) → `SUPABASE_SERVICE_ROLE_KEY`
5. Copia **Project URL** → `SUPABASE_URL`

⚠️ **IMPORTANTE:** Repite el proceso para ambos proyectos (México y Colombia)

---

### 🔐 JWT SECRET

Genera uno aleatorio seguro con Node.js:

```bash
# En terminal (requiere Node.js instalado)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

O usa un generador online: https://randomkeygen.com/

---

## ✅ VERIFICAR CONFIGURACIÓN

### Backend:
```bash
cd backend
npm run dev
```

Deberías ver:
```
✅ Servidor corriendo en http://localhost:5000
✅ Supabase conectado (México)
✅ Supabase conectado (Colombia)
```

### Frontend:
```bash
cd frontend
npm run dev
```

Deberías poder:
- ✅ Hacer login con Clerk
- ✅ Ver datos de ambas BDs
- ✅ Cambiar entre México y Colombia

---

## 🆘 ERRORES COMUNES

### Error: "Invalid API Key"
- ❌ Estás usando keys de desarrollo en producción
- ✅ Usa `sk_live_...` y `pk_live_...` en producción

### Error: "CORS Error"
- ❌ `FRONTEND_URL` no coincide con el dominio real
- ✅ Verifica que apunte a `https://tu-app.netlify.app`

### Error: "Cannot connect to Supabase"
- ❌ Service Role Key incorrecta
- ✅ Copia la key completa desde Supabase Dashboard

---

## 📂 ESTRUCTURA FINAL

```
proyecto/
├── backend/
│   ├── .env                    ← Crear (desarrollo)
│   ├── .env.example            ← (ignorar por Git)
│   └── ...
├── frontend/
│   ├── .env                    ← Crear (desarrollo)
│   ├── .env.example            ← (ignorar por Git)
│   └── ...
├── netlify.toml                ← Ya creado ✅
├── DEPLOY_INSTRUCTIONS.md      ← Ya creado ✅
└── CONFIGURACION_ENV.md        ← Este archivo ✅
```

---

**¡TODO LISTO! 🚀**

Sigue las instrucciones de `DEPLOY_INSTRUCTIONS.md` para deployment.

