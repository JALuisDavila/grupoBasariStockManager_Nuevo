import { apiClient } from './client';

// ==========================================
// API DE AUTENTICACIÓN
// Funciones para llamar al backend (NO lógica de negocio)
// ==========================================

// Tipos de respuesta del backend
interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}

interface RegisterResponse {
  id: string;
  status: 'pending' | 'approved' | 'rejected';
}

interface SolicitudData {
  id: string;
  id_clerk_user: string;
  email: string;
  provider: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  approved_by: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  reason: string | null;
}

interface UsuarioAceptado {
  id: string;
  solicitud_id: string;
  id_clerk_user: string;
  email: string;
  provider: string;
  nombre_completo: string;
  rol: string; // Puede ser cualquiera de los roles del sistema
  pais: 'mexico' | 'colombia';
  created_at: string;
  created_by: string;
  is_active: boolean;
  estado_sesion: 'online' | 'offline' | 'idle';
  ultima_conexion: string;
  tiempo_activo: string;
  acceso_finanzas?: boolean; // Campo opcional para compatibilidad
}

interface LoginResponse {
  usuario: UsuarioAceptado;
}

// ==========================================
// FUNCIONES DE API
// ==========================================

/**
 * Registrar nueva solicitud de acceso
 * @param clerkUserId - ID aleatorio (no se usa realmente)
 * @param nombreCompleto - Nombre completo del usuario
 * @param email - Email del usuario
 * @param provider - Proveedor (se determina automáticamente del dominio)
 */
export async function registerUser(
  clerkUserId: string,
  nombreCompleto: string,
  email: string,
  provider: 'google' | 'microsoft'
): Promise<ApiResponse<RegisterResponse>> {
  try {
    // El interceptor retorna directamente response.data
    const response = await apiClient.post('/auth/register', {
      clerkUserId,
      nombreCompleto,
      email,
      provider,
    });
    return response as unknown as ApiResponse<RegisterResponse>;
  } catch (error: any) {
    // El interceptor ya formateó el error
    throw error;
  }
}

/**
 * Verificar estado de solicitud de un usuario
 * @param clerkUserId - ID del usuario en Clerk
 */
export async function checkUserStatus(
  clerkUserId: string
): Promise<ApiResponse<SolicitudData | null>> {
  try {
    // El interceptor retorna directamente response.data
    const response = await apiClient.post('/auth/check-status', {
      clerkUserId,
    });
    return response as unknown as ApiResponse<SolicitudData | null>;
  } catch (error: any) {
    throw error;
  }
}

/**
 * Login con email y contraseña
 * @param email - Email del usuario
 * @param password - Contraseña del usuario
 */
export async function loginUser(
  email: string,
  password: string
): Promise<ApiResponse<LoginResponse>> {
  try {
    const response = await apiClient.post('/user/login', {
      email,
      password,
    });
    return response as unknown as ApiResponse<LoginResponse>;
  } catch (error: any) {
    throw error;
  }
}

// ==========================================
// FUNCIONES DE ADMINISTRACIÓN
// ==========================================

/**
 * Obtener todas las solicitudes pendientes (solo admin)
 * @param adminEmail - Email del admin que hace la consulta
 */
export async function getPendingRequests(
  adminEmail: string
): Promise<ApiResponse<SolicitudData[]>> {
  try {
    const response = await apiClient.get('/admin/pending-requests', {
      headers: {
        'x-user-email': adminEmail
      }
    });
    return response as unknown as ApiResponse<SolicitudData[]>;
  } catch (error: any) {
    throw error;
  }
}

/**
 * Aprobar una solicitud y crear usuario
 * @param data - Datos del usuario a aprobar
 */
export async function approveUserRequest(data: {
  solicitud_id: string;
  nombre_completo: string;
  rol: 'admin_global' | 'admin_regional' | 'gestor_inventario' | 'configurador_catalogo' | 'aprobador_movimientos' | 'analista_reporte' | 'visualizador_externo';
  pais: 'mexico' | 'colombia';
  password: string;
  acceso_finanzas?: boolean;
  adminEmail: string;
}): Promise<ApiResponse<any>> {
  try {
    const response = await apiClient.post('/admin/approve-user', data);
    return response as unknown as ApiResponse<any>;
  } catch (error: any) {
    throw error;
  }
}

/**
 * Rechazar una solicitud
 * @param solicitud_id - ID de la solicitud a rechazar
 * @param reason - Razón del rechazo (opcional)
 * @param adminEmail - Email del admin que rechaza
 */
export async function rejectUserRequest(
  solicitud_id: string,
  reason: string,
  adminEmail: string
): Promise<ApiResponse<any>> {
  try {
    const response = await apiClient.post('/admin/reject-user', {
      solicitud_id,
      reason,
      adminEmail
    });
    return response as unknown as ApiResponse<any>;
  } catch (error: any) {
    throw error;
  }
}

/**
 * Obtener usuarios confirmados (solo admin)
 * @param adminEmail - Email del admin que hace la consulta
 */
export async function getConfirmedUsers(
  adminEmail: string
): Promise<ApiResponse<any[]>> {
  try {
    const response = await apiClient.get('/admin/confirmed-users', {
      headers: {
        'x-user-email': adminEmail
      }
    });
    return response as unknown as ApiResponse<any[]>;
  } catch (error: any) {
    throw error;
  }
}