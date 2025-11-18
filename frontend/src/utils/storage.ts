// ==========================================
// LOCALSTORAGE HELPERS
// Funciones para guardar/leer datos del navegador
// NO ES UN COMPONENTE VISUAL - Solo lógica de almacenamiento
// ==========================================

// Claves para LocalStorage
const STORAGE_KEYS = {
  USER_STATUS: 'user_status',
  USER_EMAIL: 'user_email',
  USER_PROVIDER: 'user_provider',
  AUTH_USER_ID: 'auth_user_id',  // ID del usuario en Supabase Auth
} as const;

// ==========================================
// FUNCIONES DE GUARDADO
// ==========================================

/**
 * Guardar datos del usuario después del registro
 * NOTA: id_auth puede estar vacío si el usuario aún no ha sido aprobado
 */
export function saveUserData(data: {
  id_auth: string;  // ID del usuario en Supabase Auth (vacío hasta que admin apruebe)
  email: string;
  provider: string;
  status: string;
}): void {
  localStorage.setItem(STORAGE_KEYS.AUTH_USER_ID, data.id_auth || '');
  localStorage.setItem(STORAGE_KEYS.USER_EMAIL, data.email);
  localStorage.setItem(STORAGE_KEYS.USER_PROVIDER, data.provider);
  localStorage.setItem(STORAGE_KEYS.USER_STATUS, data.status);
}

/**
 * Guardar solo el estado del usuario
 */
export function saveUserStatus(status: string): void {
  localStorage.setItem(STORAGE_KEYS.USER_STATUS, status);
}

// ==========================================
// FUNCIONES DE LECTURA
// ==========================================

/**
 * Obtener ID del usuario de Supabase Auth
 */
export function getAuthUserId(): string | null {
  return localStorage.getItem(STORAGE_KEYS.AUTH_USER_ID);
}

/**
 * Obtener email del usuario
 */
export function getUserEmail(): string | null {
  return localStorage.getItem(STORAGE_KEYS.USER_EMAIL);
}

/**
 * Obtener proveedor (google/microsoft)
 */
export function getUserProvider(): string | null {
  return localStorage.getItem(STORAGE_KEYS.USER_PROVIDER);
}

/**
 * Obtener estado del usuario (pending/approved/rejected)
 */
export function getUserStatus(): string | null {
  return localStorage.getItem(STORAGE_KEYS.USER_STATUS);
}

/**
 * Obtener todos los datos del usuario
 */
export function getUserData(): {
  id_auth: string | null;
  email: string | null;
  provider: string | null;
  status: string | null;
} {
  return {
    id_auth: getAuthUserId(),
    email: getUserEmail(),
    provider: getUserProvider(),
    status: getUserStatus(),
  };
}

// ==========================================
// FUNCIONES DE LIMPIEZA
// ==========================================

/**
 * Limpiar todos los datos del usuario (logout)
 */
export function clearUserData(): void {
  localStorage.removeItem(STORAGE_KEYS.AUTH_USER_ID);
  localStorage.removeItem(STORAGE_KEYS.USER_EMAIL);
  localStorage.removeItem(STORAGE_KEYS.USER_PROVIDER);
  localStorage.removeItem(STORAGE_KEYS.USER_STATUS);
}

/**
 * Verificar si hay datos de usuario guardados
 */
export function hasUserData(): boolean {
  return getAuthUserId() !== null;
}