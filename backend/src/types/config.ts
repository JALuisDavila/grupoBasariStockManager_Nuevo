// ==========================================
// TYPES: CONFIGURACIÓN DEL SISTEMA
// ==========================================

// ==========================================
// CONFIGURACIÓN GLOBAL (por país)
// ==========================================

export interface ConfigGlobal {
  id_config: number;
  limite_movimientos_pendientes: number;
  activar_notificaciones_globales: boolean;
  tiempo_revision_recordatorios: number; // minutos
  hora_resumen_diario: string; // formato HH:MM
  notificar_stock_bajo_globalmente: boolean;
  enviar_correos_automaticos: boolean;
  created_at: string;
  updated_at: string;
}

export interface UpdateConfigGlobalData {
  limite_movimientos_pendientes?: number;
  activar_notificaciones_globales?: boolean;
  tiempo_revision_recordatorios?: number;
  hora_resumen_diario?: string;
  notificar_stock_bajo_globalmente?: boolean;
  enviar_correos_automaticos?: boolean;
}

// ==========================================
// CONFIGURACIÓN DE USUARIO (personal)
// ==========================================

export interface ConfigUsuario {
  id_config_usuario: number;
  id_usuario: string; // UUID
  modo_oscuro: boolean;
  pagina_inicio_preferida: string;
  activar_notificaciones: boolean;
  desactivar_alertas_stock_bajo: boolean;
  desactivar_recordatorios_pendientes: boolean;
  desactivar_resumen_diario: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateConfigUsuarioData {
  id_usuario: string; // UUID
  modo_oscuro?: boolean;
  pagina_inicio_preferida?: string;
  activar_notificaciones?: boolean;
  desactivar_alertas_stock_bajo?: boolean;
  desactivar_recordatorios_pendientes?: boolean;
  desactivar_resumen_diario?: boolean;
}

export interface UpdateConfigUsuarioData {
  modo_oscuro?: boolean;
  pagina_inicio_preferida?: string;
  activar_notificaciones?: boolean;
  desactivar_alertas_stock_bajo?: boolean;
  desactivar_recordatorios_pendientes?: boolean;
  desactivar_resumen_diario?: boolean;
}

// ==========================================
// PÁGINAS DISPONIBLES PARA INICIO
// ==========================================

export type PaginaInicio = 
  | 'dashboard'
  | 'productos'
  | 'categorias'
  | 'proveedores'
  | 'inventario'
  | 'movimientos'
  | 'cajas'
  | 'finanzas'
  | 'reportes';

export const PAGINAS_INICIO: { value: PaginaInicio; label: string }[] = [
  { value: 'dashboard', label: '🏠 Dashboard' },
  { value: 'productos', label: '📦 Productos' },
  { value: 'categorias', label: '📂 Categorías' },
  { value: 'proveedores', label: '🏢 Proveedores' },
  { value: 'inventario', label: '📊 Inventario' },
  { value: 'movimientos', label: '📋 Movimientos' },
  { value: 'cajas', label: '📦 Cajas' },
  { value: 'finanzas', label: '💰 Finanzas' },
  { value: 'reportes', label: '📈 Reportes' }
];

