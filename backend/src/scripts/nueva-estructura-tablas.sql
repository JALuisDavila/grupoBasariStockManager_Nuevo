-- ==========================================
-- NUEVA ESTRUCTURA DE TABLAS PARA SUPABASE AUTH
-- Ejecutar en Supabase MÉXICO (donde están los usuarios)
-- ==========================================

-- ==========================================
-- TABLA: solicitudes_acceso
-- Solo guarda solicitudes, NO crea usuarios en Supabase Auth
-- ==========================================

CREATE TABLE IF NOT EXISTS public.solicitudes_acceso (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  apellido TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  mensaje TEXT,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobado', 'rechazado')),
  auth_supabase_id UUID NULL, -- Se asigna cuando admin aprueba
  aprobado_por UUID NULL, -- ID del admin que aprobó (referencia a perfiles.id)
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_solicitudes_estado ON public.solicitudes_acceso(estado);
CREATE INDEX IF NOT EXISTS idx_solicitudes_email ON public.solicitudes_acceso(email);
CREATE INDEX IF NOT EXISTS idx_solicitudes_created_at ON public.solicitudes_acceso(created_at);

-- ==========================================
-- TABLA: perfiles
-- Referencia directa a auth.users(id) de Supabase
-- Se crea SOLO cuando admin aprueba una solicitud
-- ==========================================

CREATE TABLE IF NOT EXISTS public.perfiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre_completo TEXT,
  rol TEXT DEFAULT 'usuario_externo' CHECK (rol IN (
    'admin_global', 
    'admin_regional', 
    'gestor_inventario', 
    'aprobador', 
    'gestor_catalogo', 
    'consultor', 
    'usuario_externo'
  )),
  pais TEXT NOT NULL DEFAULT 'mexico' CHECK (pais IN ('mexico', 'colombia')),
  avatar_url TEXT,
  aprobado_por UUID REFERENCES perfiles(id) ON DELETE SET NULL,
  estado_sesion TEXT DEFAULT 'offline' CHECK (estado_sesion IN ('online', 'offline', 'idle')),
  ultima_conexion TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  tiempo_activo INTERVAL DEFAULT '00:00:00',
  acceso_finanzas BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_perfiles_rol ON public.perfiles(rol);
CREATE INDEX IF NOT EXISTS idx_perfiles_estado_sesion ON public.perfiles(estado_sesion);

-- Foreign key para aprobado_por (auto-referencia)
ALTER TABLE public.perfiles 
  ADD CONSTRAINT fk_perfiles_aprobado_por 
  FOREIGN KEY (aprobado_por) 
  REFERENCES public.perfiles(id) 
  ON DELETE SET NULL;

-- Foreign key para solicitudes_acceso.aprobado_por
ALTER TABLE public.solicitudes_acceso 
  ADD CONSTRAINT fk_solicitudes_aprobado_por 
  FOREIGN KEY (aprobado_por) 
  REFERENCES public.perfiles(id) 
  ON DELETE SET NULL;

-- ==========================================
-- FUNCIÓN: Actualizar updated_at automáticamente
-- ==========================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers para updated_at
CREATE TRIGGER update_solicitudes_updated_at
  BEFORE UPDATE ON public.solicitudes_acceso
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_perfiles_updated_at
  BEFORE UPDATE ON public.perfiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ==========================================
-- COMENTARIOS EN TABLAS
-- ==========================================

COMMENT ON TABLE public.solicitudes_acceso IS 'Solicitudes de acceso de usuarios. NO crea usuarios en Supabase Auth hasta que admin apruebe.';
COMMENT ON TABLE public.perfiles IS 'Perfiles de usuarios aprobados. Referencia directa a auth.users(id) de Supabase. Email y provider están en auth.users, NO en perfiles.';
COMMENT ON COLUMN public.solicitudes_acceso.auth_supabase_id IS 'ID del usuario en Supabase Auth. Se asigna cuando admin aprueba la solicitud.';
COMMENT ON COLUMN public.perfiles.id IS 'ID del usuario en Supabase Auth (auth.users.id). Foreign key directa.';


