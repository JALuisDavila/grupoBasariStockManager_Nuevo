# Tipos de Movimiento Específicos para Colombia

## 📋 Resumen

Se agregaron **nuevos tipos de movimiento** específicos para Colombia que actúan como **ALIAS** de tipos existentes. Esto permite usar nombres diferentes sin duplicar código ni lógica.

---

## 🎯 Objetivo

Permitir que Colombia use sus propios nombres para movimientos mientras reutiliza toda la lógica existente de México.

---

## ✅ Nuevos Tipos Agregados (Solo Colombia)

| Tipo en BD | Nombre en UI | Usa lógica de... |
|------------|--------------|------------------|
| `ingreso_china` | China - Ingreso de Mercancía | `ingreso_mercancia` |
| `ingreso_mexico_col` | México - Ingreso de Mercancía | `ingreso_mercancia` |
| `compra_nacional` | Compra Nacional | `ingreso_mercancia` |
| `salida_mexico` | MEX Salida Para México | `ventas` (no pide guía) |

---

## 🔄 Cómo Funciona

### 1. **En la Base de Datos**
Los valores se guardan tal cual:
```sql
INSERT INTO movimientos (tipo_movimiento, ...) 
VALUES ('ingreso_china', ...);
```

### 2. **En el Backend (TypeScript)**
Una función `mapearTipoMovimiento()` traduce automáticamente:
```typescript
'ingreso_china'      → 'ingreso_mercancia'
'ingreso_mexico_col' → 'ingreso_mercancia'
'compra_nacional'    → 'ingreso_mercancia'
'salida_mexico'      → 'ventas'
```

### 3. **Lógica Reutilizada**
Todo el código existente funciona sin cambios:
```typescript
if (tipoMapeado === 'ingreso_mercancia') {
  await manejarIngresoMercancia(pais, movimiento);
  // ↑ Esta función NO se tocó, se reutiliza
}
```

---

## 📁 Archivos Modificados

### Backend

1. **`backend/src/types/index.ts`**
   - ✅ Agregados nuevos tipos a `TipoMovimiento`

2. **`backend/src/services/movements.service.ts`**
   - ✅ Función `mapearTipoMovimiento()` agregada
   - ✅ Se usa `tipoMapeado` en lugar de `tipo_movimiento` directo
   - ✅ NO se modificó ninguna lógica existente

### Frontend

3. **`frontend/src/utils/movementLabels.ts`** (NUEVO)
   - ✅ Labels por país (México y Colombia)
   - ✅ Funciones helper para obtener etiquetas
   - ✅ Información de qué movimientos requieren guía

### Base de Datos

4. **`backend/agregar_tipos_movimiento_colombia.sql`** (NUEVO)
   - ✅ Script para actualizar CHECK constraint en Colombia
   - ✅ Agrega los 4 nuevos tipos permitidos

---

## 🚀 Instrucciones de Aplicación

### Paso 1: Actualizar Base de Datos de Colombia

```bash
# Conectarse a Supabase Colombia y ejecutar:
psql -h [host] -U [user] -d [database] -f backend/agregar_tipos_movimiento_colombia.sql
```

O ejecutar manualmente en Supabase Dashboard:
1. Ir a SQL Editor
2. Copiar el contenido de `agregar_tipos_movimiento_colombia.sql`
3. Ejecutar

### Paso 2: Backend ya está listo
El código TypeScript ya está actualizado. Solo reiniciar el servidor:
```bash
cd backend
npm run dev
```

### Paso 3: Frontend - Usar las nuevas labels

En tus componentes de React, importa y usa:

```typescript
import { getMovementOptions, getMovementLabel } from '../utils/movementLabels';
import { useCountry } from '../hooks/useCountry';

function MyComponent() {
  const { paisSeleccionado } = useCountry();
  
  // Obtener opciones para el select
  const options = getMovementOptions(paisSeleccionado);
  
  // Obtener label para mostrar
  const label = getMovementLabel('ingreso_china', paisSeleccionado);
  // → "China - Ingreso de Mercancía"
  
  return (
    <select>
      {options.map(opt => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
```

---

## 📊 Tabla Comparativa Final

### México (sin cambios)

| Valor BD | Nombre UI | Requiere Guía |
|----------|-----------|---------------|
| `ingreso_mercancia` | Ingreso de Mercancía | No |
| `ventas` | Ventas | No |
| `salida_full` | Salida FULL | **Sí** |
| `retiro_full` | Retiro FULL | No |
| `devolucion` | Devolución | No |
| `traslado_bodegas` | Traslado entre Bodegas | No |
| `ajuste` | Ajuste | No |

### Colombia (con nuevos tipos)

| Valor BD | Nombre UI | Requiere Guía | Lógica de... |
|----------|-----------|---------------|--------------|
| `ingreso_china` | China - Ingreso de Mercancía | No | `ingreso_mercancia` |
| `ingreso_mexico_col` | México - Ingreso de Mercancía | No | `ingreso_mercancia` |
| `compra_nacional` | Compra Nacional | No | `ingreso_mercancia` |
| `ventas` | Ventas | No | `ventas` |
| `salida_full` | Salida de Mercancía para Full | **Sí** | `salida_full` |
| `salida_mexico` | MEX Salida Para México | **No** | `ventas` |
| `retiro_full` | Devolución y Retiro de Full | No | `retiro_full` |
| `traslado_bodegas` | Traslado entre Bodegas | No | `traslado_bodegas` |
| `ajuste` | Ajuste | No | `ajuste` |

---

## ✅ Garantías

- ✅ **NO** se modificó lógica existente
- ✅ **NO** se duplicó código
- ✅ México funciona **exactamente igual** que antes
- ✅ Colombia puede usar sus propios nombres
- ✅ La base de datos guarda el tipo original (no se convierte)
- ✅ El mapeo solo ocurre en el backend al ejecutar lógica

---

## 🧪 Testing

Después de aplicar los cambios, probar:

### En Colombia:
1. Crear un movimiento tipo "China - Ingreso de Mercancía" (`ingreso_china`)
2. Verificar que crea cajas automáticamente
3. Crear un movimiento tipo "MEX Salida Para México" (`salida_mexico`)
4. Verificar que NO pide número de guía

### En México:
1. Verificar que todos los movimientos existentes siguen funcionando
2. Verificar que NO aparecen los nuevos tipos de Colombia

---

## 📞 Soporte

Si hay algún problema:
1. Revisar logs del backend (buscar "Tipo mapeado:")
2. Verificar que el CHECK constraint se actualizó correctamente
3. Confirmar que el país está correctamente seleccionado en el frontend

---

**Fecha de implementación:** 2025-11-05  
**Versión:** 1.0  
**Estado:** ✅ Listo para producción

