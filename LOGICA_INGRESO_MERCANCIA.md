# 📦 LÓGICA ACTUAL: INGRESO DE MERCANCÍA
## México 🇲🇽 y Colombia 🇨🇴

---

## 🎯 TIPOS DE MOVIMIENTO

### **MÉXICO:**
- `ingreso_internacional` → Se mapea a `ingreso_mercancia`

### **COLOMBIA:**
- `ingreso_mexico_col` (Ingreso desde México) → Se mapea a `ingreso_mercancia`
- `compra_nacional` (Compra nacional) → Se mapea a `ingreso_mercancia`

**💡 Conclusión:** Los 3 tipos usan la **misma lógica** de `ingreso_mercancia` internamente.

---

## 🔄 FLUJO COMPLETO: PASO A PASO

### **FASE 1: CREACIÓN (Estado: PENDIENTE)**

#### 📍 Ubicación del código:
`backend/src/services/movements.service.ts` → Función `createMovimientosLote()`

#### ⚙️ Proceso:

1. **Se reciben los items del movimiento:**
```typescript
interface Item {
  id_producto: number;
  cantidad: number;
  id_ubicacion_destino: number;
  caja_destino_codigo: string | null;  // null = suelto
  tipo_stock_destino: 'general' | 'reserva' | 'damaged';
}
```

2. **Se insertan los movimientos en BD:**
   - Estado: `'pendiente'`
   - Se guarda el `caja_destino_codigo` (si existe)

3. **🔑 PASO CRÍTICO - Creación de Cajas (SOLO si es ingreso con caja):**

**Líneas 309-399 en `movements.service.ts`:**

```typescript
if (tipoMapeado === 'ingreso_mercancia' && data && data.length > 0) {
  // Se agrupan items por código de caja
  const cajasMap = new Map();
  
  items.forEach((item, index) => {
    if (item.caja_destino_codigo) {
      // Agrupa productos por caja (para cajas mixeadas)
    }
  });
  
  // Para cada caja única:
  for (const [codigoCaja, cajaInfo] of cajasMap) {
    // 1. Verificar si la caja ya existe
    const cajaExistente = await db
      .from('cajas')
      .select('id_caja')
      .eq('codigo_caja', codigoCaja)
      .maybeSingle();
    
    if (!cajaExistente) {
      // 2. CREAR nueva caja temporal
      const nuevaCaja = await db
        .from('cajas')
        .insert({
          codigo_caja: codigoCaja,
          id_ubicacion: ubicacion_destino,
          estatus: 'activa',
          id_movimiento: primer_movimiento_id
        })
        .select('id_caja')
        .single();
      
      // 3. Actualizar TODOS los movimientos que usan esta caja
      for (const item of cajaInfo.items) {
        await db
          .from('movimientos')
          .update({ id_caja_destino: nuevaCaja.id_caja })
          .eq('id_movimiento', item.id_movimiento);
      }
    } else {
      // Si la caja ya existe, vincular movimientos a ella
    }
  }
}
```

**📝 PUNTOS CLAVE:**
- ✅ **Soporta cajas mixeadas**: Una caja puede tener múltiples productos
- ✅ **No duplica cajas**: Si el código ya existe, reutiliza el `id_caja`
- ✅ **Se crea ANTES de aprobar**: La caja existe en estado `pendiente`
- ✅ **Vincula múltiples movimientos**: Actualiza `id_caja_destino` en todos

---

### **FASE 2: APROBACIÓN (Estado: APROBADO)**

#### 📍 Ubicación del código:
`movements.service.ts` → Función `aprobarMovimiento()` → `manejarIngresoMercancia()`

#### ⚙️ Proceso:

**Líneas 1348-1405 en `movements.service.ts`:**

```typescript
async function manejarIngresoMercancia(pais, movimiento) {
  // 1. Obtener datos del movimiento
  const {
    id_producto,
    cantidad,
    id_ubicacion_destino,
    tipo_stock_destino,
    id_caja_destino  // Ya viene del paso anterior
  } = movimiento;
  
  // 2. Validar que el producto existe
  const producto = await db
    .from('productos')
    .select('id_producto, sku, descripcion')
    .eq('id_producto', id_producto)
    .single();
  
  // 3. Usar la caja que ya se creó en FASE 1
  let id_caja_final = movimiento.id_caja_destino;
  
  // 4. ACTUALIZAR STOCK (función helper)
  await actualizarStock(pais, {
    id_producto,
    id_ubicacion: id_ubicacion_destino,
    id_caja: id_caja_final,  // null si es suelto
    tipo: tipo_stock_destino,  // 'general' normalmente
    cantidad: +cantidad  // SUMA al stock
  });
}
```

**📊 Función `actualizarStock()` - Líneas 1418-1479:**

```typescript
async function actualizarStock(pais, params) {
  const { id_producto, id_ubicacion, id_caja, tipo, cantidad } = params;
  
  // 1. Buscar si ya existe stock
  let query = db.from('stock')
    .select('*')
    .eq('id_producto', id_producto)
    .eq('id_ubicacion', id_ubicacion)
    .eq('tipo', tipo);
  
  if (id_caja) {
    query = query.eq('id_caja', id_caja);
  } else {
    query = query.is('id_caja', null);  // Suelto
  }
  
  const stockExistente = await query.single();
  
  if (stockExistente) {
    // 2a. ACTUALIZAR stock existente
    const nuevaCantidad = stockExistente.cantidad + cantidad;
    
    await db.from('stock')
      .update({ 
        cantidad: nuevaCantidad,
        updated_at: NOW()
      })
      .eq('id_stock', stockExistente.id_stock);
  } else {
    // 2b. CREAR nuevo registro de stock
    await db.from('stock')
      .insert({
        id_producto,
        id_ubicacion,
        id_caja,
        tipo,
        cantidad
      });
  }
}
```

---

## 📋 RESUMEN DE TABLAS AFECTADAS

### **1. Tabla: `movimientos`**
```sql
INSERT INTO movimientos (
  id_producto,
  cantidad,
  id_ubicacion_destino,
  tipo_movimiento,  -- 'ingreso_internacional', 'ingreso_mexico_col', 'compra_nacional'
  caja_destino_codigo,  -- 'CAJA-001' o NULL
  id_caja_destino,  -- Se actualiza después de crear la caja
  tipo_stock_destino,  -- 'general'
  estado,  -- 'pendiente'
  id_proveedor,
  creado_por
)
```

### **2. Tabla: `cajas` (solo si es caja)**
```sql
-- Se crea EN FASE 1 (al guardar como pendiente)
INSERT INTO cajas (
  codigo_caja,  -- 'CAJA-001'
  id_ubicacion,
  estatus,  -- 'activa'
  id_movimiento  -- Referencia al primer movimiento de esta caja
)
```

### **3. Tabla: `stock`**
```sql
-- Se crea/actualiza EN FASE 2 (al aprobar)
INSERT INTO stock (
  id_producto,
  id_ubicacion,
  id_caja,  -- NULL si es suelto
  tipo,  -- 'general'
  cantidad  -- SUMA
)
-- O UPDATE si ya existe
```

---

## 🔍 CASOS ESPECIALES

### **Caso 1: Ingreso de Productos Sueltos**
```
Input:
  - id_producto: 123
  - cantidad: 50
  - ubicacion_destino: 4 (Bodega Oficina)
  - caja_destino_codigo: null
  
Resultado:
  ✅ NO se crea caja
  ✅ Se crea/actualiza stock suelto en ubicación 4
```

### **Caso 2: Ingreso de Caja Simple (1 producto)**
```
Input:
  - id_producto: 456
  - cantidad: 24
  - ubicacion_destino: 1 (Almacén General)
  - caja_destino_codigo: 'CAJA-2024-001'
  
Resultado:
  ✅ Se crea caja 'CAJA-2024-001' en ubicación 1
  ✅ Se crea stock del producto 456 vinculado a esa caja
```

### **Caso 3: Ingreso de Caja Mixeada (múltiples productos)**
```
Input:
  Item 1: producto 100, cantidad 12, caja 'MIX-001'
  Item 2: producto 200, cantidad 8, caja 'MIX-001'
  Item 3: producto 300, cantidad 15, caja 'MIX-001'
  
Resultado:
  ✅ Se crea UNA sola caja 'MIX-001'
  ✅ Se crean 3 movimientos vinculados a la misma caja
  ✅ Al aprobar, se crean 3 registros de stock, todos con id_caja = MIX-001
```

### **Caso 4: Ingreso a Caja Existente**
```
Input:
  - caja_destino_codigo: 'CAJA-001' (ya existe en BD)
  
Resultado:
  ✅ NO se crea nueva caja
  ✅ Se reutiliza el id_caja existente
  ✅ Se actualiza el stock sumando a la cantidad existente
```

---

## ⚠️ VALIDACIONES ACTUALES

1. ✅ **Producto debe existir** en tabla `productos`
2. ✅ **Ubicación destino es obligatoria**
3. ✅ **No se crea reserva** (los ingresos no usan reservas)
4. ✅ **No se valida stock previo** (es un ingreso, se suma directo)
5. ✅ **Cajas mixeadas soportadas** (múltiples productos en una caja)

---

## 🎯 DIFERENCIAS ENTRE MÉXICO Y COLOMBIA

### **México:**
- Tipo: `ingreso_internacional`
- Proveedor: Usualmente internacional
- Ubicación típica: Almacén General (1) o Bodega Oficina (4)

### **Colombia:**
- Tipos: `ingreso_mexico_col` o `compra_nacional`
- Proveedor: México (para ingreso_mexico_col) o nacional
- Ubicación típica: Depende de la BD de Colombia

**💡 IMPORTANTE:** Aunque los nombres son diferentes, **la lógica es idéntica**. El mapeo a `ingreso_mercancia` unifica todo.

---

## 🚀 PRÓXIMO PASO: IMPORTACIÓN MASIVA

Para implementar la importación masiva, necesitarás:

1. **Archivo de entrada (Excel/CSV)** con columnas:
   - SKU del producto
   - Cantidad
   - Código de caja (opcional, vacío = suelto)
   - Ubicación destino
   - Proveedor

2. **Validar cada fila:**
   - Producto existe en BD
   - SKU válido
   - Cantidad > 0

3. **Agrupar por lote:**
   - Todos los items se crean en una sola transacción
   - Se usa el mismo `createMovimientosLote()` que ya existe

4. **Aprovechar lógica existente:**
   - ✅ Creación de cajas mixeadas
   - ✅ Validación de productos
   - ✅ Actualización de stock

**¿Qué formato prefieres para el archivo de importación?**

