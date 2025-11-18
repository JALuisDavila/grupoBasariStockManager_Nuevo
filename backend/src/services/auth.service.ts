import { supabase } from '../config/supabase.js';
import { supabaseColombia } from '../config/supabase-colombia.js';
import { supabaseAuth } from '../config/supabase-auth.js';
import { detectProviderFromEmail } from '../utils/provider-detector.js';
import type {
  CreateSolicitudData,
  SolicitudAcceso,
  ApiResponse
} from '../types/index.js';

// ==========================================
// SERVICIO DE AUTENTICACIÓN
// Lógica de negocio pura - NO maneja HTTP
// ==========================================

/**
 * Registrar nueva solicitud de acceso (SIN crear usuario en Supabase Auth)
 * El usuario en Supabase Auth se crea SOLO cuando un admin aprueba la solicitud
 * 
 * Flujo:
 * 1. Validar email (solo dominios permitidos)
 * 2. Verificar si ya existe una solicitud con este email
 * 3. Guardar solicitud en BD con auth_supabase_id = NULL
 */
export async function registerUser(
  nombre: string,
  apellido: string,
  email: string,
  mensaje?: string | null
): Promise<ApiResponse<{ id: string; estado: string }>> {
  try {
    console.log('🔔 [AUTH SERVICE] Procesando registro:', { nombre, apellido, email });
    
    // 1. Validar email (detecta provider y valida dominio)
    try {
      detectProviderFromEmail(email);
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Email inválido',
        error: 'INVALID_EMAIL_DOMAIN'
      };
    }
    
    // 2. Verificar si ya existe una solicitud con este email
    const { data: existingSolicitud } = await supabase
      .from('solicitudes_acceso')
      .select('id, estado, email')
      .eq('email', email)
      .single();

    if (existingSolicitud) {
      // Si ya existe, retornar el estado actual
      return {
        success: false,
        message: `Ya tienes una solicitud ${existingSolicitud.estado === 'pendiente' ? 'pendiente' : 'registrada'}`,
        error: `SOLICITUD_${existingSolicitud.estado.toUpperCase()}`
      };
    }

    // 3. Crear la solicitud en Supabase (México - centralizado)
    // NO creamos usuario en Supabase Auth todavía
    const newSolicitud: CreateSolicitudData = {
      nombre: nombre.trim(),
      apellido: apellido.trim(),
      email: email.trim(),
      mensaje: mensaje || null
    };

    const { data, error } = await supabase
      .from('solicitudes_acceso')
      .insert(newSolicitud)
      .select('id, estado')
      .single();

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    console.log('✅ [AUTH SERVICE] Solicitud creada:', data);

    // 4. SINCRONIZAR: Replicar solicitud en Supabase Colombia
    try {
      await supabaseColombia
        .from('solicitudes_acceso')
        .insert(newSolicitud);
      
      console.log('✅ Solicitud sincronizada en Supabase Colombia');
    } catch (colError) {
      console.error('⚠️ Error al replicar solicitud en Colombia:', colError);
    }

    // 5. Retornar éxito
    return {
      success: true,
      message: 'Solicitud creada exitosamente. Espera la aprobación de un administrador.',
      data: {
        id: data.id,
        estado: data.estado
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
 * Verificar estado de solicitud de un usuario por email
 */
export async function checkUserStatus(
  email: string
): Promise<ApiResponse<SolicitudAcceso | null>> {
  try {
    const { data, error } = await supabase
      .from('solicitudes_acceso')
      .select('*')
      .eq('email', email)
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
 * Rechazar solicitud de acceso (para admins)
 */
export async function rejectSolicitud(
  solicitudId: string,
  reason?: string
): Promise<ApiResponse<void>> {
  try {
    const { error } = await supabase
      .from('solicitudes_acceso')
      .update({
        estado: 'rechazado'
      })
      .eq('id', solicitudId);

    if (error) {
      throw new Error(error.message);
    }

    // SINCRONIZAR: Actualizar en Colombia
    try {
      await supabaseColombia
        .from('solicitudes_acceso')
        .update({
          estado: 'rechazado'
        })
        .eq('id', solicitudId);
    } catch (colError) {
      console.error('⚠️ Error al actualizar solicitud en Colombia:', colError);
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
      .eq('estado', 'pendiente')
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