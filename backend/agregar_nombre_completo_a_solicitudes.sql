-- ==========================================
-- AGREGAR CAMPO: nombre_completo
-- A la tabla: solicitudes_acceso
-- ==========================================

-- Agregar columna nombre_completo (puede ser NULL temporalmente)
ALTER TABLE public.solicitudes_acceso 
ADD COLUMN IF NOT EXISTS nombre_completo TEXT;

-- Crear índice para búsquedas por nombre
CREATE INDEX IF NOT EXISTS idx_solicitudes_acceso_nombre_completo 
  ON public.solicitudes_acceso(nombre_completo);

-- Comentario
COMMENT ON COLUMN public.solicitudes_acceso.nombre_completo IS 'Nombre completo del usuario que solicita acceso';

-- ==========================================
-- ACTUALIZAR REGISTROS EXISTENTES (opcional)
-- Si ya tienes solicitudes sin nombre, asignar el email como nombre temporal
-- ==========================================
UPDATE public.solicitudes_acceso 
SET nombre_completo = email 
WHERE nombre_completo IS NULL;

-- ==========================================
-- EJECUTAR ESTE SCRIPT EN AMBAS BASES DE DATOS:
-- 1. Supabase México (centralizado)
-- 2. Supabase Colombia (réplica)
-- ==========================================

-- Verificar que se agregó correctamente
SELECT 
  column_name, 
  data_type, 
  is_nullable 
FROM information_schema.columns 
WHERE table_name = 'solicitudes_acceso' 
  AND column_name = 'nombre_completo';

