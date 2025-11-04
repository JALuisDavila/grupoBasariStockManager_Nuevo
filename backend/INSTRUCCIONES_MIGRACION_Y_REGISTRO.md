# 📋 INSTRUCCIONES: MIGRACIÓN DE USUARIOS Y NUEVO SISTEMA DE REGISTRO

## 🎯 RESUMEN

Se eliminó el sistema OAuth2 de Clerk y se implementó un sistema de registro directo con **email + password**.

---

## 🔧 CAMBIOS REALIZADOS

### 1️⃣ **Frontend**
- ✅ `Register.tsx`: Ahora tiene formulario de email/password (sin botones de Google/Microsoft)
- ✅ `auth.api.ts`: Función `registerUser` acepta `password`
- ✅ El `provider` se determina automáticamente del dominio del email:
  - `@gmail.com` → `'google'`
  - `@hotmail.com`, `@outlook.com`, `@live.com`, `@basariworld.com` → `'microsoft'`

### 2️⃣ **Backend**
- ✅ `auth.service.ts`: Hashea contraseñas con bcrypt (10 salt rounds)
- ✅ `auth.controller.ts`: Valida contraseña (mínimo 8 caracteres)
- ✅ Nueva tabla: `solicitudes_passwords` para guardar contraseñas temporales
- ✅ Sincronización automática entre México y Colombia

---

## 🚀 PASOS PARA IMPLEMENTAR

### **PASO 1: Instalar dependencias de bcrypt**

```bash
cd backend
npm install bcrypt
npm install --save-dev @types/bcrypt
```

### **PASO 2: Crear tabla `solicitudes_passwords` en Supabase**

Ejecutar el script SQL en **AMBAS** bases de datos:
- Supabase México (centralizado)
- Supabase Colombia (réplica)

```bash
# Abrir Supabase → SQL Editor → Copiar y ejecutar:
backend/crear_tabla_solicitudes_passwords.sql
```

### **PASO 3: Migrar usuarios antiguos**

Ejecutar el script SQL de migración **SOLO EN MÉXICO** (centralizado):

```bash
# Abrir Supabase México → SQL Editor → Copiar y ejecutar:
backend/migration_usuarios_antiguos.sql
```

Este script hará:
1. Crear solicitudes aprobadas para los 8 usuarios antiguos
2. Migrar usuarios a `usuarios_aceptados` con roles actualizados:
   - `admin` → `admin_regional` (excepto Daniel Ruiz → `admin_global`)
   - `editor` → `configurador_catalogo`
   - `logistica` → `gestor_inventario`
3. Mantener las contraseñas hasheadas originales (son compatibles)

### **PASO 4: Verificar migración**

Después de ejecutar el script, verificar en Supabase (México):

```sql
-- Ver usuarios migrados
SELECT 
    email,
    nombre_completo,
    rol,
    pais,
    provider,
    is_active
FROM usuarios_aceptados
WHERE created_by = '8a300432-c7b9-48ef-843d-3b0dc061ebdb'
ORDER BY rol, email;
```

Deberías ver 8 usuarios, todos con:
- ✅ `pais = 'mexico'`
- ✅ `is_active = true`
- ✅ Roles correctamente mapeados

### **PASO 5: Reiniciar backend**

```bash
cd backend
npm run dev
```

### **PASO 6: Probar registro nuevo**

1. Ir a `/register`
2. Ingresar email y contraseña
3. Verificar que la solicitud se cree correctamente
4. Verificar que el admin pueda aprobarla en `/admin-panel`

---

## 📊 MAPEO DE ROLES

| Rol Antiguo | Rol Nuevo                |
|-------------|--------------------------|
| `admin`     | `admin_regional`         |
| `editor`    | `configurador_catalogo`  |
| `logistica` | `gestor_inventario`      |

**Excepciones:**
- `druiz@basariworld.com` → `admin_global`

---

## 🔐 SISTEMA DE PASSWORDS

### **Registro**
1. Usuario completa formulario con email/password
2. Backend hashea contraseña con bcrypt (10 salt rounds)
3. Se crea solicitud en `solicitudes_acceso`
4. Se guarda password hasheado en `solicitudes_passwords`
5. Sincroniza automáticamente con Colombia

### **Aprobación**
1. Admin aprueba solicitud
2. Backend recupera password desde `solicitudes_passwords`
3. Crea usuario en `usuarios_aceptados` con ese password
4. Borra el registro temporal de `solicitudes_passwords`

### **Login**
1. Usuario ingresa email/password
2. Backend compara con `bcrypt.compare()`
3. Si coincide, retorna el usuario y guarda en `localStorage`

---

## 🌍 MULTI-DATABASE

El sistema sigue funcionando con:
- **México** (centralizado): Autenticación + Inventario México
- **Colombia** (réplica): Inventario Colombia

**Solicitudes de acceso:**
- Se replican automáticamente en ambas BDs
- Se aprueban centralizadamente en México
- El usuario puede trabajar en ambos países según su rol

---

## ✅ CHECKLIST FINAL

Antes de considerar completa la migración:

- [ ] Instalar bcrypt en backend
- [ ] Crear tabla `solicitudes_passwords` en México
- [ ] Crear tabla `solicitudes_passwords` en Colombia
- [ ] Ejecutar script de migración en México
- [ ] Verificar 8 usuarios migrados correctamente
- [ ] Probar registro nuevo (crear solicitud)
- [ ] Probar aprobación de solicitud
- [ ] Probar login con usuario migrado
- [ ] Probar login con usuario nuevo aprobado

---

## ⚠️ IMPORTANTE

1. **NO ejecutar el script de migración más de una vez** (es idempotente, pero mejor evitar duplicados)
2. **Guardar backup de `usuarios_confirmados`** antes de migrar
3. **Las contraseñas antiguas siguen funcionando** (no necesitan cambiarlas)
4. **Los usuarios no notarán el cambio** (mismo email/password de siempre)

---

## 🆘 TROUBLESHOOTING

### Error: "Cannot find module 'bcrypt'"
```bash
npm install bcrypt @types/bcrypt
```

### Error: "relation solicitudes_passwords does not exist"
Ejecutar `crear_tabla_solicitudes_passwords.sql` en Supabase

### Usuarios antiguos no pueden hacer login
Verificar que la migración se ejecutó correctamente con:
```sql
SELECT COUNT(*) FROM usuarios_aceptados WHERE created_by = '8a300432-c7b9-48ef-843d-3b0dc061ebdb';
```
Debe retornar `8`

---

**Fecha:** 2025-11-04  
**Autor:** Sistema de migración automático  
**Versión:** 1.0

