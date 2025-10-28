// ==========================================
// TIPOS DE DATOS PARA EL FRONTEND
// ==========================================

export interface LoginForm {
    email: string;
    password: string;
}

// Proveedores OAuth2 permitidos
export type AuthProvider = 'google' | 'microsoft';

// Estados de solicitud
export type RequestStatus = 'pending' | 'approved' | 'rejected';

// Roles de usuario
export type UserRole = 'admin_global' | 'admin_regional' | 'gestor_inventario' | 'configurador_catalogo' | 'aprobador_movimientos' | 'analista_reporte' | 'visualizador_externo';

// Países disponibles
export type UserCountry = 'mexico' | 'colombia';

// Estados de sesión
export type SessionStatus = 'online' | 'offline' | 'idle';

// Usuario autenticado (para el contexto de autenticación)
export interface AuthenticatedUser {
  id: string;
  solicitud_id: string;
  id_clerk_user: string;
  email: string;
  provider: AuthProvider;
  nombre_completo: string;
  rol: UserRole;
  pais: UserCountry;
  profile_image_url: string | null;
  created_at: string;
  created_by: string;
  is_active: boolean;
  estado_sesion: SessionStatus;
  ultima_conexion: string;
  tiempo_activo: string;
  acceso_finanzas: boolean; // Permiso independiente para acceder al módulo de Finanzas
}

// Datos de solicitud
export interface SolicitudData {
  id: string;
  id_clerk_user: string;
  email: string;
  provider: AuthProvider;
  status: RequestStatus;
  profile_image_url: string | null;
  created_at: string;
  approved_by: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  reason: string | null;
}

// Usuario aceptado (para el panel de admin)
export interface UsuarioAceptado {
  id: string;
  solicitud_id: string;
  id_clerk_user: string;
  email: string;
  provider: AuthProvider;
  nombre_completo: string;
  rol: UserRole;
  pais: UserCountry;
  profile_image_url: string | null;
  created_at: string;
  created_by: string;
  is_active: boolean;
  estado_sesion: SessionStatus;
  ultima_conexion: string;
  tiempo_activo: string;
  acceso_finanzas: boolean; // Permiso independiente para acceder al módulo de Finanzas
}

// Respuesta de login
export interface LoginResponse {
  success: boolean;
  message: string;
  data?: {
    usuario: AuthenticatedUser;
  };
}

// Respuesta genérica de la API
export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}