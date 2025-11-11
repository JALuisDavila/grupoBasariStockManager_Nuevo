# 📋 Instrucciones para Crear Tablas de Configuración

## 🎯 Objetivo

Crear las tablas de configuración en ambas bases de datos de Supabase (México y Colombia).

## 📂 Archivos SQL Incluidos

1. **`crear_tabla_config_global_y_usuario_MEXICO.sql`**
   - Crea tabla `config_global` (configuraciones del sistema México)
   - Crea tabla `config_usuario` (preferencias personales por usuario)
   - Inserta valores por defecto
   - Crea triggers y funciones
   - Incluye documentación en comentarios

2. **`crear_tabla_config_global_COLOMBIA.sql`**
   - Crea tabla `config_global` (configuraciones del sistema Colombia)
   - Inserta valores por defecto
   - Crea triggers y funciones
   - Incluye documentación en comentarios

---

## 🚀 PASO A PASO

### **PASO 1: Ejecutar Script en BD de MÉXICO**

1. Ve a **Supabase Dashboard** → Proyecto México
2. Abre el **SQL Editor**
3. Copia TODO el contenido de `crear_tabla_config_global_y_usuario_MEXICO.sql`
4. Pega en el editor y haz clic en **"Run"**
5. Verifica que aparezca:
   ```
   tabla             | registros
   ------------------+----------
   config_global     |         1
   config_usuario    |         0
   ```

### **PASO 2: Ejecutar Script en BD de COLOMBIA**

1. Ve a **Supabase Dashboard** → Proyecto Colombia
2. Abre el **SQL Editor**
3. Copia TODO el contenido de `crear_tabla_config_global_COLOMBIA.sql`
4. Pega en el editor y haz clic en **"Run"**
5. Verifica que aparezca:
   ```
   tabla             | registros | limite_movimientos_pendientes | ...
   ------------------+----------+-------------------------------+-----
   config_global     |         1 |                            10 | ...
   ```

### **PASO 3: Verificación Manual** (Opcional pero recomendado)

#### En BD MÉXICO:
```sql
-- Ver configuración global
SELECT * FROM config_global;

-- Ver estructura de config_usuario (debe estar vacía)
SELECT * FROM config_usuario;

-- Ver que el FK funcione
SELECT 
  c.constraint_name, 
  c.table_name, 
  kcu.column_name,
  c.constraint_type
FROM information_schema.table_constraints c
JOIN information_schema.key_column_usage kcu 
  ON c.constraint_name = kcu.constraint_name
WHERE c.table_name = 'config_usuario';
```

#### En BD COLOMBIA:
```sql
-- Ver configuración global
SELECT * FROM config_global;

-- Verificar que NO existe config_usuario (debe dar error)
SELECT * FROM config_usuario; -- Debe fallar ✅
```

---

## 📊 Estructura de las Tablas

### **config_global** (México y Colombia)

| Campo | Tipo | Default | Descripción |
|-------|------|---------|-------------|
| `id_config` | SERIAL | AUTO | ID único |
| `limite_movimientos_pendientes` | INTEGER | 10 | Alerta cuando hay X movimientos pendientes |
| `activar_notificaciones_globales` | BOOLEAN | true | Sistema de notificaciones ON/OFF |
| `tiempo_revision_recordatorios` | INTEGER | 30 | Minutos entre cada revisión |
| `hora_resumen_diario` | TEXT | '22:00' | Hora del resumen diario (HH:MM) |
| `notificar_stock_bajo_globalmente` | BOOLEAN | true | Alertas de stock bajo |
| `enviar_correos_automaticos` | BOOLEAN | false | Enviar notificaciones por email |
| `created_at` | TIMESTAMP | NOW() | Fecha de creación |
| `updated_at` | TIMESTAMP | NOW() | Última modificación |

**Valores por defecto insertados:**
- Límite: 10 movimientos
- Notificaciones: Activadas
- Revisión: Cada 30 minutos
- Resumen: 22:00 (10 PM)
- Stock bajo: Activado
- Correos: Desactivados

---

### **config_usuario** (Solo en México)

| Campo | Tipo | Default | Descripción |
|-------|------|---------|-------------|
| `id_config_usuario` | SERIAL | AUTO | ID único |
| `id_usuario` | UUID | - | FK a `usuarios_aceptados.id` |
| `modo_oscuro` | BOOLEAN | false | Tema oscuro (persistente por login) |
| `pagina_inicio_preferida` | TEXT | 'dashboard' | Página inicial al hacer login |
| `activar_notificaciones` | BOOLEAN | true | Recibir notificaciones |
| `desactivar_alertas_stock_bajo` | BOOLEAN | false | No recibir alertas de stock |
| `desactivar_recordatorios_pendientes` | BOOLEAN | false | No recibir recordatorios |
| `desactivar_resumen_diario` | BOOLEAN | false | No recibir resumen diario |
| `created_at` | TIMESTAMP | NOW() | Fecha de creación |
| `updated_at` | TIMESTAMP | NOW() | Última modificación |

**Constraints:**
- `id_usuario` es UNIQUE (un usuario solo puede tener una configuración)
- Foreign Key a `usuarios_aceptados(id)` con CASCADE DELETE
- Índice en `id_usuario` para búsquedas rápidas

---

## ⚙️ Funcionalidades Automáticas

### **1. Actualización de `updated_at`**
Ambas tablas tienen un trigger que actualiza automáticamente `updated_at` cada vez que se modifica un registro.

### **2. Valores por Defecto**
Cuando se crea un registro en `config_usuario`, automáticamente tiene:
- Modo oscuro: Desactivado
- Página inicio: Dashboard
- Notificaciones: Activadas
- Alertas: Todas activadas

### **3. Integridad Referencial**
Si se elimina un usuario de `usuarios_aceptados`, automáticamente se elimina su configuración en `config_usuario` (CASCADE DELETE).

---

## 🔍 Queries Útiles

### Ver configuración global del país actual:
```sql
SELECT * FROM config_global WHERE id_config = 1;
```

### Ver configuración de un usuario específico:
```sql
SELECT * FROM config_usuario WHERE id_usuario = 'a1b2c3d4-5678-90ab-cdef-1234567890ab'::UUID;
```

### Crear configuración para un nuevo usuario:
```sql
INSERT INTO config_usuario (id_usuario)
VALUES ('a1b2c3d4-5678-90ab-cdef-1234567890ab'::UUID)
RETURNING *;
```

### Actualizar modo oscuro de un usuario:
```sql
UPDATE config_usuario 
SET modo_oscuro = true 
WHERE id_usuario = 'a1b2c3d4-5678-90ab-cdef-1234567890ab'::UUID;
```

### Ver usuarios sin configuración:
```sql
SELECT u.id, u.email, u.nombre_completo
FROM usuarios_aceptados u
LEFT JOIN config_usuario c ON u.id = c.id_usuario
WHERE c.id_config_usuario IS NULL;
```

---

## ✅ Checklist de Verificación

Antes de continuar con el código TypeScript, verifica:

- [ ] Script ejecutado en BD México sin errores
- [ ] Script ejecutado en BD Colombia sin errores
- [ ] Tabla `config_global` existe en México con 1 registro
- [ ] Tabla `config_global` existe en Colombia con 1 registro
- [ ] Tabla `config_usuario` existe en México (vacía)
- [ ] Tabla `config_usuario` NO existe en Colombia ✅
- [ ] Foreign key funciona correctamente
- [ ] Triggers de `updated_at` funcionan

---

## 🐛 Troubleshooting

### Error: "relation already exists"
Si alguna tabla ya existe, el script usa `CREATE TABLE IF NOT EXISTS`, así que no debería fallar. Si falla, elimina las tablas manualmente:

```sql
DROP TABLE IF EXISTS config_usuario CASCADE;
DROP TABLE IF EXISTS config_global CASCADE;
```

Y vuelve a ejecutar el script.

### Error: "violates foreign key constraint"
Significa que la tabla `usuarios_aceptados` no existe o tiene un nombre diferente. Verifica:

```sql
SELECT tablename FROM pg_tables WHERE tablename LIKE '%usuario%';
```

### La función `update_updated_at_column` ya existe
Es normal, el script usa `CREATE OR REPLACE FUNCTION` para sobrescribirla si ya existe.

---

## 📞 Siguiente Paso

Una vez ejecutados ambos scripts exitosamente, **avísame con un mensaje** y procederé a crear:

1. ✅ Tipos TypeScript (`types/config.ts`)
2. ✅ Servicios Backend (`services/config.service.ts`)
3. ✅ Controladores (`controllers/config.controller.ts`)
4. ✅ Rutas (`routes/config.routes.ts`)
5. ✅ Página Frontend (`pages/Configuration.tsx`)
6. ✅ Integración con ThemeContext (modo oscuro persistente)

---

**🎯 RECORDATORIO:** Después de ejecutar los scripts, copia este mensaje:

> "✅ Scripts ejecutados exitosamente en ambas BDs. Tablas creadas correctamente."

Y te respondo con todo el código TypeScript listo para implementar.

