-- ==========================================
-- NUEVA ESTRUCTURA DE TABLAS PARA COLOMBIA
-- Ejecutar en Supabase COLOMBIA (solo para sincronización)
-- 
-- NOTA: Colombia NO tiene Supabase Auth, solo sincroniza datos
-- ==========================================

-- ==========================================
-- TABLA: solicitudes_acceso (Colombia)
-- Misma estructura que México para sincronización
-- ==========================================

CREATE TABLE IF NOT EXISTS public.solicitudes_acceso (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  apellido TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  mensaje TEXT,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobado', 'rechazado')),
  auth_supabase_id UUID NULL, -- ID del usuario en Supabase Auth (México)
  aprobado_por UUID NULL, -- ID del admin que aprobó (referencia a perfiles.id)
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_solicitudes_estado ON public.solicitudes_acceso(estado);
CREATE INDEX IF NOT EXISTS idx_solicitudes_email ON public.solicitudes_acceso(email);
CREATE INDEX IF NOT EXISTS idx_solicitudes_created_at ON public.solicitudes_acceso(created_at);

-- ==========================================
-- TABLA: perfiles (Colombia)
-- Misma estructura que México pero SIN foreign key a auth.users
-- (Colombia no tiene Supabase Auth, solo sincroniza)
-- ==========================================

CREATE TABLE IF NOT EXISTS public.perfiles (
  id UUID PRIMARY KEY, -- NO tiene foreign key porque Colombia no tiene auth.users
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

COMMENT ON TABLE public.solicitudes_acceso IS 'Solicitudes de acceso sincronizadas desde México. Solo lectura/sincronización.';
COMMENT ON TABLE public.perfiles IS 'Perfiles de usuarios sincronizados desde México. El id es el auth_supabase_id de México. Email y provider están en auth.users (México), NO en perfiles.';
COMMENT ON COLUMN public.perfiles.id IS 'ID del usuario en Supabase Auth (México). NO es foreign key porque Colombia no tiene auth.users.';

