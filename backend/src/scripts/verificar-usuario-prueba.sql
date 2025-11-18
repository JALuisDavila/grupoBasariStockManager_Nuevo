-- ==========================================
-- SCRIPT PARA VERIFICAR USUARIO DE PRUEBA
-- Verifica si el usuario joss@gmail.com tiene perfil en perfiles
-- ==========================================

-- 1. Verificar si existe en auth.users
SELECT 
  id,
  email,
  created_at,
  user_metadata
FROM auth.users
WHERE email = 'joss@gmail.com';

-- 2. Verificar si existe en solicitudes_acceso
SELECT 
  id,
  nombre,
  apellido,
  email,
  estado,
  auth_supabase_id,
  aprobado_por,
  created_at
FROM public.solicitudes_acceso
WHERE email = 'joss@gmail.com';

-- 3. Verificar si existe en perfiles
SELECT 
  id,
  nombre_completo,
  rol,
  pais,
  estado_sesion,
  aprobado_por,
  created_at
FROM public.perfiles
WHERE id IN (
  SELECT id FROM auth.users WHERE email = 'joss@gmail.com'
);

-- 4. Si el usuario existe en auth.users pero NO en perfiles, crear el perfil
-- (Ejecutar solo si el paso 3 no devuelve resultados)
DO $$
DECLARE
  auth_user_id UUID;
  solicitud_record RECORD;
BEGIN
  -- Obtener ID del usuario en auth.users
  SELECT id INTO auth_user_id
  FROM auth.users
  WHERE email = 'joss@gmail.com'
  LIMIT 1;

  IF auth_user_id IS NULL THEN
    RAISE NOTICE '❌ Usuario joss@gmail.com NO existe en auth.users';
    RAISE NOTICE '💡 Ejecuta primero el script crear-usuario-prueba.ts';
    RETURN;
  END IF;

  RAISE NOTICE '✅ Usuario encontrado en auth.users: %', auth_user_id;

  -- Verificar si ya tiene perfil
  IF EXISTS (SELECT 1 FROM public.perfiles WHERE id = auth_user_id) THEN
    RAISE NOTICE '✅ Usuario ya tiene perfil en perfiles';
    RETURN;
  END IF;

  RAISE NOTICE '⚠️ Usuario NO tiene perfil. Creando perfil...';

  -- Obtener datos de la solicitud si existe
  SELECT * INTO solicitud_record
  FROM public.solicitudes_acceso
  WHERE email = 'joss@gmail.com'
  LIMIT 1;

  -- Crear perfil
  INSERT INTO public.perfiles (
    id,
    nombre_completo,
    rol,
    pais,
    avatar_url,
    aprobado_por,
    estado_sesion,
    ultima_conexion,
    tiempo_activo,
    acceso_finanzas,
    created_at,
    updated_at
  ) VALUES (
    auth_user_id,
    COALESCE(solicitud_record.nombre || ' ' || solicitud_record.apellido, 'Joss Test'),
    'admin_global',
    'mexico',
    'https://tmdiahjgbupgcdgljvaj.supabase.co/storage/v1/object/public/user-avatars/avatars/grupo_basari_logo.jpeg',
    NULL,
    'offline',
    NOW(),
    '00:00:00',
    true,
    NOW(),
    NOW()
  );

  RAISE NOTICE '✅ Perfil creado exitosamente para usuario: %', auth_user_id;

END $$;

-- 5. Verificar nuevamente después de crear
SELECT 
  p.id,
  p.nombre_completo,
  p.rol,
  p.pais,
  u.email,
  u.created_at as auth_created_at,
  p.created_at as perfil_created_at
FROM public.perfiles p
JOIN auth.users u ON u.id = p.id
WHERE u.email = 'joss@gmail.com';

