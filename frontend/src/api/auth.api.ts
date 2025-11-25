import { apiClient } from './client';

// ==========================================
// API DE AUTENTICACIÓN
// Funciones para llamar al backend (NO lógica de negocio)
// ==========================================

// Tipos de respuesta del backend
interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}

interface RegisterResponse {
  id: string;
  estado: 'pendiente' | 'aprobado' | 'rechazado';
}

interface SolicitudData {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  mensaje: string | null;
  estado: 'pendiente' | 'aprobado' | 'rechazado';
  auth_supabase_id: string | null;  // UUID del usuario en Supabase Auth (NULL hasta que admin apruebe)
  aprobado_por: string | null;
  created_at: string;
  updated_at: string;
}

interface UsuarioAceptado {
  id: string;
  solicitud_id: string;
  id_auth: string;  // UUID del usuario en Supabase Auth
  email: string;
  provider: string;
  nombre_completo: string;
  rol: string; // Puede ser cualquiera de los roles del sistema
  pais: 'mexico' | 'colombia';
  created_at: string;
  created_by: string;
  is_active: boolean;
  estado_sesion: 'online' | 'offline' | 'idle' | 'offline_inactividad';
  ultima_conexion: string;
  tiempo_activo: string;
  acceso_finanzas?: boolean; // Campo opcional para compatibilidad
}

interface LoginSession {
  access_token: string;
  refresh_token: string;
  expires_in?: number;
  token_type?: string;
}

interface LoginResponse {
  usuario: UsuarioAceptado;
  session?: LoginSession;
}

// ==========================================
// FUNCIONES DE API
// ==========================================

/**
 * Registrar nueva solicitud de acceso
 * NO crea usuario en Supabase Auth todavía, solo guarda la solicitud
 * @param nombre - Nombre del usuario
 * @param apellido - Apellido del usuario
 * @param email - Email del usuario
 * @param mensaje - Mensaje opcional del usuario
 */
export async function registerUser(
  nombre: string,
  apellido: string,
  email: string,
  mensaje?: string | null
): Promise<ApiResponse<RegisterResponse>> {
  // El interceptor retorna directamente response.data
  const response = await apiClient.post('/auth/register', {
    nombre,
    apellido,
    email,
    mensaje: mensaje || null,
  });
  return response as unknown as ApiResponse<RegisterResponse>;
}

/**
 * Verificar estado de solicitud de un usuario por email
 * @param email - Email del usuario
 */
export async function checkUserStatus(
  email: string
): Promise<ApiResponse<SolicitudData | null>> {
  // El interceptor retorna directamente response.data
  const response = await apiClient.post('/auth/check-status', {
    email,
  });
  return response as unknown as ApiResponse<SolicitudData | null>;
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
  const response = await apiClient.post('/user/login', {
    email,
    password,
  });
  return response as unknown as ApiResponse<LoginResponse>;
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
  const response = await apiClient.get('/admin/pending-requests', {
    headers: {
      'x-user-email': adminEmail
    }
  });
  return response as unknown as ApiResponse<SolicitudData[]>;
}

interface ApproveUserResponse {
  usuario: UsuarioAceptado;
}

/**
 * Aprobar una solicitud y crear usuario
 * @param data - Datos del usuario a aprobar
 */
export async function approveUserRequest(data: {
  solicitud_id: string;
  nombre_completo: string;
  rol: 'admin_global' | 'admin_regional' | 'gestor_inventario' | 'aprobador' | 'gestor_catalogo' | 'consultor' | 'usuario_externo';
  pais: 'mexico' | 'colombia';
  password: string;
  acceso_finanzas?: boolean;
  adminEmail: string;
}): Promise<ApiResponse<ApproveUserResponse>> {
  const response = await apiClient.post('/admin/approve-user', data);
  return response as unknown as ApiResponse<ApproveUserResponse>;
}

interface RejectUserResponse {
  solicitud: SolicitudData;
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
): Promise<ApiResponse<RejectUserResponse>> {
  const response = await apiClient.post('/admin/reject-user', {
    solicitud_id,
    reason,
    adminEmail
  });
  return response as unknown as ApiResponse<RejectUserResponse>;
}

/**
 * Obtener usuarios confirmados (solo admin)
 * @param adminEmail - Email del admin que hace la consulta
 */
export async function getConfirmedUsers(
  adminEmail: string
): Promise<ApiResponse<UsuarioAceptado[]>> {
  const response = await apiClient.get('/admin/confirmed-users', {
    headers: {
      'x-user-email': adminEmail
    }
  });
  return response as unknown as ApiResponse<UsuarioAceptado[]>;
}