-- ==========================================
-- ACTUALIZAR CONSTRAINT DE estado_sesion
-- Agregar nuevo estado: offline_inactividad
-- ==========================================

-- Eliminar el constraint antiguo
ALTER TABLE public.perfiles 
  DROP CONSTRAINT IF EXISTS perfiles_estado_sesion_check;

-- Agregar el nuevo constraint con offline_inactividad
ALTER TABLE public.perfiles 
  ADD CONSTRAINT perfiles_estado_sesion_check 
  CHECK (
    estado_sesion IN (
      'online',
      'offline',
      'idle',
      'offline_inactividad'
    )
  );

-- ==========================================
-- NOTA: Este script debe ejecutarse en ambas bases de datos:
-- 1. Supabase México (BD principal)
-- 2. Supabase Colombia (si aplica)
-- ==========================================

