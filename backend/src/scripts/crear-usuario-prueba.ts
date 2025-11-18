// ==========================================
// SCRIPT TYPESCRIPT PARA CREAR USUARIO DE PRUEBA
// Ejecutar con: npx tsx backend/src/scripts/crear-usuario-prueba.ts
// ==========================================

import { supabaseAuth } from '../config/supabase-auth.js';
import { supabase } from '../config/supabase.js';
import { supabaseColombia } from '../config/supabase-colombia.js';

const EMAIL_PRUEBA = 'joss@gmail.com';
const PASSWORD_PRUEBA = 'Test1234!';
const NOMBRE_PRUEBA = 'Joss';
const APELLIDO_PRUEBA = 'Test';
const ROL_PRUEBA = 'admin_global'; // Cambiar si quieres otro rol

async function crearUsuarioPrueba() {
  try {
    console.log('🚀 Creando usuario de prueba...');
    console.log(`📧 Email: ${EMAIL_PRUEBA}`);
    console.log(`🔑 Password: ${PASSWORD_PRUEBA}`);

    // ==========================================
    // PASO 1: Crear usuario en Supabase Auth
    // ==========================================
    console.log('\n1️⃣ Creando usuario en Supabase Auth...');
    
    let auth_supabase_id: string;
    let authUser: any;

    const { data: authData, error: authError } = await supabaseAuth.auth.admin.createUser({
      email: EMAIL_PRUEBA,
      password: PASSWORD_PRUEBA,
      email_confirm: true,
      user_metadata: {
        nombre_completo: `${NOMBRE_PRUEBA} ${APELLIDO_PRUEBA}`,
        provider: 'google'
      }
    });

    if (authError || !authData.user) {
      // Si el usuario ya existe, intentar obtenerlo
      if (authError?.message?.includes('already registered')) {
        console.log('⚠️ Usuario ya existe en Supabase Auth, obteniendo...');
        const { data: existingUser } = await supabaseAuth.auth.admin.listUsers();
        const user = existingUser.users.find(u => u.email === EMAIL_PRUEBA);
        
        if (!user) {
          throw new Error('Usuario existe pero no se pudo encontrar');
        }
        
        authUser = user;
        auth_supabase_id = user.id;
        console.log('✅ Usuario encontrado:', user.id);
      } else {
        throw new Error(`Error al crear usuario en Supabase Auth: ${authError?.message}`);
      }
    } else {
      authUser = authData.user;
      auth_supabase_id = authData.user.id;
    }
    
    // Asegurar que tenemos el ID del usuario
    if (!auth_supabase_id) {
      throw new Error('No se pudo obtener el ID del usuario de Supabase Auth');
    }
    console.log('✅ Usuario creado en Supabase Auth:', auth_supabase_id);

    // ==========================================
    // PASO 2: Crear solicitud de acceso (México)
    // ==========================================
    console.log('\n2️⃣ Creando solicitud de acceso en México...');
    
    const { data: solicitud, error: solicitudError } = await supabase
      .from('solicitudes_acceso')
      .upsert({
        nombre: NOMBRE_PRUEBA,
        apellido: APELLIDO_PRUEBA,
        email: EMAIL_PRUEBA,
        mensaje: 'Usuario de prueba creado manualmente',
        estado: 'aprobado',
        auth_supabase_id: auth_supabase_id,
        aprobado_por: null, // NULL porque se crea manualmente
      }, {
        onConflict: 'email'
      })
      .select()
      .single();

    if (solicitudError) {
      console.error('❌ Error al crear solicitud:', solicitudError);
      throw solicitudError;
    }

    console.log('✅ Solicitud creada:', solicitud.id);

    // ==========================================
    // PASO 3: Crear perfil (México)
    // NOTA: email y provider están en auth.users, NO en perfiles
    // ==========================================
    console.log('\n3️⃣ Creando perfil en México...');
    
    const { data: perfil, error: perfilError } = await supabase
      .from('perfiles')
      .upsert({
        id: auth_supabase_id, // El id ES el auth_supabase_id
        nombre_completo: `${NOMBRE_PRUEBA} ${APELLIDO_PRUEBA}`,
        rol: ROL_PRUEBA,
        pais: 'mexico', // País de origen del usuario
        avatar_url: 'https://tmdiahjgbupgcdgljvaj.supabase.co/storage/v1/object/public/user-avatars/avatars/grupo_basari_logo.jpeg',
        aprobado_por: null,
        estado_sesion: 'offline',
        ultima_conexion: new Date().toISOString(),
        tiempo_activo: '0 seconds',
        acceso_finanzas: true,
      }, {
        onConflict: 'id'
      })
      .select()
      .single();

    if (perfilError) {
      console.error('❌ Error al crear perfil:', perfilError);
      throw perfilError;
    }

    console.log('✅ Perfil creado:', perfil.id);

    // ==========================================
    // PASO 4: Sincronizar en Colombia
    // ==========================================
    console.log('\n4️⃣ Sincronizando en Colombia...');
    
    try {
      // Sincronizar solicitud
      await supabaseColombia
        .from('solicitudes_acceso')
        .upsert({
          id: solicitud.id,
          nombre: NOMBRE_PRUEBA,
          apellido: APELLIDO_PRUEBA,
          email: EMAIL_PRUEBA,
          mensaje: 'Usuario de prueba creado manualmente',
          estado: 'aprobado',
          auth_supabase_id: auth_supabase_id,
          aprobado_por: null,
        }, {
          onConflict: 'email'
        });

      // Sincronizar perfil (sin email, provider, password_hash)
      await supabaseColombia
        .from('perfiles')
        .upsert({
          id: auth_supabase_id,
          nombre_completo: `${NOMBRE_PRUEBA} ${APELLIDO_PRUEBA}`,
          rol: ROL_PRUEBA,
          pais: 'mexico', // País de origen del usuario
          avatar_url: 'https://tmdiahjgbupgcdgljvaj.supabase.co/storage/v1/object/public/user-avatars/avatars/grupo_basari_logo.jpeg',
          aprobado_por: null,
          estado_sesion: 'offline',
          ultima_conexion: new Date().toISOString(),
          tiempo_activo: '0 seconds',
          acceso_finanzas: true,
        }, {
          onConflict: 'id'
        });

      console.log('✅ Datos sincronizados en Colombia');
    } catch (colError) {
      console.error('⚠️ Error al sincronizar en Colombia (no crítico):', colError);
    }

    // ==========================================
    // RESUMEN
    // ==========================================
    console.log('\n' + '='.repeat(50));
    console.log('✅ USUARIO DE PRUEBA CREADO EXITOSAMENTE');
    console.log('='.repeat(50));
    console.log(`📧 Email: ${EMAIL_PRUEBA}`);
    console.log(`🔑 Password: ${PASSWORD_PRUEBA}`);
    console.log(`🆔 Auth Supabase ID: ${auth_supabase_id}`);
    console.log(`👤 Nombre: ${NOMBRE_PRUEBA} ${APELLIDO_PRUEBA}`);
    console.log(`🎭 Rol: ${ROL_PRUEBA}`);
    console.log('='.repeat(50));
    console.log('\n💡 Ahora puedes hacer login con estas credenciales');

  } catch (error) {
    console.error('\n❌ ERROR AL CREAR USUARIO DE PRUEBA:');
    console.error(error);
    process.exit(1);
  }
}

// Ejecutar
crearUsuarioPrueba();

