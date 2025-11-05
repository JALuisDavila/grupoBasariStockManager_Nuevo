-- ============================================================
-- AGREGAR NUEVO TIPO DE AJUSTE: 'vaciar_caja_abastecimiento'
-- Para base de datos de MÉXICO y COLOMBIA
-- ============================================================

-- Descripción: Este script agrega el nuevo tipo de ajuste
-- para vaciar cajas por abastecimiento sin necesidad de aprobación

-- ============================================================
-- MÉXICO - Actualizar CHECK constraint
-- ============================================================

ALTER TABLE movimientos 
DROP CONSTRAINT IF EXISTS movimientos_tipo_ajuste_check;

ALTER TABLE movimientos
ADD CONSTRAINT movimientos_tipo_ajuste_check 
CHECK (tipo_ajuste IN (
  'cuadrar_stock',
  'reubicar_caja',
  'liberar_productos',
  'meter_productos',
  'cambiar_tipo',
  'vaciar_caja_abastecimiento'  -- NUEVO
));

-- ============================================================
-- VERIFICACIÓN
-- ============================================================

SELECT 
    conname AS constraint_name,
    pg_get_constraintdef(oid) AS constraint_definition
FROM pg_constraint
WHERE conname = 'movimientos_tipo_ajuste_check';

-- ============================================================
-- NOTAS:
-- ============================================================
-- - Este tipo de ajuste vacia completamente una caja
-- - Marca la caja como 'inactiva' después de vaciarla
-- - NO requiere aprobación (se ejecuta automáticamente)
-- - Útil para procesos de abastecimiento y reorganización
-- - Puede manejar cajas mixtas (varios productos)
-- 
-- EJECUTAR EN:
-- - ✅ Base de datos de MÉXICO
-- - ✅ Base de datos de COLOMBIA
-- ============================================================

