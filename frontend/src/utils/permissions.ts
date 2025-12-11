// ==========================================
// SISTEMA DE PERMISOS POR ROL
// ==========================================

import type { UserRole } from '../types/auth';

// ==========================================
// PERMISOS DE NAVEGACIÓN (SIDEBAR)
// ==========================================

/**
 * ¿Puede ver el panel de admin?
 * Solo admin_global y admin_regional
 */
export function canAccessAdminPanel(rol: UserRole | undefined): boolean {
  if (!rol) return false;
  return rol === 'admin_global' || rol === 'admin_regional';
}

/**
 * ¿Es admin global?
 * Solo admin_global
 */
export function isAdminGlobal(rol: UserRole | string | undefined): boolean {
  if (!rol) return false;
  // Normalizar a minúsculas para comparación
  const normalizedRol = typeof rol === 'string' ? rol.toLowerCase().trim() : rol;
  return normalizedRol === 'admin_global';
}

/**
 * ¿Es admin regional?
 * Solo admin_regional
 */
export function isAdminRegional(rol: UserRole | string | undefined): boolean {
  if (!rol) return false;
  // Normalizar a minúsculas para comparación
  const normalizedRol = typeof rol === 'string' ? rol.toLowerCase().trim() : rol;
  return normalizedRol === 'admin_regional';
}

/**
 * ¿Puede ver el menú de Proveedores, Productos y Categorías?
 * Todos EXCEPTO visualizador_externo y aprobador_movimientos
 */
export function canAccessCatalogMenus(rol: UserRole | undefined): boolean {
  if (!rol) return false;
  return rol !== 'visualizador_externo' && rol !== 'aprobador_movimientos';
}

/**
 * ¿Puede ver el menú de Inventario?
 * Todos EXCEPTO visualizador_externo
 */
export function canAccessInventoryMenu(rol: UserRole | undefined): boolean {
  if (!rol) return false;
  return rol !== 'visualizador_externo';
}

/**
 * ¿Puede ver el menú de Movimientos?
 * Todos EXCEPTO visualizador_externo
 */
export function canAccessMovementsMenu(rol: UserRole | undefined): boolean {
  if (!rol) return false;
  return rol !== 'visualizador_externo';
}

/**
 * ¿Puede ver el menú de Finanzas?
 * Ya NO se basa en el rol, sino en el campo acceso_finanzas del usuario
 * Esta función ahora recibe el objeto usuario completo
 */
export function canAccessFinanzasMenu(user: { acceso_finanzas?: boolean } | undefined): boolean {
  if (!user) return false;
  return user.acceso_finanzas === true;
}

/**
 * ¿Puede ver el menú de Reportes?
 * Solo admins y analista_reporte
 */
export function canAccessReportesMenu(rol: UserRole | undefined): boolean {
  if (!rol) return false;
  return rol === 'admin_global' || rol === 'admin_regional' || rol === 'analista_reporte';
}

/**
 * ¿Puede ver el menú de Configuración?
 * Solo admins
 */
export function canAccessConfigMenu(rol: UserRole | undefined): boolean {
  if (!rol) return false;
  return rol === 'admin_global' || rol === 'admin_regional';
}

// ==========================================
// PERMISOS DE ACCIONES
// ==========================================

/**
 * ¿Puede crear movimientos?
 * admin_global, admin_regional, gestor_inventario
 * NO: configurador_catalogo, aprobador_movimientos, analista_reporte, visualizador_externo
 */
export function canCreateMovements(rol: UserRole | undefined): boolean {
  if (!rol) return false;
  return rol === 'admin_global' || rol === 'admin_regional' || rol === 'gestor_inventario';
}

/**
 * ¿Puede editar/crear canales?
 * Solo admins
 * NO: gestor_inventario, configurador_catalogo, aprobador_movimientos, etc.
 */
export function canManageChannels(rol: UserRole | undefined): boolean {
  if (!rol) return false;
  return rol === 'admin_global' || rol === 'admin_regional';
}

/**
 * ¿Puede ver canales (pero no editarlos)?
 * Todos EXCEPTO visualizador_externo
 */
export function canViewChannels(rol: UserRole | undefined): boolean {
  if (!rol) return false;
  return rol !== 'visualizador_externo';
}

/**
 * ¿Puede aprobar/rechazar movimientos?
 * admin_global, admin_regional, aprobador_movimientos
 */
export function canApproveMovements(rol: UserRole | undefined): boolean {
  if (!rol) return false;
  return rol === 'admin_global' || rol === 'admin_regional' || rol === 'aprobador_movimientos';
}

/**
 * ¿Puede editar productos/proveedores/categorías?
 * admin_global, admin_regional, configurador_catalogo
 * NO: gestor_inventario, aprobador_movimientos, analista_reporte, visualizador_externo
 */
export function canEditCatalog(rol: UserRole | undefined): boolean {
  if (!rol) return false;
  return rol === 'admin_global' || rol === 'admin_regional' || rol === 'configurador_catalogo';
}

/**
 * ¿Puede crear productos/proveedores/categorías?
 * admin_global, admin_regional, configurador_catalogo
 * NO: gestor_inventario, aprobador_movimientos, analista_reporte, visualizador_externo
 */
export function canCreateCatalog(rol: UserRole | undefined): boolean {
  if (!rol) return false;
  return rol === 'admin_global' || rol === 'admin_regional' || rol === 'configurador_catalogo';
}

/**
 * ¿Puede eliminar productos/proveedores/categorías?
 * admin_global, admin_regional, configurador_catalogo
 * NO: gestor_inventario, aprobador_movimientos, analista_reporte, visualizador_externo
 */
export function canDeleteCatalog(rol: UserRole | undefined): boolean {
  if (!rol) return false;
  return rol === 'admin_global' || rol === 'admin_regional' || rol === 'configurador_catalogo';
}

/**
 * ¿Puede ver el menú de Cajas?
 * Todos EXCEPTO visualizador_externo y configurador_catalogo
 */
export function canAccessCajasMenu(rol: UserRole | undefined): boolean {
  if (!rol) return false;
  return rol !== 'visualizador_externo' && rol !== 'configurador_catalogo';
}

/**
 * ¿Puede gestionar cajas (editar código de caja)?
 * Solo admins (global/regional) y gestor_inventario
 */
export function canManageBoxes(rol: UserRole | undefined): boolean {
  if (!rol) return false;
  return rol === 'admin_global' || rol === 'admin_regional' || rol === 'gestor_inventario';
}

/**
 * ¿Puede hacer traslados de bodegas?
 * Admins y gestor_inventario
 */
export function canCreateTraslados(rol: UserRole | undefined): boolean {
  if (!rol) return false;
  return rol === 'admin_global' || rol === 'admin_regional' || rol === 'gestor_inventario';
}

/**
 * ¿Puede hacer ajustes?
 * Admins y gestor_inventario
 */
export function canCreateAjustes(rol: UserRole | undefined): boolean {
  if (!rol) return false;
  return rol === 'admin_global' || rol === 'admin_regional' || rol === 'gestor_inventario';
}

