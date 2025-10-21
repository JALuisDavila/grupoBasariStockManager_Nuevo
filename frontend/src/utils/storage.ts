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
  CLERK_USER_ID: 'clerk_user_id',
} as const;

// ==========================================
// FUNCIONES DE GUARDADO
// ==========================================

/**
 * Guardar datos del usuario después del registro
 */
export function saveUserData(data: {
  clerkUserId: string;
  email: string;
  provider: string;
  status: string;
}): void {
  localStorage.setItem(STORAGE_KEYS.CLERK_USER_ID, data.clerkUserId);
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
 * Obtener ID del usuario de Clerk
 */
export function getClerkUserId(): string | null {
  return localStorage.getItem(STORAGE_KEYS.CLERK_USER_ID);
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
  clerkUserId: string | null;
  email: string | null;
  provider: string | null;
  status: string | null;
} {
  return {
    clerkUserId: getClerkUserId(),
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
  localStorage.removeItem(STORAGE_KEYS.CLERK_USER_ID);
  localStorage.removeItem(STORAGE_KEYS.USER_EMAIL);
  localStorage.removeItem(STORAGE_KEYS.USER_PROVIDER);
  localStorage.removeItem(STORAGE_KEYS.USER_STATUS);
}

/**
 * Verificar si hay datos de usuario guardados
 */
export function hasUserData(): boolean {
  return getClerkUserId() !== null;
}