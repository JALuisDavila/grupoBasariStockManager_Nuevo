# ✅ PASOS ACTUALIZADOS - SISTEMA CON NOMBRE COMPLETO

## 🎯 CAMBIO IMPORTANTE

Se agregó el campo **`nombre_completo`** a la tabla `solicitudes_acceso` para que cuando el admin apruebe una solicitud, ya tenga el nombre del usuario.

---

## 📝 PASOS A SEGUIR (ACTUALIZADOS)

### **1️⃣ Agregar columna `nombre_completo` a `solicitudes_acceso`**

#### **En Supabase México:**
```sql
-- Agregar columna nombre_completo
ALTER TABLE public.solicitudes_acceso 
ADD COLUMN IF NOT EXISTS nombre_completo TEXT;

-- Crear índice
CREATE INDEX IF NOT EXISTS idx_solicitudes_acceso_nombre_completo 
  ON public.solicitudes_acceso(nombre_completo);

-- Actualizar registros existentes (opcional)
UPDATE public.solicitudes_acceso 
SET nombre_completo = email 
WHERE nombre_completo IS NULL;
```

#### **En Supabase Colombia:**
- Repetir el mismo SQL

---

### **2️⃣ Crear tabla `solicitudes_passwords`**

#### **En Supabase México:**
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

CREATE INDEX IF NOT EXISTS idx_solicitudes_passwords_solicitud_id 
  ON public.solicitudes_passwords(solicitud_id);
```

#### **En Supabase Colombia:**
- Repetir el mismo SQL

---

### **3️⃣ Migrar usuarios antiguos (SOLO MÉXICO)**

Ejecutar el script: `backend/migration_usuarios_antiguos.sql`

Este script ahora:
- ✅ Crea solicitudes con `nombre_completo` desde `nombre + apellido`
- ✅ Migra usuarios a `usuarios_aceptados`
- ✅ Mantiene contraseñas originales

---

### **4️⃣ Verificar migración**

```sql
SELECT 
    email,
    nombre_completo,
    rol,
    pais,
    is_active
FROM usuarios_aceptados
WHERE created_by = '8a300432-c7b9-48ef-843d-3b0dc061ebdb'
ORDER BY rol, email;
```

**Debe retornar 8 usuarios** con sus nombres completos.

---

### **5️⃣ Reiniciar backend**

```bash
cd backend
npm run dev
```

---

### **6️⃣ Probar el nuevo registro**

1. Ir a: `http://localhost:5173/register`
2. Verás **4 campos**:
   - ✅ Nombre Completo
   - ✅ Email
   - ✅ Contraseña
   - ✅ Confirmar Contraseña
3. Completar el formulario y registrarse
4. Verificar en admin panel que aparezca con el nombre completo

---

## 📊 FLUJO COMPLETO ACTUALIZADO

```
┌─────────────────────────────────────────────────────────┐
│              NUEVO FLUJO CON NOMBRE COMPLETO             │
└─────────────────────────────────────────────────────────┘

1. Usuario completa formulario:
   - Nombre Completo: "Juan Pérez García"
   - Email: "juan@basariworld.com"
   - Password: "********"
   ↓
2. Frontend determina provider: "microsoft"
   ↓
3. Backend hashea password con bcrypt
   ↓
4. Backend crea solicitud en solicitudes_acceso:
   - nombre_completo: "Juan Pérez García" ✅
   - email: "juan@basariworld.com"
   - provider: "microsoft"
   - status: "pending"
   ↓
5. Backend guarda password en solicitudes_passwords
   ↓
6. Admin ve solicitud en panel con:
   - ✅ Nombre: "Juan Pérez García"
   - ✅ Email: "juan@basariworld.com"
   ↓
7. Admin aprueba y asigna rol
   ↓
8. Backend crea usuario en usuarios_aceptados:
   - nombre_completo: "Juan Pérez García" ✅
   - email: "juan@basariworld.com"
   - rol: (elegido por admin)
   - password_hash: (recuperado de solicitudes_passwords)
   ↓
9. Usuario puede hacer login

```

---

## ✅ ARCHIVOS ACTUALIZADOS

1. ✅ `backend/agregar_nombre_completo_a_solicitudes.sql` ← **NUEVO**
2. ✅ `backend/migration_usuarios_antiguos.sql` ← **ACTUALIZADO**
3. ✅ `frontend/src/pages/Register.tsx` ← **ACTUALIZADO** (ahora pide nombre)
4. ✅ `frontend/src/api/auth.api.ts` ← **ACTUALIZADO**
5. ✅ `backend/src/services/auth.service.ts` ← **ACTUALIZADO**
6. ✅ `backend/src/controllers/auth.controller.ts` ← **ACTUALIZADO**
7. ✅ `backend/src/types/index.ts` ← **ACTUALIZADO**

---

## ✅ CHECKLIST FINAL

- [ ] Agregar columna `nombre_completo` en México
- [ ] Agregar columna `nombre_completo` en Colombia
- [ ] Crear tabla `solicitudes_passwords` en México
- [ ] Crear tabla `solicitudes_passwords` en Colombia
- [ ] Ejecutar script de migración en México
- [ ] Verificar 8 usuarios migrados con nombres
- [ ] Reiniciar backend
- [ ] Probar nuevo registro con nombre completo
- [ ] Verificar que admin vea el nombre en solicitudes

---

## 🎉 BENEFICIOS

1. ✅ El admin puede ver quién solicita acceso (nombre real, no solo email)
2. ✅ El usuario no necesita ingresar su nombre después
3. ✅ El sistema crea el usuario con el nombre correcto desde el inicio
4. ✅ Los usuarios migrados ya tienen sus nombres (desde tabla antigua)

---

**¡Listo!** Ahora el sistema está completo con el campo `nombre_completo`. 🚀

