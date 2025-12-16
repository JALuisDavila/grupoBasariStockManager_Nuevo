// ==========================================
// API CLIENT: MOVIMIENTOS DE INVENTARIO
// ==========================================
import { apiClient } from './client';

// ==========================================
// TYPES & INTERFACES
// ==========================================

export type TipoMovimiento = 
  | 'ingreso_mercancia'
  | 'ventas'
  | 'devolucion'
  | 'salida_full'
  | 'retiro_full'
  | 'salida_consigna'
  | 'salida_consigna_bw'
  | 'traslado_bodegas'
  | 'ajuste';

export type TipoAjuste =
  | 'liberar_productos'
  | 'meter_productos'
  | 'cambiar_tipo';

export type EstadoMovimiento = 'pendiente' | 'aprobado' | 'rechazado';

export type TipoStock = 'general' | 'reserva' | 'damaged';

// Movimiento completo (con información joined)
export interface MovimientoCompleto {
  id_movimiento: number;
  id_producto: number;
  producto_sku?: string;
  producto_descripcion?: string;
  
  // Origen
  id_ubicacion_origen: number | null;
  ubicacion_origen_nombre?: string;
  id_caja_origen: number | null;
  caja_origen_codigo?: string;
  tipo_stock_origen: TipoStock | null;
  
  // Destino
  id_ubicacion_destino: number | null;
  ubicacion_destino_nombre?: string;
  id_caja_destino: number | null;
  caja_destino_codigo?: string;
  tipo_stock_destino: TipoStock | null;
  
  // Tipo de movimiento
  tipo_movimiento: TipoMovimiento;
  tipo_ajuste: TipoAjuste | null;
  
  // Cantidad
  cantidad: number;
  
  // Referencias externas
  id_proveedor: number | null;
  proveedor_nombre?: string;
  id_canal: number | null;
  canal_nombre?: string;
  numero_envio_full: string | null;
  
  // Estado y motivo
  estado: EstadoMovimiento;
  motivo: string | null;
  
  // Auditoría
  creado_por: string;
  creado_por_email?: string;
  creado_por_nombre?: string;
  aprobado_por: string | null;
  aprobado_por_email?: string;
  aprobado_por_nombre?: string;
  fecha_creacion: string;
  fecha_aprobacion: string | null;
  
  // Relación con otros movimientos
  movimiento_cancelado_id: number | null;
}

// Item temporal para crear movimientos
export interface ItemMovimientoTemporal {
  id_producto: number;
  producto_sku: string;
  producto_descripcion: string;
  cantidad: number;
  
  // Origen (si aplica)
  id_ubicacion_origen?: number | null;
  ubicacion_origen_nombre?: string;
  id_caja_origen?: number | null;
  caja_origen_codigo?: string;
  tipo_stock_origen?: TipoStock | null;
  
  // Destino (si aplica)
  id_ubicacion_destino?: number | null;
  ubicacion_destino_nombre?: string;
  id_caja_destino?: number | null;
  caja_destino_codigo?: string;
  tipo_stock_destino?: TipoStock | null;
}

// Request para crear múltiples movimientos
export interface CreateMovimientosLoteData {
  tipo_movimiento: TipoMovimiento;
  tipo_ajuste?: TipoAjuste | null;
  id_proveedor?: number | null;
  id_canal?: number | null;
  numero_envio_full?: string | null;
  // Motivo general del movimiento (ej: motivo del traslado entre bodegas)
  motivo?: string | null;
  items: ItemMovimientoTemporal[];
  creado_por: string;
}

// Request para actualizar movimiento (aprobar/rechazar)
export interface UpdateMovimientoData {
  estado?: EstadoMovimiento;
  motivo?: string | null;
  aprobado_por?: string;
}

// Filtros para buscar movimientos
export interface MovimientosFiltros {
  estado?: EstadoMovimiento;
  tipo_movimiento?: TipoMovimiento;
  id_producto?: number;
  id_ubicacion_origen?: number;
  id_ubicacion_destino?: number;
  fecha_desde?: string;
  fecha_hasta?: string;
  creado_por?: string;
  aprobado_por?: string;
  numero_envio_full?: string;
}

// Respuesta genérica
export interface MovimientosResponse {
  success: boolean;
  message: string;
  data?: MovimientoCompleto[];
}

export interface MovimientoResponse {
  success: boolean;
  message: string;
  data?: MovimientoCompleto;
}

export interface CreateMovimientosResponse {
  success: boolean;
  message: string;
  data?: {
    movimientos_creados: number;
    ids: number[];
  };
}

export interface EstadisticasResponse {
  success: boolean;
  message: string;
  data?: {
    total: number;
    pendientes: number;
    aprobados: number;
    rechazados: number;
    por_tipo: Record<string, number>;
  };
}

// ==========================================
// API FUNCTIONS
// ==========================================

/**
 * Obtener todos los movimientos con filtros opcionales
 */
export async function getAllMovimientos(filtros?: MovimientosFiltros): Promise<MovimientosResponse> {
  try {
    const params = new URLSearchParams();
    
    if (filtros?.estado) params.append('estado', filtros.estado);
    if (filtros?.tipo_movimiento) params.append('tipo_movimiento', filtros.tipo_movimiento);
    if (filtros?.id_producto) params.append('id_producto', filtros.id_producto.toString());
    if (filtros?.id_ubicacion_origen) params.append('id_ubicacion_origen', filtros.id_ubicacion_origen.toString());
    if (filtros?.id_ubicacion_destino) params.append('id_ubicacion_destino', filtros.id_ubicacion_destino.toString());
    if (filtros?.fecha_desde) params.append('fecha_desde', filtros.fecha_desde);
    if (filtros?.fecha_hasta) params.append('fecha_hasta', filtros.fecha_hasta);
    if (filtros?.creado_por) params.append('creado_por', filtros.creado_por);
    if (filtros?.aprobado_por) params.append('aprobado_por', filtros.aprobado_por);
    if (filtros?.numero_envio_full) params.append('numero_envio_full', filtros.numero_envio_full);
    
    const queryString = params.toString();
    const url = queryString ? `/movements?${queryString}` : '/movements';
    
    const response = await apiClient.get(url);
    return response as unknown as MovimientosResponse;
  } catch (error) {
    console.error('Error al obtener movimientos:', error);
    return {
      success: false,
      message: 'Error al obtener movimientos',
      data: []
    };
  }
}

/**
 * Obtener un movimiento por ID
 */
export async function getMovimientoById(id: number): Promise<MovimientoResponse> {
  try {
    const response = await apiClient.get(`/movements/${id}`);
    return response as unknown as MovimientoResponse;
  } catch (error) {
    console.error(`Error al obtener movimiento ${id}:`, error);
    return {
      success: false,
      message: 'Error al obtener movimiento'
    };
  }
}

/**
 * Crear múltiples movimientos (lote)
 * Este es el endpoint principal que se usa desde el formulario
 */
export async function createMovimientosLote(data: CreateMovimientosLoteData): Promise<CreateMovimientosResponse> {
  try {
    const response = await apiClient.post('/movements/batch', data);
    return response as unknown as CreateMovimientosResponse;
  } catch (error: any) {
    console.error('Error al crear movimientos:', error);
    
    // Si el error ya tiene la estructura correcta del interceptor, retornarlo
    if (error && typeof error === 'object' && 'success' in error && 'message' in error) {
      return error as CreateMovimientosResponse;
    }
    
    // Si no, crear una estructura consistente
    return {
      success: false,
      message: error?.message || 'Error al crear movimientos'
    };
  }
}

/**
 * Actualizar movimiento (aprobar/rechazar)
 */
export async function updateMovimiento(id: number, data: UpdateMovimientoData): Promise<MovimientoResponse> {
  try {
    const response = await apiClient.patch(`/movements/${id}`, data);
    return response as unknown as MovimientoResponse;
  } catch (error) {
    console.error(`Error al actualizar movimiento ${id}:`, error);
    return {
      success: false,
      message: 'Error al actualizar movimiento'
    };
  }
}

/**
 * Eliminar movimiento (solo pendientes)
 */
export async function deleteMovimiento(id: number): Promise<{ success: boolean; message: string }> {
  try {
    const response = await apiClient.delete(`/movements/${id}`);
    return response as unknown as { success: boolean; message: string };
  } catch (error) {
    console.error(`Error al eliminar movimiento ${id}:`, error);
    return {
      success: false,
      message: 'Error al eliminar movimiento'
    };
  }
}

/**
 * Obtener estadísticas de movimientos
 */
export async function getEstadisticasMovimientos(): Promise<EstadisticasResponse> {
  try {
    const response = await apiClient.get('/movements/stats');
    return response as unknown as EstadisticasResponse;
  } catch (error) {
    console.error('Error al obtener estadísticas:', error);
    return {
      success: false,
      message: 'Error al obtener estadísticas'
    };
  }
}

/**
 * Aprobar movimiento (helper function)
 */
export async function aprobarMovimiento(id: number, aprobadoPor: string): Promise<MovimientoResponse> {
  return updateMovimiento(id, {
    estado: 'aprobado',
    aprobado_por: aprobadoPor
  });
}

/**
 * Rechazar movimiento (helper function)
 */
export async function rechazarMovimiento(id: number, aprobadoPor: string, motivo: string): Promise<MovimientoResponse> {
  return updateMovimiento(id, {
    estado: 'rechazado',
    motivo,
    aprobado_por: aprobadoPor
  });
}

// ==========================================
// AUTO-AGREGAR ITEMS (lógica en backend)
// ==========================================

export interface AutoAddItemRequest {
  sku: string;
  tipo_movimiento: TipoMovimiento;
  id_proveedor?: number | null;
  id_canal?: number | null;
  id_ubicacion: number;
  tipo_ingreso: 'suelto' | 'caja';
  codigo_caja?: string | null;
  tipo_stock?: 'general' | 'reserva' | 'damaged';
  items_temporales?: Array<{ sku: string; id_ubicacion: number; codigo_caja?: string | null; tipo_stock: string }>;
}

export interface AutoAddItemResponse {
  success: boolean;
  message?: string;
  error?: string;
  item?: {
    id_producto: number;
    sku: string;
    ean?: string;
    descripcion: string;
    marca?: string;
    modelo?: string;
    cantidad: number;
    ubicacion_id: number;
    ubicacion_nombre: string;
    caja_codigo: string | null;
    caja_id: number | null;
    tipo_stock: 'general' | 'reserva' | 'damaged';
    stock_actual: number;
    disponibilidad_futura: number;
    es_duplicado: boolean;
    cantidad_anterior?: number;
  };
}

export interface AutoAddSaleItemRequest {
  sku: string;
  id_canal: number;
  items_temporales?: Array<{ sku: string; id_ubicacion: number; codigo_caja?: string | null }>;
}

export interface AutoAddSaleItemResponse {
  success: boolean;
  message?: string;
  error?: string;
  tipo_resultado: 'suelto_agregado' | 'multiple_cajas' | 'otras_ubicaciones' | 'sin_stock' | 'stock_damaged';
  item?: {
    id_producto: number;
    sku: string;
    ean?: string;
    descripcion: string;
    marca?: string;
    modelo?: string;
    cantidad: number;
    ubicacion_id: number;
    ubicacion_nombre: string;
    caja_codigo: null;
    caja_id: null;
    tipo_stock: 'general' | 'damaged';
    stock_actual: number;
    disponibilidad_futura: number;
  };
  cajas_disponibles?: Array<{
    id_caja: number;
    codigo_caja: string;
    cantidad: number;
  }>;
  otras_ubicaciones?: Array<{
    id_ubicacion: number;
    ubicacion_nombre: string;
    cantidad_suelto: number;
    cajas: Array<{
      id_caja: number;
      codigo_caja: string;
      cantidad: number;
      tipo: string;
    }>;
    es_bodega_oficina: boolean;
  }>;
  stock_damaged?: Array<{
    id_ubicacion: number;
    ubicacion_nombre: string;
    cantidad_suelto: number;
    cajas: Array<{
      id_caja: number;
      codigo_caja: string;
      cantidad: number;
      tipo: string;
    }>;
    es_bodega_oficina: boolean;
  }>; // Stock damaged disponible cuando no hay stock general
  tiene_stock_damaged?: boolean; // Flag para indicar si hay stock damaged
}

/**
 * Auto-agregar item para ingresos/devoluciones/retiros
 */
export async function autoAddItem(request: AutoAddItemRequest): Promise<AutoAddItemResponse> {
  try {
    const response = await apiClient.post('/movements/auto-add-item', request);
    return response as unknown as AutoAddItemResponse;
  } catch (error: any) {
    console.error('Error al auto-agregar item:', error);
    return {
      success: false,
      error: 'API_ERROR',
      message: error?.message || 'Error al procesar auto-agregar item'
    };
  }
}

/**
 * Auto-agregar item para ventas (con priorización)
 */
export async function autoAddSaleItem(request: AutoAddSaleItemRequest): Promise<AutoAddSaleItemResponse> {
  try {
    const response = await apiClient.post('/movements/auto-add-sale-item', request);
    return response as unknown as AutoAddSaleItemResponse;
  } catch (error: any) {
    console.error('Error al auto-agregar item de venta:', error);
    return {
      success: false,
      error: 'API_ERROR',
      message: error?.message || 'Error al procesar auto-agregar item de venta',
      tipo_resultado: 'sin_stock'
    };
  }
}

