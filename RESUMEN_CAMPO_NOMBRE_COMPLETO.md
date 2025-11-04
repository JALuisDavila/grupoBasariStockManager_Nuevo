# ✅ PROBLEMA RESUELTO: Campo `nombre_completo`

## 🔍 EL PROBLEMA QUE DETECTASTE:

```
solicitudes_acceso ❌ NO tenía nombre_completo
                  ↓
Admin aprueba solicitud
                  ↓
usuarios_aceptados ✅ REQUIERE nombre_completo
                  ↓
❌ ERROR: ¿De dónde sacamos el nombre?
```

---

## ✅ LA SOLUCIÓN:

He agregado el campo **`nombre_completo`** a:
1. ✅ Tabla `solicitudes_acceso` (SQL nuevo)
2. ✅ Formulario de registro (ahora pide el nombre)
3. ✅ Backend (guarda el nombre completo)
4. ✅ Script de migración (asigna nombres a usuarios antiguos)

---

## 📝 LO QUE TIENES QUE HACER:

### **PASO 1: Agregar columna a Supabase**

#### **En Supabase MÉXICO:**
```sql
ALTER TABLE public.solicitudes_acceso 
ADD COLUMN IF NOT EXISTS nombre_completo TEXT;
```

#### **En Supabase COLOMBIA:**
```sql
ALTER TABLE public.solicitudes_acceso 
ADD COLUMN IF NOT EXISTS nombre_completo TEXT;
```

---

### **PASO 2: Crear tabla de passwords**

#### **En Supabase MÉXICO:**
```sql
CREATE TABLE IF NOT EXISTS public.solicitudes_passwords (
  id SERIAL PRIMARY KEY,
  solicitud_id UUID NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT solicitudes_passwords_solicitud_id_fkey 
    FOREIGN KEY (solicitud_id) 
    REFERENCES solicitudes_acceso(id) 
    ON DELETE CASCADE,
  
  CONSTRAINT solicitudes_passwords_solicitud_id_unique 
    UNIQUE (solicitud_id)
);
```

#### **En Supabase COLOMBIA:**
- Repetir el mismo SQL

---

### **PASO 3: Migrar usuarios**

Ejecutar **SOLO EN MÉXICO**: `backend/migration_usuarios_antiguos.sql`

Este script ahora:
- ✅ Toma `nombre + apellido` de `usuarios_confirmados`
- ✅ Crea solicitudes con `nombre_completo`
- ✅ Migra a `usuarios_aceptados`

---

### **PASO 4: Reiniciar backend**

```bash
cd backend
npm run dev
```

---

### **PASO 5: Probar**

Ir a `/register` y verás **4 campos**:

```
┌──────────────────────────────────────┐
│  Nombre Completo                      │
│  [Juan Pérez García              ]   │
│                                       │
│  Email                                │
│  [juan@basariworld.com           ]   │
│                                       │
│  Contraseña                           │
│  [••••••••                       ]   │
│                                       │
│  Confirmar Contraseña                 │
│  [••••••••                       ]   │
│                                       │
│        [Solicitar Acceso]             │
└──────────────────────────────────────┘
```

---

## 📊 CÓMO FUNCIONA AHORA:

### **Para usuarios NUEVOS:**

```
1. Usuario se registra con:
   - Nombre: "Juan Pérez García"
   - Email: "juan@basariworld.com"
   - Password: "********"
   
2. Se crea solicitud con:
   - nombre_completo: "Juan Pérez García" ✅
   - email: "juan@basariworld.com"
   - status: "pending"
   
3. Admin ve en el panel:
   📧 juan@basariworld.com
   👤 Juan Pérez García ← ¡Ahora puede ver el nombre!
   
4. Admin aprueba → Se crea usuario con ese nombre
```

### **Para usuarios MIGRADOS (tus 8 antiguos):**

```
1. Script toma de usuarios_confirmados:
   - nombre: "Daniel"
   - apellido: "Ruiz"
   
2. Crea solicitud con:
   - nombre_completo: "Daniel Ruiz" ✅
   
3. Crea usuario en usuarios_aceptados:
   - nombre_completo: "Daniel Ruiz" ✅
   - email: "druiz@basariworld.com"
   - rol: "admin_global"
```

---

## 📁 ARCHIVOS IMPORTANTES:

1. **`backend/agregar_nombre_completo_a_solicitudes.sql`** ← **NUEVO** (ejecutar primero)
2. **`backend/crear_tabla_solicitudes_passwords.sql`** ← Tabla de passwords
3. **`backend/migration_usuarios_antiguos.sql`** ← **ACTUALIZADO** (ahora incluye nombre)
4. **`backend/PASOS_ACTUALIZADOS.md`** ← Guía completa

---

## ✅ ORDEN DE EJECUCIÓN:

```
1. Agregar columna nombre_completo (MÉXICO + COLOMBIA)
2. Crear tabla solicitudes_passwords (MÉXICO + COLOMBIA)
3. Ejecutar script de migración (SOLO MÉXICO)
4. Reiniciar backend
5. Probar registro nuevo
```

---

## 🎯 RESULTADO FINAL:

Después de estos pasos:
- ✅ Usuarios nuevos ingresan su nombre al registrarse
- ✅ Admin ve el nombre completo en las solicitudes
- ✅ Usuarios migrados ya tienen sus nombres (nombre + apellido)
- ✅ Todo funciona correctamente con el flujo de aprobación

---

**¡Excelente observación!** Ahora el sistema está completo. 🚀

