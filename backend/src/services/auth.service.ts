import { supabase } from '../config/supabase.js';
import { clerk } from '../config/clerk.js';
import type {
  CreateSolicitudData,
  SolicitudAcceso,
  ApiResponse,
  AuthProvider,
  RequestStatus
} from '../types/index.js';

// ==========================================
// SERVICIO DE AUTENTICACIÓN
// Lógica de negocio pura - NO maneja HTTP
// ==========================================

/**
 * Registrar nueva solicitud de acceso
 */
export async function registerUser(
  clerkUserId: string,
  email: string,
  provider: AuthProvider
): Promise<ApiResponse<{ id: string; status: RequestStatus }>> {
  try {
    // 1. Verificar que el usuario existe en Clerk
    const clerkUser = await clerk.users.getUser(clerkUserId);
    
    if (!clerkUser) {
      return {
        success: false,
        message: 'Usuario no encontrado en Clerk',
        error: 'CLERK_USER_NOT_FOUND'
      };
    }

    // 2. Verificar si ya existe una solicitud
    const { data: existingSolicitud } = await supabase
      .from('solicitudes_acceso')
      .select('id, status, email')
      .eq('id_clerk_user', clerkUserId)
      .single();

    if (existingSolicitud) {
      // Si ya existe, retornar el estado actual
      return {
        success: false,
        message: `Ya tienes una solicitud ${existingSolicitud.status === 'pending' ? 'pendiente' : 'registrada'}`,
        error: `SOLICITUD_${existingSolicitud.status.toUpperCase()}`
      };
    }

    // 3. Obtener imagen de perfil desde Clerk
    let profileImageUrl = 'https://tmdiahjgbupgcdgljvaj.supabase.co/storage/v1/object/public/user-avatars/avatars/grupo_basari_logo.jpeg'; // Imagen por defecto desde Supabase Storage
    
    try {
      if (clerkUser.imageUrl) {
        profileImageUrl = clerkUser.imageUrl;
      }
    } catch (error) {
      console.log('No se pudo obtener imagen de perfil desde Clerk, usando imagen por defecto');
    }

    // 4. Crear la solicitud en Supabase
    const newSolicitud: CreateSolicitudData = {
      id_clerk_user: clerkUserId,
      email: email,
      provider: provider,
      profile_image_url: profileImageUrl
    };

    const { data, error } = await supabase
      .from('solicitudes_acceso')
      .insert(newSolicitud)
      .select('id, status')
      .single();

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    // 4. Retornar éxito
    return {
      success: true,
      message: 'Solicitud creada exitosamente. Espera la aprobación de un administrador.',
      data: {
        id: data.id,
        status: data.status as RequestStatus
      }
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al procesar la solicitud',
      error: errorMessage
    };
  }
}

/**
 * Verificar estado de solicitud de un usuario
 */
export async function checkUserStatus(
  clerkUserId: string
): Promise<ApiResponse<SolicitudAcceso | null>> {
  try {
    const { data, error } = await supabase
      .from('solicitudes_acceso')
      .select('*')
      .eq('id_clerk_user', clerkUserId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // No se encontró ninguna solicitud
        return {
          success: true,
          message: 'No hay solicitud registrada',
          data: null
        };
      }
      throw new Error(error.message);
    }

    return {
      success: true,
      message: 'Solicitud encontrada',
      data: data as SolicitudAcceso
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al verificar estado',
      error: errorMessage
    };
  }
}

/**
 * Aprobar solicitud de acceso (para admins - implementación futura)
 */
export async function approveSolicitud(
  solicitudId: string,
  adminId: string
): Promise<ApiResponse<void>> {
  try {
    const { error } = await supabase
      .from('solicitudes_acceso')
      .update({
        status: 'approved',
        approved_by: adminId,
        approved_at: new Date().toISOString()
      })
      .eq('id', solicitudId);

    if (error) {
      throw new Error(error.message);
    }

    return {
      success: true,
      message: 'Solicitud aprobada exitosamente'
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al aprobar solicitud',
      error: errorMessage
    };
  }
}

/**
 * Rechazar solicitud de acceso (para admins - implementación futura)
 */
export async function rejectSolicitud(
  solicitudId: string,
  reason?: string
): Promise<ApiResponse<void>> {
  try {
    const { error } = await supabase
      .from('solicitudes_acceso')
      .update({
        status: 'rejected',
        rejected_at: new Date().toISOString(),
        reason: reason || 'Sin razón especificada'
      })
      .eq('id', solicitudId);

    if (error) {
      throw new Error(error.message);
    }

    return {
      success: true,
      message: 'Solicitud rechazada'
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al rechazar solicitud',
      error: errorMessage
    };
  }
}

/**
 * Obtener todas las solicitudes pendientes (para admin)
 */
export async function getPendingRequests(): Promise<ApiResponse<SolicitudAcceso[]>> {
  try {
    const { data, error } = await supabase
      .from('solicitudes_acceso')
      .select('*')
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    return {
      success: true,
      message: 'Solicitudes pendientes obtenidas exitosamente',
      data: data as SolicitudAcceso[]
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al obtener solicitudes pendientes',
      error: errorMessage
    };
  }
}