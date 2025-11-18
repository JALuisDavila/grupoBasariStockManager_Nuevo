# 🧪 Guía de Pruebas - Nueva Autenticación Supabase

## ✅ Checklist Pre-Prueba

- [ ] Script SQL ejecutado en **México** (`nueva-estructura-tablas.sql`)
- [ ] Script SQL ejecutado en **Colombia** (`nueva-estructura-tablas-colombia.sql`)
- [ ] Variables de entorno configuradas en `backend/.env`
- [ ] Supabase Auth habilitado en México
- [ ] Backend compilado sin errores
- [ ] Frontend compilado sin errores

## 📋 Flujo de Prueba Completo

### 1. **Registro de Usuario** (Frontend)

1. Ir a `/register`
2. Llenar formulario:
   - Nombre: "Juan"
   - Apellido: "Pérez"
   - Email: `juan.perez@gmail.com` (o `@outlook.com`, `@hotmail.com`, `@basariworld.com`)
   - Mensaje: (opcional)
3. Hacer clic en "Solicitar Acceso"
4. **Verificar:**
   - ✅ Mensaje de éxito
   - ✅ Redirección a `/waiting-approval`
   - ✅ NO debe crear usuario en Supabase Auth todavía
   - ✅ Debe guardar solicitud en BD con `auth_supabase_id = NULL`

### 2. **Verificar Solicitud en BD** (Backend/Directo)

```sql
-- En Supabase México
SELECT * FROM solicitudes_acceso WHERE email = 'juan.perez@gmail.com';
-- Debe mostrar: estado = 'pendiente', auth_supabase_id = NULL
```

### 3. **Aprobar Usuario** (Admin Panel)

1. Login como admin
2. Ir a Admin Panel
3. Buscar solicitud de "Juan Pérez"
4. Aprobar y asignar:
   - Rol: `gestor_inventario`
   - País: `mexico`
   - Password: `Test1234!`
5. **Verificar:**
   - ✅ Debe crear usuario en Supabase Auth
   - ✅ Debe crear perfil en `perfiles` con `id = auth_supabase_id`
   - ✅ Debe actualizar `solicitudes_acceso` con `auth_supabase_id` y `estado = 'aprobado'`
   - ✅ Debe sincronizar en Colombia

### 4. **Login** (Frontend)

1. Ir a `/login`
2. Ingresar:
   - Email: `juan.perez@gmail.com`
   - Password: `Test1234!`
3. **Verificar:**
   - ✅ Login exitoso
   - ✅ Redirección a dashboard
   - ✅ Usuario autenticado con datos del perfil

### 5. **Crear Movimiento** (Frontend)

1. Crear un movimiento de inventario
2. **Verificar:**
   - ✅ `creado_por` debe ser el `id` del perfil (auth_supabase_id)
   - ✅ Al consultar, debe mostrar nombre y email del usuario

### 6. **Crear Precio** (Frontend)

1. Crear un precio en historial
2. **Verificar:**
   - ✅ `id_usuario` debe ser el `id` del perfil (auth_supabase_id)
   - ✅ Al consultar, debe mostrar nombre y email del usuario

## 🔍 Verificaciones en BD

### Verificar Usuario en Supabase Auth (México)
```sql
-- En Supabase México → Authentication → Users
-- Debe aparecer el usuario con email aprobado
```

### Verificar Perfil
```sql
-- En Supabase México
SELECT * FROM perfiles WHERE email = 'juan.perez@gmail.com';
-- id debe ser el mismo que auth.users.id
```

### Verificar Sincronización en Colombia
```sql
-- En Supabase Colombia
SELECT * FROM solicitudes_acceso WHERE email = 'juan.perez@gmail.com';
SELECT * FROM perfiles WHERE email = 'juan.perez@gmail.com';
-- Debe tener los mismos datos que México
```

## ⚠️ Errores Comunes

### Error: "Faltan credenciales de Supabase Auth"
- **Solución:** Verificar que `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` estén en `.env`

### Error: "Dominio de email no permitido"
- **Solución:** Solo usar: `@gmail.com`, `@outlook.com`, `@hotmail.com`, `@basariworld.com`

### Error: "Usuario no encontrado" al hacer login
- **Solución:** Verificar que el admin haya aprobado la solicitud y creado el perfil

### Error: "Foreign key violation" en perfiles
- **Solución:** Verificar que el `id` en `perfiles` sea el mismo que `auth.users.id`

## 📝 Notas

- Los usuarios se crean en Supabase Auth **SOLO cuando el admin aprueba**
- El `id` del perfil ES el `auth_supabase_id` (referencia directa a `auth.users.id`)
- Los movimientos y precios usan ese mismo `id` para rastrear usuarios
- Todo se sincroniza automáticamente entre México y Colombia

