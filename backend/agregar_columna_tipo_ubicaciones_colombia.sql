-- ============================================================
-- AGREGAR COLUMNA 'tipo' A LA TABLA 'ubicaciones'
-- Para base de datos de COLOMBIA
-- ============================================================

-- Descripción: Este script agrega la columna 'tipo' faltante
-- en la tabla 'ubicaciones' de la base de datos de Colombia
-- para hacerla compatible con la de México.

-- 1. Agregar la columna 'tipo' con un valor por defecto
ALTER TABLE ubicaciones 
ADD COLUMN IF NOT EXISTS tipo VARCHAR(20) DEFAULT 'bodega';

-- 2. Agregar un CHECK constraint para validar los valores permitidos
ALTER TABLE ubicaciones
ADD CONSTRAINT ubicaciones_tipo_check 
CHECK (tipo IN ('bodega', 'estanteria', 'otro'));

-- 3. Actualizar registros existentes si tienen NULL
UPDATE ubicaciones 
SET tipo = 'bodega' 
WHERE tipo IS NULL;

-- 4. Hacer la columna NOT NULL (ahora que todos los registros tienen valor)
ALTER TABLE ubicaciones 
ALTER COLUMN tipo SET NOT NULL;

-- ============================================================
-- VERIFICACIÓN
-- ============================================================

-- Ver la estructura actualizada de la tabla
\d ubicaciones;

-- Ver los registros con el nuevo campo
SELECT id_ubicacion, nombre, tipo, activa 
FROM ubicaciones 
ORDER BY nombre;

-- ============================================================
-- NOTAS:
-- ============================================================
-- - La columna 'tipo' define el tipo de ubicación física
-- - Valores permitidos: 'bodega', 'estanteria', 'otro'
-- - El valor por defecto es 'bodega'
-- - Todos los registros existentes se marcarán como 'bodega'
-- - Puedes actualizar manualmente los tipos según corresponda
-- ============================================================

