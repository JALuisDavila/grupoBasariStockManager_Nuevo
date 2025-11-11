# 🚀 Sistema de Aprobación Masiva de Movimientos

## 📋 Descripción

Se ha implementado un sistema completo de **aprobación masiva de movimientos** que permite gestionar eficientemente múltiples movimientos pendientes, eliminando la necesidad de aprobar o rechazar uno por uno cuando hay grandes volúmenes.

## ✨ Características Principales

### 1️⃣ **Aprobar/Rechazar TODOS los Pendientes**
- Aprueba o rechaza **todos los movimientos pendientes** sin importar el tipo
- Útil para procesar grandes lotes de movimientos de una sola vez
- Requiere confirmación para evitar acciones accidentales

### 2️⃣ **Aprobar/Rechazar por Tipo de Movimiento**
- Aprueba o rechaza **solo los movimientos de un tipo específico**
- Ejemplos:
  - Aprobar solo los 5 traslados entre bodegas
  - Aprobar solo las 8 ventas
  - Rechazar solo los 4 envíos de full
  - Aprobar solo el 1 ingreso de mercancía

### 3️⃣ **Aprobar/Rechazar por Número de Envío Full** (Caso Especial)
- Para movimientos de **salida_full**, permite gestionar por número de envío
- El sistema agrupa los movimientos por `numero_envio_full`
- Muestra cuántos productos tiene cada envío
- Permite aprobar o rechazar un envío completo sin afectar otros

## 🎨 Interfaz de Usuario

### Botón de Acceso
En la página de **Movimientos**, en el header junto al botón de "Descargar Reporte", aparece un nuevo botón:

```
⚡ Aprobación Masiva
```

Este botón solo es visible para usuarios con permisos de aprobación:
- `admin_global`
- `admin_regional`
- `aprobador_movimientos`

### Modal de Gestión

Al hacer clic en el botón, se abre un modal con:

#### **Resumen General**
```
📊 Total de Movimientos Pendientes
18 movimientos
```

#### **Acciones Globales**
Dos botones principales:
- ✅ **Aprobar TODOS** (18 movimientos)
- ❌ **Rechazar TODOS** (18 movimientos)

#### **Por Tipo de Movimiento**
Lista de todos los tipos con movimientos pendientes:
```
🔄 Traslado entre Bodegas
5 movimientos pendientes
[✅ Aprobar] [❌ Rechazar]

📤 Ventas
8 movimientos pendientes
[✅ Aprobar] [❌ Rechazar]

📦 Salida Full
4 movimientos pendientes
[✅ Aprobar] [❌ Rechazar]

📥 Ingreso de Mercancía
1 movimiento pendiente
[✅ Aprobar] [❌ Rechazar]
```

#### **Envíos Full Pendientes** (Solo si hay salida_full)
Lista de números de envío únicos:
```
📦 Envío: FBA-12345
3 productos pendientes
[✅ Aprobar] [❌ Rechazar]

📦 Envío: FBA-67890
1 producto pendiente
[✅ Aprobar] [❌ Rechazar]
```

## 🔧 Implementación Técnica

### Backend

#### **Nuevos Endpoints**

1. **GET** `/api/movements/pending-summary`
   - Obtiene resumen de movimientos pendientes
   - Agrupa por tipo y por número de envío full
   - No requiere parámetros

2. **POST** `/api/movements/approve-all`
   - Aprueba todos los movimientos pendientes
   - Body: `{ aprobado_por: string }`

3. **POST** `/api/movements/reject-all`
   - Rechaza todos los movimientos pendientes
   - Body: `{ aprobado_por: string, motivo: string }`

4. **POST** `/api/movements/approve-by-type`
   - Aprueba movimientos pendientes de un tipo
   - Body: `{ tipo_movimiento: string, aprobado_por: string }`

5. **POST** `/api/movements/reject-by-type`
   - Rechaza movimientos pendientes de un tipo
   - Body: `{ tipo_movimiento: string, aprobado_por: string, motivo: string }`

6. **POST** `/api/movements/approve-by-envio`
   - Aprueba movimientos de un número de envío full
   - Body: `{ numero_envio_full: string, aprobado_por: string }`

7. **POST** `/api/movements/reject-by-envio`
   - Rechaza movimientos de un número de envío full
   - Body: `{ numero_envio_full: string, aprobado_por: string, motivo: string }`

#### **Nuevos Servicios** (movements.service.ts)

```typescript
- getResumenPendientes(pais)
- aprobarTodosPendientes(pais, aprobadoPor)
- rechazarTodosPendientes(pais, aprobadoPor, motivo)
- aprobarPendientesPorTipo(pais, tipoMovimiento, aprobadoPor)
- rechazarPendientesPorTipo(pais, tipoMovimiento, aprobadoPor, motivo)
- aprobarPendientesPorNumeroEnvioFull(pais, numeroEnvioFull, aprobadoPor)
- rechazarPendientesPorNumeroEnvioFull(pais, numeroEnvioFull, aprobadoPor, motivo)
```

### Frontend

#### **Nuevo Componente**
- `frontend/src/components/BulkApprovalModal.tsx`
- `frontend/src/styles/BulkApprovalModal.css`

#### **Integración**
- Integrado en `frontend/src/pages/Movements.tsx`
- Botón visible solo con permisos de aprobación
- Modal con estado `showBulkApprovalModal`

## 📝 Flujo de Uso

### Ejemplo 1: Aprobar Todos los Traslados

1. Usuario hace clic en **⚡ Aprobación Masiva**
2. Ve que hay **5 traslados entre bodegas** pendientes
3. Hace clic en **✅ Aprobar** junto a "Traslado entre Bodegas"
4. Confirma la acción
5. El sistema:
   - Aprueba los 5 movimientos automáticamente
   - Actualiza el stock según corresponda
   - Marca cada uno como aprobado con el usuario actual
   - Refresca la lista de movimientos

### Ejemplo 2: Aprobar un Envío Full Específico

1. Usuario hace clic en **⚡ Aprobación Masiva**
2. En la sección **Envíos Full Pendientes**, ve:
   - FBA-12345 (3 productos)
   - FBA-67890 (1 producto)
3. Hace clic en **✅ Aprobar** junto a "FBA-12345"
4. Confirma la acción
5. El sistema:
   - Aprueba solo los 3 movimientos del envío FBA-12345
   - FBA-67890 sigue pendiente
   - Actualiza reservas y stock
   - Refresca la vista

### Ejemplo 3: Rechazar Todos (Emergencia)

1. Usuario hace clic en **⚡ Aprobación Masiva**
2. Ve **18 movimientos pendientes**
3. Hace clic en **❌ Rechazar TODOS**
4. Sistema solicita motivo del rechazo masivo
5. Usuario escribe: "Error en conteo de inventario - requiere revisión"
6. Confirma con segunda confirmación de seguridad
7. El sistema:
   - Rechaza los 18 movimientos
   - Devuelve todas las reservas al stock general
   - Guarda el motivo en cada movimiento
   - Registra quién rechazó

## ⚠️ Seguridad y Confirmaciones

### Nivel 1: Aprobar por Tipo
- 1 confirmación
- Mensaje: "¿Aprobar los X movimientos de tipo Y?"

### Nivel 2: Aprobar Todos
- 1 confirmación
- Mensaje: "¿Estás seguro de aprobar TODOS los X movimientos pendientes?"

### Nivel 3: Rechazar Todos (PELIGROSO)
- Solicitud de motivo obligatorio
- 2 confirmaciones
- Mensaje: "⚠️ CONFIRMACIÓN FINAL - ¿Estás COMPLETAMENTE SEGURO?"

## 🎯 Beneficios

1. **Eficiencia**: Procesar 18 movimientos en segundos vs minutos
2. **Organización**: Gestionar por tipo de operación
3. **Flexibilidad**: Aprobar envíos completos sin afectar otros
4. **Auditoría**: Todos los movimientos mantienen registro de quién aprobó/rechazó
5. **Seguridad**: Múltiples niveles de confirmación para acciones peligrosas

## 🚀 Casos de Uso Reales

### Fin de Día - Ventas
- 15 ventas acumuladas durante el día
- En lugar de aprobar una por una
- **Aprobar por tipo "Ventas"** → 15 ventas aprobadas en 3 segundos

### Envío a Amazon
- Preparación de 3 envíos diferentes a Full
- FBA-001 (5 productos), FBA-002 (8 productos), FBA-003 (2 productos)
- Revisar FBA-001, aprobar ese envío específicamente
- Revisar FBA-002, aprobar
- FBA-003 tiene un error → rechazar solo ese envío

### Recepción de Mercancía China
- Llegada de contenedor con 25 productos
- 25 movimientos de ingreso creados
- **Aprobar por tipo "Ingreso de Mercancía"** → 25 ingresos procesados

### Reubicación de Bodega
- 10 traslados internos programados
- **Aprobar por tipo "Traslado entre Bodegas"** → 10 traslados ejecutados

## 📊 Estadísticas y Reportes

El sistema devuelve información detallada de cada operación:

```json
{
  "success": true,
  "message": "5 movimientos de tipo 'traslado_bodegas' aprobados",
  "data": {
    "aprobados": 5,
    "errores": []
  }
}
```

Si hay errores parciales, se reportan:

```json
{
  "success": true,
  "message": "4 movimientos aprobados",
  "data": {
    "aprobados": 4,
    "errores": [
      {
        "id_movimiento": 123,
        "error": "Stock insuficiente"
      }
    ]
  }
}
```

## 🔄 Compatibilidad

- ✅ Funciona con todos los tipos de movimientos existentes
- ✅ Compatible con sistema de reservas
- ✅ Compatible con sistema de cajas
- ✅ Respeta permisos por rol
- ✅ Funciona con México y Colombia
- ✅ Compatible con modo oscuro

## 📱 Responsive

- Diseño adaptado para móviles y tablets
- Botones apilados en pantallas pequeñas
- Modal optimizado para diferentes tamaños

---

**Desarrollado por**: Sistema Grupo Basari Stock Manager
**Versión**: 1.0
**Fecha**: 2024

