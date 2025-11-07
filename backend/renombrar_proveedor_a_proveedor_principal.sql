-- ==========================================
-- MIGRACIÓN: Renombrar id_proveedor a id_proveedor_principal
-- Debe ejecutarse en MÉXICO y COLOMBIA
-- ==========================================

-- 1. Renombrar la columna en la tabla productos
ALTER TABLE productos 
RENAME COLUMN id_proveedor TO id_proveedor_principal;

-- 2. Actualizar el índice (si existe)
-- Primero eliminar el índice viejo
DROP INDEX IF EXISTS idx_productos_proveedor;

-- Crear el nuevo índice con el nombre actualizado
CREATE INDEX IF NOT EXISTS idx_productos_proveedor_principal 
ON productos(id_proveedor_principal);

-- 3. Verificar que el constraint de foreign key sigue funcionando
-- La foreign key debería seguir funcionando automáticamente después del rename
-- Pero por si acaso, podemos verificarla:

-- Verificar constraints existentes:
-- SELECT conname, contype 
-- FROM pg_constraint 
-- WHERE conrelid = 'productos'::regclass 
-- AND contype = 'f';

-- Si la foreign key no funciona correctamente, descomentar estas líneas:
-- ALTER TABLE productos 
-- DROP CONSTRAINT IF EXISTS productos_id_proveedor_fkey;

-- ALTER TABLE productos 
-- ADD CONSTRAINT productos_id_proveedor_principal_fkey 
-- FOREIGN KEY (id_proveedor_principal) 
-- REFERENCES proveedores(id_proveedor) 
-- ON DELETE RESTRICT;

-- ==========================================
-- NOTAS:
-- ==========================================
-- 1. Esta migración renombra la columna id_proveedor a id_proveedor_principal
-- 2. El campo id_proveedor_principal representa el proveedor base/principal del producto
-- 3. Los proveedores adicionales se manejan en la tabla productos_proveedores
-- 4. No se pierden datos en esta migración, solo se renombra la columna
-- ==========================================

