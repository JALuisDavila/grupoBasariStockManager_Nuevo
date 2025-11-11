-- =========================================================
-- SCRIPT: CREAR TABLA CONFIG_GLOBAL - BD COLOMBIA
-- =========================================================
-- Este script crea SOLO config_global
-- (config_usuario NO se crea aquí porque está en México)
-- =========================================================

-- =========================================================
-- TABLA: config_global
-- Configuraciones que afectan a todo el sistema de Colombia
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
-- COMENTARIOS EN LA TABLA (Documentación)
-- =========================================================

COMMENT ON TABLE config_global IS 'Configuraciones globales del sistema para Colombia';
COMMENT ON COLUMN config_global.limite_movimientos_pendientes IS 'Cantidad de movimientos pendientes antes de generar alerta';
COMMENT ON COLUMN config_global.activar_notificaciones_globales IS 'Activa/desactiva todo el sistema de notificaciones';
COMMENT ON COLUMN config_global.tiempo_revision_recordatorios IS 'Cada cuántos minutos el sistema revisa movimientos pendientes';
COMMENT ON COLUMN config_global.hora_resumen_diario IS 'Hora a la que se envía el resumen diario (formato HH:MM)';
COMMENT ON COLUMN config_global.notificar_stock_bajo_globalmente IS 'Activa/desactiva alertas de stock bajo en todo el sistema';
COMMENT ON COLUMN config_global.enviar_correos_automaticos IS 'Determina si las notificaciones también se envían por correo';

    P