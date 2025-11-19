import { apiClient } from "./client";
import axios from 'axios';
import type {
    HistorialPrecio,
    EstadisticasPrecio,
    CreateHistorialPrecioData
} from '../types/products';
import type { AxiosError } from 'axios';

// Tipo generico de respuesta API
interface ApiResponse<T> {
    success: boolean;
    message: string;
    data?: T;
    error?: string;
}

// ==========================================
// API DE FINANZAS - HISTORIAL DE PRECIOS
// ==========================================

/** 
 * Crear nuevo precio
*/

export async function crearPrecio(data: CreateHistorialPrecioData): Promise<ApiResponse<HistorialPrecio>> {
    try {
        const response = await apiClient.post('/finanzas/precios', data);
        return response as unknown as ApiResponse<HistorialPrecio>;
    } catch (error) {
        console.error('Error al crear precio:', error);
        return {
            success: false,
            message: 'Error al crear precio',
            error: error instanceof Error ? error.message : 'Error desconocido'
        };
    }
}

/**
 * Obtener historial de precios de un producto
 */
export async function obtenerHistorialPorProducto(idProducto: number): Promise<ApiResponse<HistorialPrecio[]>> {
    try {
        const response = await apiClient.get(`/finanzas/historial/${idProducto}`);
        return response as unknown as ApiResponse<HistorialPrecio[]>;
    } catch (error) {
        console.error('Error al obtener historial:', error);
        return {
            success: false,
            message: 'Error al obtener historial',
            error: error instanceof Error ? error.message : 'Error desconocido'
        };
    }
}

/**
 * Obtener estadisticas de precio por producto
 */
export async function obtenerEstadisticasPrecio(idProducto: number): Promise<ApiResponse<EstadisticasPrecio>> {
    try {
        const response = await apiClient.get(`/finanzas/estadisticas/${idProducto}`);
        return response as unknown as ApiResponse<EstadisticasPrecio>;
    } catch (error) {
        console.error('Error al obtener estadisticas:', error);
        return {
            success: false,
            message: 'Error al obtener estadisticas',
            error: error instanceof Error ? error.message : 'Error desconocido'
        };
    }
}

/**
 * Actualizar precio
 */
export async function actualizarPrecio(idHistorial: number, data: Partial<CreateHistorialPrecioData>): Promise<ApiResponse<HistorialPrecio>> {
    try {
        const response = await apiClient.put(`/finanzas/precios/${idHistorial}`, data);
        return response as unknown as ApiResponse<HistorialPrecio>;
    } catch (error) {
        console.error('Error al actualizar precio:', error);
        return {
            success: false,
            message: 'Error al actualizar precio',
            error: error instanceof Error ? error.message : 'Error desconocido'
        };
    }
}

/**
 * Eliminar precio
 */
export async function eliminarPrecio(idHistorial: number): Promise<ApiResponse<void>> {
    try {
      const response = await apiClient.delete(`/finanzas/precios/${idHistorial}`);
      return response as unknown as ApiResponse<void>;
    } catch (error) {
      console.error('Error al eliminar precio:', error);
      return {
        success: false,
        message: 'Error al eliminar precio',
        error: error instanceof Error ? error.message : 'Error desconocido'
      };
    }
  }

/**
 * Obtener estadísticas financieras del inventario
 */
export interface EstadisticasFinancieras {
  valor_total_inventario: number;
  total_productos_con_precio: number;
  total_productos_sin_precio: number;
  promedio_precio_productos: number;
  total_piezas_inventario: number;
  valor_promedio_por_pieza: number;
  productos_alto_valor: number;
}

export async function obtenerEstadisticasFinancieras(): Promise<ApiResponse<EstadisticasFinancieras>> {
  try {
    // Estadísticas financieras pueden tardar más, aumentar timeout a 30 segundos
    // Usar axios directamente con timeout extendido para evitar el timeout global de 10s
    const { getApiUrl } = await import('../utils/apiConfig');
    const apiUrl = getApiUrl();
    
    // Obtener headers del apiClient configurado
    const paisSeleccionado = localStorage.getItem('pais_seleccionado') || 'mexico';
    const authUser = sessionStorage.getItem('authenticated_user');
    
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-User-Pais': paisSeleccionado
    };
    
    if (authUser) {
      try {
        const userData = JSON.parse(authUser);
        if (userData?.id) headers['X-User-Id'] = userData.id;
        if (userData?.email) headers['X-User-Email'] = userData.email;
      } catch {
        // Ignorar errores de parsing
      }
    }
    
    const response = await axios.get(`${apiUrl}/finanzas/estadisticas-inventario`, {
      headers,
      timeout: 30000 // 30 segundos
    });
    
    return response.data as ApiResponse<EstadisticasFinancieras>;
  } catch (error: unknown) {
    // Mejor manejo de errores con más detalles
    const axiosError = error as AxiosError<ApiResponse<EstadisticasFinancieras>>;
    
    // Si el error ya tiene la estructura correcta, retornarlo
    if (error && typeof error === 'object' && 'success' in error) {
      return error as ApiResponse<EstadisticasFinancieras>;
    }
    
    // Si es un error de Axios, manejar según el tipo
    if (axios.isAxiosError(axiosError)) {
      const errorCode = axiosError.code;
      const errorMessage = axiosError.message || '';
      
      console.error('Error al obtener estadísticas financieras:', {
        message: errorMessage,
        response: axiosError.response?.data,
        status: axiosError.response?.status,
        code: errorCode,
        config: axiosError.config?.url
      });
      
      // Si tiene response.data (error del servidor), extraer el mensaje
      if (axiosError.response?.data) {
        const errorData = axiosError.response.data as ApiResponse<EstadisticasFinancieras>;
        return {
          success: false,
          message: errorData?.message || `Error ${axiosError.response.status}: ${axiosError.response.statusText}`,
          error: errorData?.error || 'API_ERROR'
        } as ApiResponse<EstadisticasFinancieras>;
      }
      
      // Error de red o timeout
      if (errorCode === 'ECONNABORTED' || errorMessage.includes('timeout')) {
        return {
          success: false,
          message: 'La solicitud tardó demasiado. Intenta de nuevo más tarde.',
          error: 'TIMEOUT_ERROR'
        } as ApiResponse<EstadisticasFinancieras>;
      }
      
      // Error de conexión
      if (errorCode === 'ERR_NETWORK' || errorMessage.includes('Network Error')) {
        return {
          success: false,
          message: 'Error de conexión con el servidor. Verifica tu conexión a internet.',
          error: 'NETWORK_ERROR'
        } as ApiResponse<EstadisticasFinancieras>;
      }
    }
    
    // Si no, crear una estructura consistente
    const errorMessage = axiosError instanceof Error ? axiosError.message : 'Error desconocido';
    return {
      success: false,
      message: errorMessage || 'Error al obtener estadísticas financieras',
      error: errorMessage
    } as ApiResponse<EstadisticasFinancieras>;
  }
}