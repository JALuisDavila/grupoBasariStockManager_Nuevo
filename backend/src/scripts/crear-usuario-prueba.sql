-- ==========================================
-- SCRIPT PARA CREAR USUARIO DE PRUEBA
-- Este script crea un usuario directamente en Supabase Auth y perfiles
-- Para uso en desarrollo/testing solamente
-- ==========================================
-- 
-- IMPORTANTE: Este script debe ejecutarse en Supabase MÉXICO
-- Luego sincronizar manualmente en Colombia si es necesario
-- ==========================================

-- ==========================================
-- PASO 1: Crear usuario en Supabase Auth
-- ==========================================
-- NOTA: Esto NO se puede hacer con SQL directo
-- Debes usar la API de Supabase Auth o el dashboard
-- 
-- Opción A: Usar Supabase Dashboard
-- 1. Ve a Authentication → Users → Add User
-- 2. Email: joss@gmail.com
-- 3. Password: Test1234! (o la que quieras)
-- 4. Auto Confirm: ON
-- 5. Copia el UUID que se genera (será el auth_supabase_id)
--
-- Opción B: Usar el backend (recomendado)
-- Ejecuta este comando en Node.js/TypeScript:
-- 
-- import { supabaseAuth } from './config/supabase-auth.js';
-- const { data, error } = await supabaseAuth.auth.admin.createUser({
--   email: 'joss@gmail.com',
--   password: 'Test1234!',
--   email_confirm: true,
--   user_metadata: {
--     nombre_completo: 'Joss Test',
--     provider: 'google'
--   }
-- });
-- console.log('Usuario creado:', data.user.id); // Este es el auth_supabase_id
--
-- ==========================================
-- PASO 2: Una vez tengas el auth_supabase_id, ejecuta esto:
-- ==========================================

-- REEMPLAZA ESTE UUID CON EL QUE OBTUVISTE DEL PASO 1
-- Ejemplo: '123e4567-e89b-12d3-a456-426614174000'
DO $$
DECLARE
  auth_supabase_id UUID := 'REEMPLAZAR_CON_UUID_DE_SUPABASE_AUTH'; -- ⚠️ CAMBIAR ESTO
  admin_id UUID := 'REEMPLAZAR_CON_ID_DE_ADMIN'; -- ⚠️ O usar NULL si no hay admin aún
BEGIN
  -- Verificar que el UUID no esté vacío
  IF auth_supabase_id = 'REEMPLAZAR_CON_UUID_DE_SUPABASE_AUTH' THEN
    RAISE EXCEPTION 'Debes reemplazar auth_supabase_id con el UUID real de Supabase Auth';
  END IF;

  -- 1. Crear solicitud de acceso (para historial)
  INSERT INTO public.solicitudes_acceso (
    id,
    nombre,
    apellido,
    email,
    mensaje,
    estado,
    auth_supabase_id,
    aprobado_por,
    created_at,
    updated_at
  ) VALUES (
    gen_random_uuid(),
    'Joss',
    'Test',
    'joss@gmail.com',
    'Usuario de prueba creado manualmente',
    'aprobado',
    auth_supabase_id,
    admin_id, -- NULL si no hay admin aún
    NOW(),
    NOW()
  )
  ON CONFLICT (email) DO UPDATE
  SET 
    estado = 'aprobado',
    auth_supabase_id = auth_supabase_id,
    updated_at = NOW();

  -- 2. Crear perfil en perfiles
  -- NOTA: email y provider están en auth.users, NO en perfiles
  INSERT INTO public.perfiles (
    id, -- Este ES el auth_supabase_id (referencia directa a auth.users.id)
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
    auth_supabase_id,
    'Joss Test',
    'admin_global', -- Rol de admin para pruebas
    'mexico', -- País de origen del usuario
    'https://tmdiahjgbupgcdgljvaj.supabase.co/storage/v1/object/public/user-avatars/avatars/grupo_basari_logo.jpeg',
    admin_id, -- NULL si no hay admin aún
    'offline',
    NOW(),
    '00:00:00',
    true, -- Acceso a finanzas
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE
  SET 
    nombre_completo = 'Joss Test',
    rol = 'admin_global',
    pais = 'mexico',
    updated_at = NOW();

  RAISE NOTICE '✅ Usuario de prueba creado exitosamente';
  RAISE NOTICE '📧 Email: joss@gmail.com';
  RAISE NOTICE '🔑 Password: Test1234!';
  RAISE NOTICE '🆔 Auth Supabase ID: %', auth_supabase_id;
END $$;

-- ==========================================
-- VERIFICAR QUE SE CREÓ CORRECTAMENTE
-- ==========================================
-- NOTA: Para ver el email, consulta auth.users directamente en Supabase Dashboard
SELECT 
  p.id as auth_supabase_id,
  p.nombre_completo,
  p.rol,
  s.estado as estado_solicitud,
  s.auth_supabase_id as solicitud_auth_id,
  s.email as email_solicitud
FROM public.perfiles p
LEFT JOIN public.solicitudes_acceso s ON s.auth_supabase_id = p.id
WHERE s.email = 'joss@gmail.com';

