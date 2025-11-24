import { apiClient } from './client';

// ==========================================
// INTERFACES
// ==========================================

export interface InventoryItem {
  id_producto: number;
  sku: string;
  ean?: string;
  descripcion: string;
  modelo?: string;
  marca?: string;
  categoria?: string;
  stock_total: number;
  ubicaciones: number;
  cajas_usadas: number;
  total_cajas?: number;
  total_sueltos?: number;
  ultimo_movimiento?: string;
}

export interface StockByLocation {
  id_ubicacion: number;
  ubicacion: string;
  id_producto: number;
  sku: string;
  descripcion: string;
  cantidad_en_ubicacion: number;
  num_cajas: number;
  tipo: string;
}

export interface StockIndividual {
  id_stock: number;
  id_producto: number;
  sku: string;
  ean: string;
  descripcion: string;
  modelo: string;
  marca: string;
  id_ubicacion: number;
  ubicacion: string;
  codigo_caja: string | null;
  estado_caja: string | null;
  tipo: string;
  cantidad: number;
  id_proveedor_origen: number | null;
  proveedor_origen_nombre: string | null;
}

export interface StockByBox {
  id_caja: number;
  codigo_caja: string;
  ubicacion: string;
  id_producto: number;
  sku: string;
  descripcion: string;
  cantidad: number;
  tipo: string;
  estatus: string;
}

export interface StockLoose {
  id_ubicacion: number;
  ubicacion: string;
  id_producto: number;
  sku: string;
  descripcion: string;
  cantidad: number;
  tipo: string;
}

export interface Ubicacion {
  id_ubicacion: number;
  nombre: string;
  descripcion: string | null;
  tipo: 'bodega' | 'estanteria' | 'otro';
  activa: boolean;
  created_at: string;
  updated_at: string;
}

export interface Caja {
  id_caja: number;
  codigo_caja: string;
  id_ubicacion: number;
  estatus: 'activa' | 'cerrada' | 'inactiva';
  created_at: string;
  updated_at: string;
}

export interface ProductoEnCajaDetalle {
  id_producto: number;
  sku: string;
  descripcion: string;
  cantidad: number;
}

export interface CajaConContenido {
  id_caja: number;
  codigo_caja: string;
  id_ubicacion: number;
  ubicacion_nombre: string;
  estatus: 'activa' | 'cerrada' | 'inactiva';
  productos: ProductoEnCajaDetalle[];
  es_mixta: boolean;
  total_productos: number;
}

// Respuestas de la API
export interface InventoryResponse {
  success: boolean;
  data: InventoryItem[];
  message?: string;
}

export interface StockByLocationResponse {
  success: boolean;
  data: StockByLocation[];
  message?: string;
}

export interface StockIndividualResponse {
  success: boolean;
  data: StockIndividual[];
  message?: string;
}

export interface StockByBoxResponse {
  success: boolean;
  data: StockByBox[];
  message?: string;
}

export interface StockLooseResponse {
  success: boolean;
  data: StockLoose[];
  message?: string;
}

export interface UbicacionesResponse {
  success: boolean;
  data: Ubicacion[];
  message?: string;
}

export interface CajasResponse {
  success: boolean;
  data: Caja[];
  message?: string;
}

export interface CajasConContenidoResponse {
  success: boolean;
  data: CajaConContenido[];
  message?: string;
}

// ==========================================
// VISTAS DE STOCK
// ==========================================

/**
 * Obtener stock general (consolidado por producto)
 */
export async function getStockGeneral(): Promise<InventoryResponse> {
  try {
    const response = await apiClient.get('/inventory/stock/general');
    return response as unknown as InventoryResponse;
  } catch (error: unknown) {
    console.error('Error al obtener stock general:', error);
    throw error;
  }
}

/**
 * Obtener resumen por ubicaciones (para Dashboard)
 */
export interface ResumenUbicacion {
  id_ubicacion: number;
  nombre: string;
  tipo: string;
  total_piezas: number;
  total_cajas: number;
  piezas_en_cajas: number;
  piezas_sueltas: number;
  total_productos: number;
}

export interface ResumenUbicacionesResponse {
  success: boolean;
  data: ResumenUbicacion[];
  message?: string;
}

export async function getResumenUbicaciones(): Promise<ResumenUbicacionesResponse> {
  try {
    const response = await apiClient.get('/inventory/stock/resumen-ubicaciones');
    return response as unknown as ResumenUbicacionesResponse;
  } catch (error: unknown) {
    console.error('Error al obtener resumen de ubicaciones:', error);
    throw error;
  }
}

/**
 * Obtener stock por ubicación
 */
export async function getStockPorUbicacion(): Promise<StockByLocationResponse> {
  try {
    const response = await apiClient.get('/inventory/stock/by-location');
    return response as unknown as StockByLocationResponse;
  } catch (error: unknown) {
    console.error('Error al obtener stock por ubicación:', error);
    throw error;
  }
}

/**
 * Obtener stock individual por ubicación (sin agrupar)
 */
export async function getStockIndividualPorUbicacion(idUbicacion?: number): Promise<StockIndividualResponse> {
  try {
    const params = idUbicacion ? { id_ubicacion: idUbicacion } : {};
    const response = await apiClient.get('/inventory/stock/individual-por-ubicacion', { params });
    return response as unknown as StockIndividualResponse;
  } catch (error: unknown) {
    console.error('Error al obtener stock individual por ubicación:', error);
    throw error;
  }
}

/**
 * Obtener stock por caja
 */
export async function getStockPorCaja(): Promise<StockByBoxResponse> {
  try {
    const response = await apiClient.get('/inventory/stock/by-box');
    return response as unknown as StockByBoxResponse;
  } catch (error: unknown) {
    console.error('Error al obtener stock por caja:', error);
    throw error;
  }
}

/**
 * Obtener stock suelto (sin caja)
 */
export async function getStockSuelto(): Promise<StockLooseResponse> {
  try {
    const response = await apiClient.get('/inventory/stock/loose');
    return response as unknown as StockLooseResponse;
  } catch (error: unknown) {
    console.error('Error al obtener stock suelto:', error);
    throw error;
  }
}

// ==========================================
// UBICACIONES
// ==========================================

/**
 * Obtener todas las ubicaciones
 */
export async function getAllUbicaciones(): Promise<UbicacionesResponse> {
  try {
    const response = await apiClient.get('/inventory/locations');
    return response as unknown as UbicacionesResponse;
  } catch (error: unknown) {
    console.error('Error al obtener ubicaciones:', error);
    throw error;
  }
}

// ==========================================
// CAJAS
// ==========================================

/**
 * Obtener todas las cajas
 */
export async function getAllCajas(): Promise<CajasResponse> {
  try {
    const response = await apiClient.get('/inventory/boxes');
    return response as unknown as CajasResponse;
  } catch (error: unknown) {
    console.error('Error al obtener cajas:', error);
    throw error;
  }
}

/**
 * Obtener todas las cajas con su contenido (productos dentro)
 */
export async function getCajasConContenido(): Promise<CajasConContenidoResponse> {
  try {
    const response = await apiClient.get('/inventory/boxes-with-content');
    return response as unknown as CajasConContenidoResponse;
  } catch (error: unknown) {
    console.error('Error al obtener cajas con contenido:', error);
    // Asegurar que siempre retornamos una estructura consistente
    const errorData = error as any;
    if (errorData && typeof errorData === 'object' && 'success' in errorData) {
      return errorData as CajasConContenidoResponse;
    }
    return {
      success: false,
      message: errorData?.message || 'Error al obtener cajas con contenido',
      data: []
    };
  }
}

/**
 * Actualizar código de caja (solo se permite editar codigo_caja)
 */
export async function updateCodigoCaja(idCaja: number, nuevoCodigo: string): Promise<{ success: boolean; message?: string }> {
  try {
    const response = await apiClient.put(`/inventory/boxes/${idCaja}`, {
      codigo_caja: nuevoCodigo
    });
    return response as unknown as { success: boolean; message?: string };
  } catch (error: unknown) {
    console.error('Error al actualizar código de caja:', error);
    throw error;
  }
}

// ==========================================
// TOP PRODUCTOS POR STOCK
// ==========================================
export interface TopProductosResponse {
  success: boolean;
  data: {
    top_bajo?: unknown[];
    top_alto?: unknown[];
  };
  message?: string;
}

export async function getTopProductosPorStock(): Promise<TopProductosResponse> {
  return apiClient.get('/inventory/top-stock');
}
