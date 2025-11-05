-- ============================================================
-- AGREGAR NUEVOS TIPOS DE MOVIMIENTO PARA COLOMBIA
-- ============================================================

-- Descripción: Este script agrega nuevos tipos de movimiento
-- específicos para Colombia que actúan como ALIAS de tipos existentes.
-- La lógica en el backend mapea estos tipos a los tipos base.

-- MAPEO DE ALIAS:
-- 'ingreso_china'       → usa lógica de 'ingreso_mercancia'
-- 'ingreso_mexico_col'  → usa lógica de 'ingreso_mercancia'
-- 'compra_nacional'     → usa lógica de 'ingreso_mercancia'
-- 'salida_mexico'       → usa lógica de 'ventas' (no pide número de guía)

-- ============================================================
-- 1. ELIMINAR EL CHECK CONSTRAINT ACTUAL
-- ============================================================

ALTER TABLE movimientos 
DROP CONSTRAINT IF EXISTS movimientos_tipo_movimiento_check;

-- ============================================================
-- 2. AGREGAR NUEVO CHECK CONSTRAINT CON LOS TIPOS ADICIONALES
-- ============================================================

ALTER TABLE movimientos
ADD CONSTRAINT movimientos_tipo_movimiento_check 
CHECK (tipo_movimiento IN (
  -- Tipos originales (compartidos con México)
  'ingreso_mercancia',
  'ventas',
  'devolucion',
  'salida_full',
  'retiro_full',
  'salida_consigna',
  'salida_consigna_bw',
  'traslado_bodegas',
  'ajuste',
  
  -- Tipos específicos de Colombia (ALIAS)
  'ingreso_china',        -- China - Ingreso de Mercancía
  'ingreso_mexico_col',   -- México - Ingreso de Mercancía
  'compra_nacional',      -- Compra Nacional
  'salida_mexico'         -- MEX Salida Para México (sin número de guía)
));

-- ============================================================
-- VERIFICACIÓN
-- ============================================================

-- Ver la definición del constraint actualizado
SELECT 
    conname AS constraint_name,
    pg_get_constraintdef(oid) AS constraint_definition
FROM pg_constraint
WHERE conname = 'movimientos_tipo_movimiento_check';

-- Ver algunos movimientos de ejemplo
SELECT 
    id_movimiento, 
    tipo_movimiento, 
    estado, 
    fecha_creacion
FROM movimientos 
ORDER BY fecha_creacion DESC 
LIMIT 5;

-- ============================================================
-- NOTAS:
-- ============================================================
-- - Estos nuevos tipos SOLO funcionan en Colombia
-- - La tabla de México NO debe modificarse
-- - El backend mapea automáticamente estos tipos a la lógica existente
-- - NO se duplica código, solo se agregan alias para nombres diferentes
-- ============================================================

