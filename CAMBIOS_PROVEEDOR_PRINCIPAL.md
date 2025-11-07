# 🔄 Actualización: id_proveedor → id_proveedor_principal

## 📋 Resumen
Se ha actualizado el modelo de datos y el código de la aplicación para reflejar correctamente que un producto tiene un **proveedor principal** (`id_proveedor_principal`) y puede tener **múltiples proveedores adicionales** a través de la tabla intermedia `productos_proveedores`.

---

## 🎯 Objetivos
1. ✅ Hacer explícito en el código que `id_proveedor` es el **proveedor principal**
2. ✅ Mantener la funcionalidad de múltiples proveedores a través de `productos_proveedores`
3. ✅ Mejorar la claridad del modelo de datos
4. ✅ Actualizar tanto México como Colombia

---

## 📊 Modelo de Base de Datos

### Tabla `productos`
```sql
-- Campo renombrado
id_proveedor_principal INT REFERENCES proveedores(id_proveedor)  -- ✅ Proveedor base
```

### Tabla `productos_proveedores` (sin cambios)
```sql
-- Tabla intermedia para proveedores adicionales (sin cambios)
CREATE TABLE productos_proveedores (
    id_producto_proveedor SERIAL PRIMARY KEY,
    id_producto INT NOT NULL REFERENCES productos(id_producto) ON DELETE CASCADE,
    id_proveedor INT NOT NULL REFERENCES proveedores(id_proveedor) ON DELETE RESTRICT,
    costo_unitario DECIMAL(12,2),
    tiempo_entrega_dias INT,
    codigo_proveedor TEXT,
    activo BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT now(),
    updated_at TIMESTAMP DEFAULT now(),
    UNIQUE(id_producto, id_proveedor)
);
```

---

## 🔧 Cambios Realizados

### 1. Backend - Types (`backend/src/types/index.ts`)
**Interfaces actualizadas:**
- ✅ `Producto`: `id_proveedor` → `id_proveedor_principal`
- ✅ `CreateProductoData`: `id_proveedor` → `id_proveedor_principal`
- ✅ `UpdateProductoData`: `id_proveedor` → `id_proveedor_principal`

### 2. Backend - Service (`backend/src/services/products.service.ts`)
**Queries actualizados:**
```typescript
// ANTES
proveedor:proveedores(*)

// DESPUÉS
proveedor_principal:proveedores!id_proveedor_principal(*)
```

**Filtros actualizados:**
```typescript
// ANTES
query = query.eq('proveedor_id', proveedor_id);

// DESPUÉS
query = query.eq('id_proveedor_principal', proveedor_id);
```

### 3. Backend - Controller (`backend/src/controllers/products.controller.ts`)
**Procesamiento de datos actualizado:**
```typescript
// ANTES
id_proveedor: req.body.id_proveedor ? Number(req.body.id_proveedor) : undefined

// DESPUÉS
id_proveedor_principal: req.body.id_proveedor_principal ? Number(req.body.id_proveedor_principal) : undefined
```

### 4. Frontend - Types (`frontend/src/types/products.ts`)
**Interfaces actualizadas:**
- ✅ `Producto`: `id_proveedor` → `id_proveedor_principal`
- ✅ `ProductoCompleto`: `proveedor` → `proveedor_principal`
- ✅ `CreateProductoData`: `id_proveedor` → `id_proveedor_principal`
- ✅ `UpdateProductoData`: `id_proveedor` → `id_proveedor_principal`
- ✅ `ProductFormData`: `id_proveedor` → `id_proveedor_principal`

### 5. Frontend - Products Page (`frontend/src/pages/Products.tsx`)
**Cambios en la UI:**
- ✅ Label del select: "Proveedor Principal *"
- ✅ Placeholder: "Seleccionar proveedor principal"
- ✅ Muestra en cards: "Proveedor Principal: ..."
- ✅ Muestra en tabla: Proveedor principal con badge de proveedores adicionales
- ✅ Formulario actualizado para usar `id_proveedor_principal`

---

## 🗄️ Migración de Base de Datos

### ⚠️ IMPORTANTE: Ejecutar en MÉXICO y COLOMBIA

```sql
-- Archivo: backend/renombrar_proveedor_a_proveedor_principal.sql

-- 1. Renombrar la columna
ALTER TABLE productos 
RENAME COLUMN id_proveedor TO id_proveedor_principal;

-- 2. Actualizar el índice
DROP INDEX IF EXISTS idx_productos_proveedor;
CREATE INDEX IF NOT EXISTS idx_productos_proveedor_principal 
ON productos(id_proveedor_principal);
```

### Pasos para Ejecutar la Migración:

#### 🇲🇽 México (Supabase):
1. Ir a Supabase Dashboard
2. Seleccionar el proyecto de México
3. SQL Editor → Ejecutar el script `renombrar_proveedor_a_proveedor_principal.sql`

#### 🇨🇴 Colombia (Supabase):
1. Ir a Supabase Dashboard
2. Seleccionar el proyecto de Colombia
3. SQL Editor → Ejecutar el script `renombrar_proveedor_a_proveedor_principal.sql`

---

## 🎨 Ejemplo de Visualización

### Vista de Tabla
```
| Proveedor                     |
|-------------------------------|
| Proveedor ABC                 |
| +2 adicionales                |
```

### Vista de Cards
```
Proveedor Principal: Proveedor ABC
```

### Formulario
```
Proveedor Principal * [Dropdown]
    ↓
Proveedores Adicionales (opcional)
☐ Proveedor XYZ
☐ Proveedor 123
```

---

## ✅ Checklist de Verificación

### Backend
- [x] Types actualizados en `backend/src/types/index.ts`
- [x] Service actualizado en `backend/src/services/products.service.ts`
- [x] Controller actualizado en `backend/src/controllers/products.controller.ts`
- [x] Queries de Supabase usando `proveedor_principal`

### Frontend
- [x] Types actualizados en `frontend/src/types/products.ts`
- [x] Components actualizados en `frontend/src/pages/Products.tsx`
- [x] Labels y placeholders actualizados
- [x] Visualización en cards y tabla actualizada

### Base de Datos
- [ ] ⚠️ **Ejecutar migración en México**
- [ ] ⚠️ **Ejecutar migración en Colombia**

---

## 🔍 Testing Sugerido

1. **Crear un producto nuevo:**
   - Seleccionar proveedor principal
   - Agregar proveedores adicionales
   - Verificar que se guarde correctamente

2. **Editar un producto existente:**
   - Cambiar proveedor principal
   - Modificar proveedores adicionales
   - Verificar que se actualice correctamente

3. **Filtrar por proveedor:**
   - En la vista de tabla, filtrar por proveedor
   - Verificar que el filtro funcione correctamente

4. **Visualización:**
   - Cards: Verificar que muestre "Proveedor Principal"
   - Tabla: Verificar que muestre proveedor principal + contador de adicionales

---

## 📝 Notas Adicionales

1. **No se pierden datos**: La migración SQL solo renombra la columna, todos los datos se mantienen
2. **Compatibilidad**: Los proveedores adicionales siguen funcionando igual que antes
3. **Foreign Key**: La foreign key se mantiene automáticamente después del rename
4. **Índices**: Se actualiza el índice para mantener el rendimiento

---

## 🚀 Despliegue

### Orden Recomendado:
1. ✅ Ejecutar migración SQL en **México**
2. ✅ Ejecutar migración SQL en **Colombia**
3. ✅ Desplegar código del **backend** (ya actualizado)
4. ✅ Desplegar código del **frontend** (ya actualizado)

### Rollback (si es necesario):
```sql
-- Si algo sale mal, revertir con:
ALTER TABLE productos 
RENAME COLUMN id_proveedor_principal TO id_proveedor;

DROP INDEX IF EXISTS idx_productos_proveedor_principal;
CREATE INDEX IF NOT EXISTS idx_productos_proveedor 
ON productos(id_proveedor);
```

---

## ✨ Beneficios

1. **Claridad**: Ahora es explícito que hay un proveedor principal
2. **Consistencia**: El nombre del campo refleja su propósito
3. **Escalabilidad**: Fácil de entender para futuros desarrolladores
4. **Mantenibilidad**: Código más legible y autodocumentado

---

**Fecha de Actualización:** 7 de Noviembre de 2025  
**Archivos Modificados:** 6 archivos  
**Archivos Creados:** 2 archivos (migración + este documento)

