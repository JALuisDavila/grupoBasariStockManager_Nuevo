-- ============================================================
-- INSERTAR CANALES PARA BASARI COLOMBIA
-- ============================================================

-- Descripción: Este script inserta los canales de venta
-- específicos para las operaciones en Colombia.

-- Tipos de canal:
-- - 'marketplace': Plataformas de venta online
-- - 'tienda_propia': Ventas directas/personales
-- - 'distribuidor': Distribución a otras empresas/países

-- ============================================================
-- INSERTAR CANALES
-- ============================================================

INSERT INTO canales (nombre, tipo, activo, configuracion) VALUES
  ('ML Colombia', 'marketplace', true, '{"pais": "colombia", "plataforma": "mercado_libre"}'),
  ('Personal', 'tienda_propia', true, '{"tipo": "venta_directa"}'),
  ('Linio', 'marketplace', true, '{"pais": "colombia", "plataforma": "linio"}'),
  ('Éxito', 'marketplace', true, '{"pais": "colombia", "plataforma": "exito"}'),
  ('Rappi', 'marketplace', true, '{"pais": "colombia", "plataforma": "rappi"}'),
  ('Falabella', 'marketplace', true, '{"pais": "colombia", "plataforma": "falabella"}'),
  ('MEX Salida para México', 'distribuidor', true, '{"destino": "mexico", "tipo": "envio_internacional"}')
ON CONFLICT (nombre) DO NOTHING;

-- ============================================================
-- VERIFICACIÓN
-- ============================================================

-- Ver todos los canales insertados
SELECT 
  id_canal,
  nombre,
  tipo,
  activo,
  configuracion,
  created_at
FROM canales
ORDER BY 
  CASE tipo
    WHEN 'tienda_propia' THEN 1
    WHEN 'marketplace' THEN 2
    WHEN 'distribuidor' THEN 3
  END,
  nombre;

-- Contar canales por tipo
SELECT 
  tipo,
  COUNT(*) as total,
  COUNT(CASE WHEN activo THEN 1 END) as activos
FROM canales
GROUP BY tipo
ORDER BY tipo;

-- ============================================================
-- NOTAS:
-- ============================================================
-- - 'ML Colombia': Mercado Libre Colombia
-- - 'Personal': Ventas directas a clientes
-- - 'Linio': Marketplace Linio
-- - 'Éxito': Cadena de tiendas Éxito
-- - 'Rappi': Plataforma de delivery Rappi
-- - 'Falabella': Cadena de tiendas Falabella
-- - 'MEX Salida para México': Canal para envíos a México
--
-- Todos los canales se crean como ACTIVOS por defecto
-- El campo configuracion (JSONB) puede usarse para metadatos adicionales
-- ============================================================

