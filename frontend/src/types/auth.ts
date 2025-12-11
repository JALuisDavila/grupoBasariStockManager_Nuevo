// ==========================================
// TIPOS DE DATOS PARA EL FRONTEND
// ==========================================

export interface LoginForm {
    email: string;
    password: string;
}

// Proveedores detectados automáticamente por dominio de email
// Solo se aceptan: gmail.com (google), outlook.com/hotmail.com/basariworld.com (microsoft)
export type AuthProvider = 'google' | 'microsoft';

// Estados de solicitud
export type RequestStatus = 'pending' | 'approved' | 'rejected';

// Roles de usuario
export type UserRole = 'admin_global' | 'admin_regional' | 'gestor_inventario' | 'configurador_catalogo' | 'aprobador_movimientos' | 'analista_reporte' | 'visualizador_externo';

// Países disponibles
export type UserCountry = 'mexico' | 'colombia';

// Estados de sesión
// - online: Usuario activo
// - idle: Usuario inactivo pero con sesión abierta
// - offline_inactividad: Usuario en idle por más de 2 horas (no cierra sesión, solo se oculta del navbar)
// - offline: Usuario desconectado (cerró sesión, cerró pestaña/navegador, sin internet)
export type SessionStatus = 'online' | 'offline' | 'idle' | 'offline_inactividad';

// Usuario autenticado (para el contexto de autenticación)
export interface AuthenticatedUser {
  id: string;
  solicitud_id: string;
  id_auth: string;  // UUID del usuario en Supabase Auth
  email: string;
  provider: AuthProvider;
  nombre_completo: string;
  rol: UserRole;
  pais: UserCountry;
  avatar_url: string | null;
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

// Usuario aceptado (para el panel de admin)
export interface UsuarioAceptado {
  id: string;
  solicitud_id: string;
  id_auth: string;  // UUID del usuario en Supabase Auth
  email: string;
  provider: AuthProvider;
  nombre_completo: string;
  rol: UserRole;
  pais: UserCountry;
  avatar_url: string | null;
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