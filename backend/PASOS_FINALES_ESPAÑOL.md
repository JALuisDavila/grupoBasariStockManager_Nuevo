# ✅ PASOS FINALES PARA ACTIVAR EL NUEVO SISTEMA

## 🎯 CAMBIOS REALIZADOS

He completado los siguientes cambios:

1. ✅ **Script de migración SQL** para tus 8 usuarios antiguos
2. ✅ **Nuevo sistema de registro** sin OAuth2 (solo email + password)
3. ✅ **Frontend actualizado** con formulario de registro
4. ✅ **Backend actualizado** con bcrypt para hashear contraseñas
5. ✅ **Multi-database compatible** (México y Colombia)

---

## 📝 LO QUE TIENES QUE HACER

### **1. Crear tabla en Supabase (AMBAS BDs)**

#### **En Supabase México:**
1. Ir a: `https://supabase.com` → Tu proyecto México
2. Abrir: **SQL Editor**
3. Copiar y ejecutar este SQL:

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
1. Repetir lo mismo (mismo SQL) en el proyecto de Colombia

---

### **2. Migrar usuarios antiguos (SOLO MÉXICO)**

#### **En Supabase México:**
1. Abrir: **SQL Editor**
2. Copiar y ejecutar el contenido del archivo:  
   `backend/migration_usuarios_antiguos.sql`

Este script:
- ✅ Crea solicitudes aprobadas para tus 8 usuarios
- ✅ Los migra a `usuarios_aceptados` con roles actualizados
- ✅ Mantiene sus contraseñas originales (funcionarán igual)

**Mapeo de roles:**
- `admin` → `admin_regional` (excepto Daniel Ruiz → `admin_global`)
- `editor` → `configurador_catalogo`
- `logistica` → `gestor_inventario`

---

### **3. Verificar migración**

Ejecutar en Supabase México:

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

**Debe retornar 8 usuarios**, todos activos y de México.

---

### **4. Reiniciar el backend**

```bash
cd backend
npm run dev
```

---

### **5. Probar el nuevo registro**

1. Ir a: `http://localhost:5173/register`
2. Verás un **formulario de email y contraseña** (ya NO hay botones de Google/Microsoft)
3. Registrar un usuario de prueba
4. Verificar que aparezca en el panel de admin

---

## 🔑 CÓMO FUNCIONA AHORA

### **Para usuarios nuevos:**
1. Usuario completa formulario con email/password
2. El sistema determina automáticamente el `provider`:
   - `@gmail.com` → `google`
   - `@hotmail.com`, `@outlook.com`, `@basariworld.com` → `microsoft`
3. La contraseña se hashea con bcrypt
4. Se crea la solicitud (pendiente de aprobación)
5. Admin aprueba desde el panel
6. Usuario puede hacer login con su email/password

### **Para usuarios migrados (tus 8 antiguos):**
- ✅ Ya están aprobados y activos
- ✅ Pueden hacer login con su email/password actual
- ✅ NO necesitan cambiar nada
- ✅ Todo funciona igual que antes

---

## 📁 ARCHIVOS CREADOS

- `backend/migration_usuarios_antiguos.sql` → Script de migración
- `backend/crear_tabla_solicitudes_passwords.sql` → Tabla de passwords
- `backend/INSTRUCCIONES_MIGRACION_Y_REGISTRO.md` → Documentación completa (inglés)
- `backend/PASOS_FINALES_ESPAÑOL.md` → Este archivo

---

## ⚠️ IMPORTANTE

1. **NO ejecutar el script de migración más de una vez**
2. **Crear la tabla `solicitudes_passwords` ANTES de migrar**
3. **Los usuarios antiguos siguen con sus contraseñas actuales**
4. **El sistema sigue siendo multi-database (México + Colombia)**

---

## 🆘 SI ALGO FALLA

### Error: "Cannot find module 'bcryptjs'"
Ya está instalado, no deberías tener este error.

### Error: "relation solicitudes_passwords does not exist"
Falta crear la tabla (paso 1 arriba).

### Usuarios antiguos no pueden hacer login
Verificar que se ejecutó el script de migración:
```sql
SELECT COUNT(*) FROM usuarios_aceptados 
WHERE created_by = '8a300432-c7b9-48ef-843d-3b0dc061ebdb';
-- Debe retornar: 8
```

---

## ✅ CHECKLIST

Marca cuando completes cada paso:

- [ ] Crear tabla `solicitudes_passwords` en México
- [ ] Crear tabla `solicitudes_passwords` en Colombia
- [ ] Ejecutar script de migración en México
- [ ] Verificar que aparezcan 8 usuarios migrados
- [ ] Reiniciar backend
- [ ] Probar nuevo registro (crear solicitud)
- [ ] Probar login con usuario antiguo
- [ ] Probar aprobación de solicitud desde admin panel

---

**¡Listo!** Una vez completes estos pasos, el sistema estará 100% funcional con el nuevo método de registro. 🚀

