-- ==========================================
-- LIMPIAR DATOS DE PRUEBA
-- ⚠️ EJECUTAR CON CUIDADO - ESTE SCRIPT BORRA DATOS
-- ==========================================

-- ==========================================
-- ANTES DE EJECUTAR:
-- 1. Hacer BACKUP de la base de datos
-- 2. Verificar que realmente quieres borrar TODO
-- 3. Los usuarios_aceptados NO se borrarán (son reales)
-- ==========================================

BEGIN;

-- ==========================================
-- PASO 1: Limpiar movimientos y stock
-- ==========================================

-- Borrar movimientos (se limpian primero por las FK)
DELETE FROM movimientos_items;
DELETE FROM movimientos;

-- Borrar stock (depende de productos, ubicaciones, cajas)
DELETE FROM stock;

-- ==========================================
-- PASO 2: Limpiar cajas
-- ==========================================

-- Borrar relaciones de productos en cajas
DELETE FROM cajas_productos;

-- Borrar cajas
DELETE FROM cajas;

-- ==========================================
-- PASO 3: Limpiar productos y relaciones
-- ==========================================

-- Borrar canales de productos
DELETE FROM productos_canales;

-- Borrar historial de precios
DELETE FROM historial_precios;

-- Borrar productos (esto cascadeará a sus relaciones)
DELETE FROM productos;

-- ==========================================
-- PASO 4: Limpiar catálogo
-- ==========================================

-- Borrar categorías (si no tienen productos)
-- DELETE FROM categorias; -- Comentado - quizás quieres mantener categorías

-- Borrar proveedores (si no tienen productos)
-- DELETE FROM proveedores; -- Comentado - quizás quieres mantener proveedores

-- Borrar canales (si no tienen productos)
-- DELETE FROM canales; -- Comentado - quizás quieres mantener canales

-- ==========================================
-- PASO 5: Limpiar ubicaciones
-- ==========================================

-- Borrar ubicaciones (si no tienen stock ni cajas)
-- DELETE FROM ubicaciones; -- Comentado - quizás quieres mantener ubicaciones

-- ==========================================
-- PASO 6: NO TOCAR USUARIOS
-- ==========================================

-- ❌ NO borrar usuarios_aceptados (son reales)
-- ❌ NO borrar solicitudes_acceso (histórico importante)

-- ==========================================
-- VERIFICACIÓN FINAL
-- ==========================================

SELECT 
    'Movimientos' as tabla, COUNT(*) as registros FROM movimientos
UNION ALL
SELECT 'Movimientos Items' as tabla, COUNT(*) as registros FROM movimientos_items
UNION ALL
SELECT 'Stock' as tabla, COUNT(*) as registros FROM stock
UNION ALL
SELECT 'Cajas' as tabla, COUNT(*) as registros FROM cajas
UNION ALL
SELECT 'Cajas Productos' as tabla, COUNT(*) as registros FROM cajas_productos
UNION ALL
SELECT 'Productos' as tabla, COUNT(*) as registros FROM productos
UNION ALL
SELECT 'Historial Precios' as tabla, COUNT(*) as registros FROM historial_precios
UNION ALL
SELECT 'Usuarios Aceptados' as tabla, COUNT(*) as registros FROM usuarios_aceptados;

-- ==========================================
-- Si todo está bien, ejecutar:
-- COMMIT;
-- 
-- Si algo salió mal, ejecutar:
-- ROLLBACK;
-- ==========================================

-- Por seguridad, el script NO hace commit automático
-- Debes revisar los resultados y hacer COMMIT manualmente
ROLLBACK; -- Cambiar a COMMIT cuando estés seguro

-- ==========================================
-- DESPUÉS DE LIMPIAR:
-- ==========================================

-- 1. Reiniciar secuencias (IDs autoincrementales)
ALTER SEQUENCE movimientos_id_movimiento_seq RESTART WITH 1;
ALTER SEQUENCE productos_id_producto_seq RESTART WITH 1;
ALTER SEQUENCE cajas_id_caja_seq RESTART WITH 1;
ALTER SEQUENCE stock_id_stock_seq RESTART WITH 1;

-- 2. Verificar que las tablas están vacías
SELECT 'Productos' as tabla, COUNT(*) as total FROM productos;
SELECT 'Stock' as tabla, COUNT(*) as total FROM stock;
SELECT 'Movimientos' as tabla, COUNT(*) as total FROM movimientos;

-- ==========================================
-- NOTAS IMPORTANTES:
-- ==========================================
-- 
-- ✅ Este script ES seguro porque:
--    - Usa BEGIN/ROLLBACK por defecto
--    - NO toca usuarios
--    - NO toca catálogo (categorías, proveedores, canales)
--    - Muestra verificación antes de confirmar
--
-- ⚠️ CUIDADO:
--    - Haz BACKUP antes de ejecutar
--    - Lee el resultado de la verificación
--    - Solo cambia ROLLBACK a COMMIT si estás seguro
--
-- 📋 ORDEN DE EJECUCIÓN:
--    1. Backup de BD
--    2. Ejecutar este script
--    3. Ver resultados de SELECT
--    4. Si todo OK → Cambiar ROLLBACK a COMMIT
--    5. Reiniciar secuencias
--
-- ==========================================

