-- ==========================================
-- TABLA: solicitudes_passwords
-- Propósito: Guardar temporalmente las contraseñas hasheadas
--           de usuarios que solicitan acceso, hasta que sean aprobados
-- ==========================================

CREATE TABLE IF NOT EXISTS public.solicitudes_passwords (
  id SERIAL PRIMARY KEY,
  solicitud_id UUID NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Foreign key a solicitudes_acceso
  CONSTRAINT solicitudes_passwords_solicitud_id_fkey 
    FOREIGN KEY (solicitud_id) 
    REFERENCES solicitudes_acceso(id) 
    ON DELETE CASCADE,
  
  -- Asegurar que solo haya una contraseña por solicitud
  CONSTRAINT solicitudes_passwords_solicitud_id_unique 
    UNIQUE (solicitud_id)
);

-- Crear índice para búsquedas rápidas por solicitud_id
CREATE INDEX IF NOT EXISTS idx_solicitudes_passwords_solicitud_id 
  ON public.solicitudes_passwords(solicitud_id);

-- Comentarios
COMMENT ON TABLE public.solicitudes_passwords IS 'Contraseñas temporales de solicitudes pendientes de aprobación';
COMMENT ON COLUMN public.solicitudes_passwords.solicitud_id IS 'ID de la solicitud de acceso';
COMMENT ON COLUMN public.solicitudes_passwords.password_hash IS 'Contraseña hasheada con bcrypt (10 salt rounds)';

-- ==========================================
-- EJECUTAR ESTE SCRIPT EN AMBAS BASES DE DATOS:
-- 1. Supabase México (centralizado)
-- 2. Supabase Colombia (réplica)
-- ==========================================

