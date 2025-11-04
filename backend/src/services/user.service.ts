import { supabase } from '../config/supabase.js';
import { supabaseColombia } from '../config/supabase-colombia.js';
import type {
  CreateUsuarioAceptadoData,
  UsuarioAceptado,
  ApiResponse,
  LoginRequestBody,
  LoginResponse,
  UpdateSessionData,
  SessionStatus,
  UserRole,
  UserCountry
} from '../types/index.js';

// Importar bcryptjs (compatible con ES modules y TypeScript)
import bcrypt from 'bcryptjs';

// ==========================================
// SERVICIO DE USUARIOS ACEPTADOS
// Lógica de negocio para usuarios autenticados
// ==========================================

/**
 * Crear nuevo usuario aceptado (solo admins)
 */
export async function createAcceptedUser(
  adminId: string,
  userData: CreateUsuarioAceptadoData
): Promise<ApiResponse<UsuarioAceptado>> {
  try {
    // 1. Verificar que la solicitud existe y está pending
    const { data: solicitud, error: solicitudError } = await supabase
      .from('solicitudes_acceso')
      .select('*')
      .eq('id', userData.solicitud_id)
      .eq('status', 'pending')
      .single();

    if (solicitudError || !solicitud) {
      return {
        success: false,
        message: 'Solicitud no encontrada o ya procesada',
        error: 'SOLICITUD_NOT_FOUND'
      };
    }

    // 2. Verificar que no existe ya un usuario aceptado para esta solicitud
    const { data: existingUser } = await supabase
      .from('usuarios_aceptados')
      .select('id')
      .eq('solicitud_id', userData.solicitud_id)
      .single();

    if (existingUser) {
      return {
        success: false,
        message: 'Ya existe un usuario aceptado para esta solicitud',
        error: 'USER_ALREADY_EXISTS'
      };
    }

    // 3. Encriptar contraseña
    const saltRounds = 12;
    const passwordHash = await bcrypt.hash(userData.password, saltRounds);

    // 4. Crear usuario aceptado
    const newUser = {
      solicitud_id: userData.solicitud_id,
      id_clerk_user: solicitud.id_clerk_user,
      email: solicitud.email,
      provider: solicitud.provider,
      nombre_completo: userData.nombre_completo,
      rol: userData.rol,
      pais: userData.pais,
      password_hash: passwordHash,
      avatar_url: solicitud.avatar_url || 'https://tmdiahjgbupgcdgljvaj.supabase.co/storage/v1/object/public/user-avatars/avatars/grupo_basari_logo.jpeg',
      created_by: adminId,
      estado_sesion: 'offline' as SessionStatus,
      ultima_conexion: new Date().toISOString(),
      tiempo_activo: '0 seconds',
      acceso_finanzas: userData.acceso_finanzas || false // Permiso para Finanzas (por defecto false)
    };

    const { data, error } = await supabase
      .from('usuarios_aceptados')
      .insert(newUser)
      .select()
      .single();

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    // SINCRONIZAR: Replicar usuario en Supabase Colombia
    try {
      await supabaseColombia
        .from('usuarios_aceptados')
        .insert(newUser);
      console.log('✅ Usuario sincronizado en supabase Colombia');
    } catch (colError) {
      console.error('⚠️ Error al replicar usuario en supabase Colombia:', colError);
    }

    // 5. Actualizar solicitud a approved
    await supabase
      .from('solicitudes_acceso')
      .update({
        status: 'approved',
        approved_by: adminId,
        approved_at: new Date().toISOString()
      })
      .eq('id', userData.solicitud_id);

      // SINCRONIZAR: Actualizar solicitud en Supabase Colombia
      try {
        await supabaseColombia
          .from('solicitudes_acceso')
          .update({
            status: 'approved',
            approved_by: adminId,
            approved_at: new Date().toISOString()
          })
          .eq('id', userData.solicitud_id); // correccion
      } catch (colError) {
        console.error('⚠️ Error al actualizar solicitud en supabase Colombia:', colError);
      }

    return {
      success: true,
      message: 'Usuario creado y solicitud aprobada exitosamente',
      data: data as UsuarioAceptado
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
 */
export async function authenticateUser(
  loginData: LoginRequestBody
): Promise<ApiResponse<{ usuario: UsuarioAceptado }>> {
  try {
    console.log('🔍 [DEBUG] Intentando login para:', loginData.email);
    
    // 1. Buscar usuario por email
    const { data: usuario, error } = await supabase
      .from('usuarios_aceptados')
      .select('*')
      .eq('email', loginData.email)
      .eq('is_active', true)
      .single();

    if (error || !usuario) {
      console.log('❌ [DEBUG] Usuario no encontrado o inactivo:', error?.message);
      return {
        success: false,
        message: 'Email o contraseña incorrectos',
        error: 'INVALID_CREDENTIALS'
      };
    }

    console.log('✅ [DEBUG] Usuario encontrado:', usuario.email, usuario.nombre_completo);
    console.log('🔍 [DEBUG] Avatar URL del usuario:', usuario.avatar_url);
    console.log('🔑 [DEBUG] Password recibida:', loginData.password);
    console.log('🔐 [DEBUG] Hash en BD:', usuario.password_hash.substring(0, 20) + '...');

    // 2. Verificar contraseña
    const isPasswordValid = await bcrypt.compare(loginData.password, usuario.password_hash);
    
    console.log('🔍 [DEBUG] ¿Contraseña válida?', isPasswordValid);
    
    if (!isPasswordValid) {
      console.log('❌ [DEBUG] Contraseña incorrecta');
      return {
        success: false,
        message: 'Email o contraseña incorrectos',
        error: 'INVALID_CREDENTIALS'
      };
    }

    // 3. Actualizar estado de sesión a online
    const { data: usuarioActualizado } = await supabase
      .from('usuarios_aceptados')
      .update({
        estado_sesion: 'online',
        ultima_conexion: new Date().toISOString()
      })
      .eq('id', usuario.id)
      .select()
      .single();

    // 4. Retornar usuario actualizado sin password_hash
    const { password_hash, ...usuarioSinPassword } = usuarioActualizado || usuario;

    return {
      success: true,
      message: 'Login exitoso',
      data: {
        usuario: usuarioSinPassword as UsuarioAceptado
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
 * Actualizar estado de sesión
 */
export async function updateSessionStatus(
  userId: string,
  sessionData: UpdateSessionData
): Promise<ApiResponse<void>> {
  try {
    console.log('🔍 [DEBUG updateSessionStatus] userId:', userId);
    console.log('🔍 [DEBUG updateSessionStatus] sessionData:', sessionData);
    
    // Remover userId del sessionData si viene en el body (no es un campo de la tabla)
    const { userId: _, ...cleanSessionData } = sessionData as any;
    
    console.log('🔍 [DEBUG updateSessionStatus] cleanSessionData:', cleanSessionData);
    
    const { data, error } = await supabase
      .from('usuarios_aceptados')
      .update(cleanSessionData)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      console.error('❌ [DEBUG updateSessionStatus] Error:', error);
      throw new Error(error.message);
    }

    console.log('✅ [DEBUG updateSessionStatus] Actualizado:', data);

    return {
      success: true,
      message: 'Estado de sesión actualizado'
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al actualizar estado de sesión',
      error: errorMessage
    };
  }
}

/**
 * Obtener usuarios activos (para admin)
 */
export async function getActiveUsers(): Promise<ApiResponse<UsuarioAceptado[]>> {
  try {
    const { data, error } = await supabase
      .from('usuarios_aceptados')
      .select('*')
      .eq('is_active', true)
      .order('ultima_conexion', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    // Remover password_hash de todos los usuarios
    const usuariosSinPassword = data.map(({ password_hash, ...usuario }) => usuario);

    return {
      success: true,
      message: 'Usuarios activos obtenidos',
      data: usuariosSinPassword as UsuarioAceptado[]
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
    pais?: UserCountry;
    acceso_finanzas?: boolean;
  }
): Promise<ApiResponse<UsuarioAceptado>> {
  try {
    const updates: any = {};

    if (updateData.rol !== undefined) updates.rol = updateData.rol;
    if (updateData.pais !== undefined) updates.pais = updateData.pais;
    if (updateData.acceso_finanzas !== undefined) updates.acceso_finanzas = updateData.acceso_finanzas;

    const { data, error } = await supabase
      .from('usuarios_aceptados')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    const { password_hash, ...usuarioSinPassword } = data;

    return {
      success: true,
      message: 'Usuario actualizado exitosamente',
      data: usuarioSinPassword as UsuarioAceptado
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
): Promise<ApiResponse<UsuarioAceptado>> {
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
      .from('usuarios_aceptados')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      console.error('❌ [DEBUG updateUserProfile] Error:', error);
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    console.log('✅ [DEBUG updateUserProfile] Usuario actualizado:', data);

    const { password_hash, ...usuarioSinPassword } = data;

    return {
      success: true,
      message: 'Perfil actualizado exitosamente',
      data: usuarioSinPassword as UsuarioAceptado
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