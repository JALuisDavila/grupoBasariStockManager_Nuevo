import { supabase } from '../config/supabase.js';
import { supabaseColombia } from '../config/supabase-colombia.js';
import { supabaseAuth } from '../config/supabase-auth.js';
import { detectProviderFromEmail } from '../utils/provider-detector.js';
import { getUserEmailFromAuth, getUserProvider } from '../utils/user-helper.js';
import type {
  CreateUsuarioAceptadoData,
  Perfil,
  PerfilCompleto,
  UsuarioAceptado,
  ApiResponse,
  LoginRequestBody,
  LoginResponse,
  UpdateSessionData,
  SessionStatus,
  UserRole,
  UserCountry,
  AuthProvider
} from '../types/index.js';

// Importar bcryptjs (compatible con ES modules y TypeScript)
// Se mantiene para compatibilidad con usuarios antiguos durante la migración
import bcrypt from 'bcryptjs';

// ==========================================
// SERVICIO DE USUARIOS ACEPTADOS
// Lógica de negocio para usuarios autenticados
// ==========================================

/**
 * Crear nuevo perfil (solo admins)
 * Flujo:
 * 1. Verificar solicitud pendiente
 * 2. Crear usuario en Supabase Auth con email y password
 * 3. Obtener auth_supabase_id del usuario creado
 * 4. Crear perfil en tabla perfiles con id = auth_supabase_id
 * 5. Actualizar solicitud con auth_supabase_id y estado = 'aprobado'
 */
export async function createAcceptedUser(
  adminId: string,
  userData: CreateUsuarioAceptadoData
): Promise<ApiResponse<Perfil>> {
  try {
    // 1. Verificar que la solicitud existe y está pendiente
    const { data: solicitud, error: solicitudError } = await supabase
      .from('solicitudes_acceso')
      .select('*')
      .eq('id', userData.solicitud_id)
      .eq('estado', 'pendiente')
      .single();

    if (solicitudError || !solicitud) {
      return {
        success: false,
        message: 'Solicitud no encontrada o ya procesada',
        error: 'SOLICITUD_NOT_FOUND'
      };
    }

    // 2. Verificar que no existe ya un perfil para esta solicitud
    if (solicitud.auth_supabase_id) {
      const { data: existingUser } = await supabase
        .from('perfiles')
        .select('id')
        .eq('id', solicitud.auth_supabase_id)
        .single();

      if (existingUser) {
        return {
          success: false,
          message: 'Ya existe un perfil para esta solicitud',
          error: 'USER_ALREADY_EXISTS'
        };
      }
    }

    // 3. Detectar provider del email
    const provider = detectProviderFromEmail(solicitud.email);

    // 4. Crear usuario en Supabase Auth con email y password
    const { data: authData, error: authError } = await supabaseAuth.auth.admin.createUser({
      email: solicitud.email,
      password: userData.password,
      email_confirm: true,
      user_metadata: {
        nombre_completo: userData.nombre_completo,
        provider: provider
      }
    });

    if (authError || !authData.user) {
      console.error('❌ [USER SERVICE] Error al crear usuario en Supabase Auth:', authError);
      return {
        success: false,
        message: 'Error al crear usuario en Supabase Auth',
        error: authError?.message || 'Error desconocido al crear usuario'
      };
    }

    const auth_supabase_id = authData.user.id;
    console.log('✅ [USER SERVICE] Usuario creado en Supabase Auth:', auth_supabase_id);

    // 5. Crear perfil en tabla perfiles (id = auth_supabase_id)
    // NOTA: email y provider están en auth.users, NO en perfiles
    const nombreCompleto = `${solicitud.nombre} ${solicitud.apellido}`.trim();
    const newPerfil = {
      id: auth_supabase_id, // El id es el auth_supabase_id (referencia directa a auth.users(id))
      nombre_completo: userData.nombre_completo || nombreCompleto,
      rol: userData.rol,
      pais: userData.pais, // País de origen del usuario (para restricciones de escritura)
      avatar_url: 'https://tmdiahjgbupgcdgljvaj.supabase.co/storage/v1/object/public/user-avatars/avatars/grupo_basari_logo.jpeg',
      aprobado_por: adminId,
      estado_sesion: 'offline' as SessionStatus,
      ultima_conexion: new Date().toISOString(),
      tiempo_activo: '0 seconds',
      acceso_finanzas: userData.acceso_finanzas || false
    };

    const { data: perfilData, error: perfilError } = await supabase
      .from('perfiles')
      .insert(newPerfil)
      .select()
      .single();

    if (perfilError) {
      // Si falla la inserción, intentar eliminar el usuario de Supabase Auth
      console.error('❌ [USER SERVICE] Error al crear perfil, eliminando usuario de Auth...');
      try {
        await supabaseAuth.auth.admin.deleteUser(auth_supabase_id);
      } catch (deleteError) {
        console.error('⚠️ [USER SERVICE] Error al eliminar usuario de Auth:', deleteError);
      }
      throw new Error(`Error en Supabase: ${perfilError.message}`);
    }

    // 7. SINCRONIZAR: Replicar perfil en Supabase Colombia
    try {
      await supabaseColombia
        .from('perfiles')
        .insert(newPerfil);
      console.log('✅ Perfil sincronizado en supabase Colombia');
    } catch (colError) {
      console.error('⚠️ Error al replicar perfil en supabase Colombia:', colError);
    }

    // 8. Actualizar solicitud con auth_supabase_id y estado = 'aprobado'
    await supabase
      .from('solicitudes_acceso')
      .update({
        estado: 'aprobado',
        auth_supabase_id: auth_supabase_id,
        aprobado_por: adminId
      })
      .eq('id', userData.solicitud_id);

    // SINCRONIZAR: Actualizar solicitud en Supabase Colombia
    try {
      await supabaseColombia
        .from('solicitudes_acceso')
        .update({
          estado: 'aprobado',
          auth_supabase_id: auth_supabase_id,
          aprobado_por: adminId
        })
        .eq('id', userData.solicitud_id);
    } catch (colError) {
      console.error('⚠️ Error al actualizar solicitud en supabase Colombia:', colError);
    }

    return {
      success: true,
      message: 'Usuario creado y solicitud aprobada exitosamente',
      data: perfilData as Perfil
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al crear usuario aceptado',
      error: errorMessage
    };
  }
}

/**
 * Autenticar usuario (login)
 * Usa Supabase Auth para autenticar y luego busca el perfil en perfiles
 */
export async function authenticateUser(
  loginData: LoginRequestBody
): Promise<ApiResponse<{ usuario: PerfilCompleto; session: any }>> {
  try {
    console.log('🔍 [DEBUG] Intentando login para:', loginData.email);
    
    // 1. Autenticar con Supabase Auth
    const { data: authData, error: authError } = await supabaseAuth.auth.signInWithPassword({
      email: loginData.email,
      password: loginData.password
    });

    if (authError || !authData.user) {
      console.log('❌ [DEBUG] Error en Supabase Auth:', authError?.message);
      return {
        success: false,
        message: 'Email o contraseña incorrectos',
        error: 'INVALID_CREDENTIALS'
      };
    }

    const id_auth = authData.user.id;
    console.log('✅ [DEBUG] Autenticación exitosa en Supabase Auth, id_auth:', id_auth);

    // 2. Buscar perfil en tabla perfiles usando id_auth (el id del perfil es el auth_supabase_id)
    const { data: usuario, error } = await supabase
      .from('perfiles')
      .select('*')
      .eq('id', id_auth)
      .single();

    if (error || !usuario) {
      console.log('❌ [DEBUG] Perfil no encontrado:', error?.message);
      return {
        success: false,
        message: 'Usuario no encontrado. Contacta al administrador.',
        error: 'USER_NOT_FOUND'
      };
    }

    console.log('✅ [DEBUG] Perfil encontrado:', authData.user.email, usuario.nombre_completo);

    // 3. Obtener email desde auth.users (no está en perfiles)
    const email = authData.user.email || '';
    
    // 4. Obtener provider desde user_metadata o solicitudes_acceso
    const providerFromMetadata = authData.user.user_metadata?.provider;
    let provider: AuthProvider = 'google'; // Default
    if (providerFromMetadata) {
      provider = providerFromMetadata as AuthProvider;
    } else {
      // Intentar obtener desde solicitudes_acceso
      const { data: solicitud } = await supabase
        .from('solicitudes_acceso')
        .select('provider')
        .eq('email', email)
        .single();
      if (solicitud?.provider) {
        provider = solicitud.provider as AuthProvider;
      }
    }

    // 5. Actualizar estado de sesión a online
    const { data: usuarioActualizado } = await supabase
      .from('perfiles')
      .update({
        estado_sesion: 'online',
        ultima_conexion: new Date().toISOString()
      })
      .eq('id', usuario.id)
      .select()
      .single();

    // 6. Retornar perfil con email y provider (desde auth.users)
    // Mapear a formato compatible con frontend (incluye campos legacy)
    const perfilCompleto: any = {
      ...(usuarioActualizado || usuario),
      email: email,
      provider: provider,
      // Campos legacy para compatibilidad con frontend
      id_auth: usuario.id, // El id ES el auth_supabase_id
      solicitud_id: '', // No disponible en perfiles, se puede obtener de solicitudes_acceso si es necesario
      created_by: usuario.aprobado_por || null, // Usar aprobado_por como created_by
      is_active: true // Asumir activo si tiene perfil
    };

    return {
      success: true,
      message: 'Login exitoso',
      data: {
        usuario: perfilCompleto as PerfilCompleto,
        // Enviar la sesión de Supabase Auth al frontend para que pueda usar RLS
        session: authData.session
      }
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al autenticar usuario',
      error: errorMessage
    };
  }
}

/**
 * Obtener usuarios activos (para admin)
 * Incluye email desde auth.users
 */
export async function getActiveUsers(): Promise<ApiResponse<PerfilCompleto[]>> {
  try {
    const { data: perfiles, error } = await supabase
      .from('perfiles')
      .select('*')
      .order('ultima_conexion', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    // Obtener emails desde auth.users para cada perfil
    const perfilesCompletos: PerfilCompleto[] = await Promise.all(
      perfiles.map(async (perfil: any) => {
        const email = await getUserEmailFromAuth(perfil.id);
        const provider = await getUserProvider(perfil.id, email || undefined);
        
        return {
          ...perfil,
          email: email || 'email@desconocido.com',
          provider: provider
        } as PerfilCompleto;
      })
    );

    return {
      success: true,
      message: 'Usuarios activos obtenidos',
      data: perfilesCompletos
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al obtener usuarios activos',
      error: errorMessage
    };
  }
}

/**
 * Actualizar datos de un usuario existente
 */
export async function updateUser(
  userId: string,
  updateData: {
    rol?: UserRole;
    acceso_finanzas?: boolean;
  }
): Promise<ApiResponse<PerfilCompleto>> {
  try {
    const updates: any = {};

    if (updateData.rol !== undefined) updates.rol = updateData.rol;
    if (updateData.acceso_finanzas !== undefined) updates.acceso_finanzas = updateData.acceso_finanzas;

    const { data, error } = await supabase
      .from('perfiles')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    // Obtener email y provider desde auth.users
    const email = await getUserEmailFromAuth(userId);
    const provider = await getUserProvider(userId, email || undefined);

    const perfilCompleto: PerfilCompleto = {
      ...data,
      email: email || 'email@desconocido.com',
      provider: provider
    };

    return {
      success: true,
      message: 'Usuario actualizado exitosamente',
      data: perfilCompleto
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al actualizar usuario',
      error: errorMessage
    };
  }
}

/**
 * Actualizar perfil del usuario (nombre_completo y avatar_url)
 */
export async function updateUserProfile(
  userId: string,
  profileData: {
    nombre_completo?: string;
    avatar_url?: string;
  }
): Promise<ApiResponse<PerfilCompleto>> {
  try {
    console.log('🔍 [DEBUG updateUserProfile] userId:', userId);
    console.log('🔍 [DEBUG updateUserProfile] profileData:', profileData);

    const updates: any = {};
    
    if (profileData.nombre_completo !== undefined) {
      updates.nombre_completo = profileData.nombre_completo;
    }
    if (profileData.avatar_url !== undefined) {
      updates.avatar_url = profileData.avatar_url;
    }

    console.log('🔍 [DEBUG updateUserProfile] updates:', updates);

    const { data, error } = await supabase
      .from('perfiles')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      console.error('❌ [DEBUG updateUserProfile] Error:', error);
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    console.log('✅ [DEBUG updateUserProfile] Perfil actualizado:', data);

    // Obtener email y provider desde auth.users
    const email = await getUserEmailFromAuth(userId);
    const provider = await getUserProvider(userId, email || undefined);

    const perfilCompleto: PerfilCompleto = {
      ...data,
      email: email || 'email@desconocido.com',
      provider: provider
    };

    return {
      success: true,
      message: 'Perfil actualizado exitosamente',
      data: perfilCompleto
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    console.error('❌ [DEBUG updateUserProfile] Error catch:', error);
    return {
      success: false,
      message: 'Error al actualizar perfil',
      error: errorMessage
    };
  }
}

/**
 * Actualizar estado de sesión del usuario
 */
export async function updateSessionStatus(
  userId: string,
  updateData: UpdateSessionData
): Promise<ApiResponse<Perfil>> {
  try {
    const updates: any = {};

    if (updateData.estado_sesion !== undefined) {
      updates.estado_sesion = updateData.estado_sesion;
    }
    if (updateData.ultima_conexion !== undefined) {
      updates.ultima_conexion = updateData.ultima_conexion;
    }
    if (updateData.tiempo_activo !== undefined) {
      updates.tiempo_activo = updateData.tiempo_activo;
    }

    const { data, error } = await supabase
      .from('perfiles')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      console.error('❌ [updateSessionStatus] Error:', error);
      throw new Error(error.message);
    }

    return {
      success: true,
      message: 'Estado de sesión actualizado',
      data: data as Perfil
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    console.error('❌ [updateSessionStatus] Error catch:', error);
    return {
      success: false,
      message: 'Error al actualizar estado de sesión',
      error: errorMessage
    };
  }
}