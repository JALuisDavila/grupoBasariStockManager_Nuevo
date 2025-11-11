-- =========================================================
-- SCRIPT: CREAR TABLAS DE CONFIGURACIÓN - BD MÉXICO
-- =========================================================
-- Este script crea AMBAS tablas:
-- 1. config_global (configuraciones del sistema para México)
-- 2. config_usuario (configuraciones personales por usuario)
-- =========================================================

-- =========================================================
-- TABLA: config_global
-- Configuraciones que afectan a todo el sistema de México
-- Solo los administradores pueden modificar
-- =========================================================

CREATE TABLE IF NOT EXISTS config_global (
  id_config SERIAL PRIMARY KEY,
  
  -- Alertas de movimientos
  limite_movimientos_pendientes INTEGER NOT NULL DEFAULT 10,
  
  -- Sistema de notificaciones
  activar_notificaciones_globales BOOLEAN NOT NULL DEFAULT true,
  tiempo_revision_recordatorios INTEGER NOT NULL DEFAULT 30, -- minutos
  
  -- Resumen diario
  hora_resumen_diario TEXT NOT NULL DEFAULT '22:00', -- formato HH:MM
  
  -- Alertas de stock
  notificar_stock_bajo_globalmente BOOLEAN NOT NULL DEFAULT true,
  
  -- Correos automáticos
  enviar_correos_automaticos BOOLEAN NOT NULL DEFAULT false,
  
  -- Auditoría
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insertar configuración por defecto
INSERT INTO config_global (
  limite_movimientos_pendientes,
  activar_notificaciones_globales,
  tiempo_revision_recordatorios,
  hora_resumen_diario,
  notificar_stock_bajo_globalmente,
  enviar_correos_automaticos
) VALUES (
  10,        -- límite de movimientos pendientes
  true,      -- notificaciones globales activadas
  30,        -- revisar cada 30 minutos
  '22:00',   -- resumen diario a las 10 PM
  true,      -- notificar stock bajo
  false      -- correos automáticos desactivados por defecto
)
ON CONFLICT DO NOTHING; -- Si ya existe un registro, no hacer nada

    -- =========================================================
    -- TABLA: config_usuario
    -- Configuraciones personales de cada usuario
    -- Cada usuario puede modificar sus propias preferencias
    -- =========================================================

CREATE TABLE IF NOT EXISTS config_usuario (
  id_config_usuario SERIAL PRIMARY KEY,
  
  -- Relación con usuario
  id_usuario UUID NOT NULL UNIQUE, -- FK a usuarios_aceptados (UUID)
  
  -- Interfaz
  modo_oscuro BOOLEAN NOT NULL DEFAULT false,
  pagina_inicio_preferida TEXT DEFAULT 'dashboard', -- dashboard, productos, inventario, movimientos, etc.
  
  -- Notificaciones personales
  activar_notificaciones BOOLEAN NOT NULL DEFAULT true,
  desactivar_alertas_stock_bajo BOOLEAN NOT NULL DEFAULT false,
  desactivar_recordatorios_pendientes BOOLEAN NOT NULL DEFAULT false,
  desactivar_resumen_diario BOOLEAN NOT NULL DEFAULT false,
  
  -- Auditoría
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Foreign Key
  CONSTRAINT fk_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios_aceptados(id) ON DELETE CASCADE
);

    -- Crear índice para búsquedas rápidas por usuario
    CREATE INDEX IF NOT EXISTS idx_config_usuario_id_usuario ON config_usuario(id_usuario);

-- =========================================================
-- COMENTARIOS EN LAS TABLAS (Documentación)
-- =========================================================

COMMENT ON TABLE config_global IS 'Configuraciones globales del sistema para México';
COMMENT ON COLUMN config_global.limite_movimientos_pendientes IS 'Cantidad de movimientos pendientes antes de generar alerta';
COMMENT ON COLUMN config_global.activar_notificaciones_globales IS 'Activa/desactiva todo el sistema de notificaciones';
COMMENT ON COLUMN config_global.tiempo_revision_recordatorios IS 'Cada cuántos minutos el sistema revisa movimientos pendientes';
COMMENT ON COLUMN config_global.hora_resumen_diario IS 'Hora a la que se envía el resumen diario (formato HH:MM)';
COMMENT ON COLUMN config_global.notificar_stock_bajo_globalmente IS 'Activa/desactiva alertas de stock bajo en todo el sistema';
COMMENT ON COLUMN config_global.enviar_correos_automaticos IS 'Determina si las notificaciones también se envían por correo';

COMMENT ON TABLE config_usuario IS 'Configuraciones personales por usuario';
COMMENT ON COLUMN config_usuario.id_usuario IS 'ID del usuario UUID (referencia a usuarios_aceptados.id)';
COMMENT ON COLUMN config_usuario.modo_oscuro IS 'Preferencia de tema oscuro (persistente por login)';
COMMENT ON COLUMN config_usuario.pagina_inicio_preferida IS 'Página que se abre al iniciar sesión';
COMMENT ON COLUMN config_usuario.activar_notificaciones IS 'Si el usuario desea recibir notificaciones';
COMMENT ON COLUMN config_usuario.desactivar_alertas_stock_bajo IS 'Desactiva alertas de stock bajo solo para este usuario';
COMMENT ON COLUMN config_usuario.desactivar_recordatorios_pendientes IS 'Desactiva recordatorios de movimientos pendientes';
COMMENT ON COLUMN config_usuario.desactivar_resumen_diario IS 'Desactiva el resumen diario para este usuario';

-- =========================================================
-- FUNCIÓN: Actualizar updated_at automáticamente
-- =========================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers para actualizar updated_at
DROP TRIGGER IF EXISTS update_config_global_updated_at ON config_global;
CREATE TRIGGER update_config_global_updated_at
  BEFORE UPDATE ON config_global
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_config_usuario_updated_at ON config_usuario;
CREATE TRIGGER update_config_usuario_updated_at
  BEFORE UPDATE ON config_usuario
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- =========================================================
-- POLÍTICAS RLS (Row Level Security) - OPCIONAL
-- =========================================================
-- Si necesitas que Supabase maneje seguridad a nivel de fila,
-- descomenta estas líneas:

-- ALTER TABLE config_global ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE config_usuario ENABLE ROW LEVEL SECURITY;

-- -- Solo admins pueden ver/modificar config_global
-- CREATE POLICY "Admins pueden ver config_global" ON config_global
--   FOR SELECT
--   USING (auth.jwt() ->> 'role' IN ('admin_global', 'admin_regional'));

-- CREATE POLICY "Admins pueden actualizar config_global" ON config_global
--   FOR UPDATE
--   USING (auth.jwt() ->> 'role' IN ('admin_global', 'admin_regional'));

-- -- Los usuarios solo pueden ver/modificar su propia configuración
-- CREATE POLICY "Usuarios pueden ver su config" ON config_usuario
--   FOR SELECT
--   USING (auth.uid()::text = id_usuario);

-- CREATE POLICY "Usuarios pueden actualizar su config" ON config_usuario
--   FOR UPDATE
--   USING (auth.uid()::text = id_usuario);

-- CREATE POLICY "Sistema puede insertar config_usuario" ON config_usuario
--   FOR INSERT
--   WITH CHECK (true);

-- =========================================================
-- VERIFICACIÓN
-- =========================================================

-- Verificar que las tablas se crearon correctamente
SELECT 
  'config_global' as tabla,
  COUNT(*) as registros
FROM config_global
UNION ALL
SELECT 
  'config_usuario' as tabla,
  COUNT(*) as registros
FROM config_usuario;

-- =========================================================
-- FIN DEL SCRIPT
-- =========================================================
-- ✅ Ejecuta este script en tu BD de MÉXICO (Supabase)
-- ✅ Verifica que se crearon ambas tablas
-- ✅ Verifica que existe 1 registro en config_global
-- =========================================================

