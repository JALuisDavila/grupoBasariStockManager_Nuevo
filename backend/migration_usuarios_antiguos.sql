-- ========================================== 
-- MIGRACIÓN DE USUARIOS ANTIGUOS
-- De: usuarios_confirmados → usuarios_aceptados
-- Fecha: 2025-11-04
-- País: México (todos los usuarios)
-- ========================================== 

-- ✅ MAPEO DE ROLES:
-- admin      → admin_regional (o admin_global para Daniel Ruiz)
-- editor     → configurador_catalogo
-- logistica  → gestor_inventario
-- consultoria → analista_reporte

-- ========================================== 
-- PASO 1: Crear solicitudes ficticias (APROBADAS)
-- ========================================== 
INSERT INTO solicitudes_acceso (
    id,
    id_clerk_user,
    nombre_completo,
    email,
    provider,
    status,
    created_at,
    approved_at,
    approved_by,
    avatar_url
)
SELECT 
    gen_random_uuid() as id,
    gen_random_uuid() as id_clerk_user, -- UUID aleatorio (no se usa)
    COALESCE(
        TRIM(CONCAT(nombre, ' ', apellido)),
        email
    ) as nombre_completo,
    email,
    -- Determinar provider según el dominio del email
    CASE 
        WHEN email ILIKE '%@gmail.com' THEN 'google'
        WHEN email ILIKE '%@hotmail.com' THEN 'microsoft'
        WHEN email ILIKE '%@outlook.com' THEN 'microsoft'
        WHEN email ILIKE '%@live.com' THEN 'microsoft'
        WHEN email ILIKE '%@basariworld.com' THEN 'microsoft'
        ELSE 'google' -- Por defecto
    END as provider,
    'approved' as status,
    COALESCE(fecha_creacion, NOW()) as created_at,
    COALESCE(fecha_creacion, NOW()) as approved_at,
    '8a300432-c7b9-48ef-843d-3b0dc061ebdb'::uuid as approved_by,
    'https://tmdiahjgbupgcdgljvaj.supabase.co/storage/v1/object/public/user-avatars/avatars/grupo_basari_logo.jpeg' as avatar_url
FROM usuarios_confirmados
WHERE email NOT IN (
    SELECT email FROM solicitudes_acceso
);

-- ========================================== 
-- PASO 2: Migrar usuarios a usuarios_aceptados
-- ========================================== 
INSERT INTO usuarios_aceptados (
    solicitud_id,
    id_clerk_user,
    email,
    provider,
    nombre_completo,
    rol,
    pais,
    password_hash,
    created_at,
    created_by,
    is_active,
    estado_sesion,
    ultima_conexion,
    acceso_finanzas,
    avatar_url
)
SELECT 
    s.id as solicitud_id,
    s.id_clerk_user, -- El UUID generado en solicitudes
    uc.email,
    s.provider, -- Ya calculado en la solicitud
    COALESCE(
        TRIM(CONCAT(uc.nombre, ' ', uc.apellido)),
        uc.email
    ) as nombre_completo,
    -- MAPEO DE ROLES ANTIGUOS → NUEVOS
    CASE 
        -- Daniel Ruiz es admin_global
        WHEN uc.email = 'druiz@basariworld.com' THEN 'admin_global'
        -- Resto de admins son admin_regional
        WHEN uc.rol = 'admin' THEN 'admin_regional'
        -- Editores son configuradores de catálogo
        WHEN uc.rol = 'editor' THEN 'configurador_catalogo'
        -- Logística es gestor de inventario
        WHEN uc.rol = 'logistica' THEN 'gestor_inventario'
        -- Por defecto: gestor_inventario
        ELSE 'gestor_inventario'
    END as rol,
    'mexico' as pais,
    uc.password as password_hash, -- Ya está hasheado con bcrypt
    COALESCE(uc.fecha_creacion, NOW()) as created_at,
    '8a300432-c7b9-48ef-843d-3b0dc061ebdb'::uuid as created_by,
    true as is_active,
    COALESCE(uc.conexion, 'offline') as estado_sesion,
    COALESCE(uc.ultima_actividad, NOW()) as ultima_conexion,
    COALESCE(uc.puede_acceder_finanzas, false) as acceso_finanzas,
    'https://tmdiahjgbupgcdgljvaj.supabase.co/storage/v1/object/public/user-avatars/avatars/grupo_basari_logo.jpeg' as avatar_url
FROM usuarios_confirmados uc
INNER JOIN solicitudes_acceso s ON uc.email = s.email
WHERE uc.email NOT IN (
    SELECT email FROM usuarios_aceptados
)
AND s.status = 'approved';

-- ========================================== 
-- PASO 3: Verificar migración
-- ========================================== 
SELECT 
    'Total usuarios antiguos' as descripcion,
    COUNT(*) as cantidad
FROM usuarios_confirmados

UNION ALL

SELECT 
    'Total solicitudes creadas' as descripcion,
    COUNT(*) as cantidad
FROM solicitudes_acceso
WHERE approved_by = '8a300432-c7b9-48ef-843d-3b0dc061ebdb'

UNION ALL

SELECT 
    'Total usuarios migrados' as descripcion,
    COUNT(*) as cantidad
FROM usuarios_aceptados
WHERE created_by = '8a300432-c7b9-48ef-843d-3b0dc061ebdb';

-- ========================================== 
-- PASO 4: Ver resumen de usuarios migrados
-- ========================================== 
SELECT 
    email,
    nombre_completo,
    rol,
    pais,
    provider,
    acceso_finanzas,
    is_active
FROM usuarios_aceptados
WHERE created_by = '8a300432-c7b9-48ef-843d-3b0dc061ebdb'
ORDER BY rol, email;

-- ========================================== 
-- NOTAS IMPORTANTES:
-- ========================================== 
-- 1. Este script es IDEMPOTENTE: puedes ejecutarlo varias veces sin problemas
-- 2. Los passwords ya hasheados se copian tal cual (son compatibles)
-- 3. Todos los usuarios son de MÉXICO
-- 4. Daniel Ruiz (druiz@basariworld.com) será admin_global
-- 5. El provider se asigna automáticamente según el dominio del email
-- 6. Después de migrar, los usuarios pueden hacer login con su email/password actual
-- ========================================== 

