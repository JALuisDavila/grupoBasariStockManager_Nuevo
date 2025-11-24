import { apiClient } from './client';
import { getBaseApiUrl } from '../utils/apiConfig';

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}

/**
 * Descargar respaldo RAW de la tabla de stock (todas las filas) para el país actual
 */
export async function descargarRespaldoStockRaw(): Promise<void> {
  try {
    const baseUrl = getBaseApiUrl();
    const paisSeleccionado = localStorage.getItem('pais_seleccionado') || 'mexico';
    const url = `${baseUrl}/api/reports/stock/raw`;

    console.log('📥 [ADMIN] Descargando respaldo RAW de stock...', { paisSeleccionado, url });

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'X-User-Pais': paisSeleccionado,
      }
    });

    if (!response.ok) {
      const text = await response.text();
      console.error('❌ Error al descargar respaldo de stock:', text);
      throw new Error('No se pudo generar el reporte de respaldo de stock');
    }

    const blob = await response.blob();
    const downloadUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = downloadUrl;
    const today = new Date().toISOString().split('T')[0];
    a.download = `Respaldo_Stock_RAW_${paisSeleccionado.toUpperCase()}_${today}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(downloadUrl);

    console.log('✅ [ADMIN] Respaldo de stock descargado correctamente');
  } catch (error) {
    console.error('❌ [ADMIN] Error al descargar respaldo de stock:', error);
    throw error;
  }
}

/**
 * Ejecutar reset total de stock en COLOMBIA (cantidad = 0 en todas las filas)
 * Este endpoint está protegido por verifyAdminRole en backend.
 */
export async function resetStockColombia(): Promise<ApiResponse> {
  try {
    const response = await apiClient.post<ApiResponse>('/admin/reset-stock-colombia', {}, {
      headers: {
        'X-User-Pais': 'colombia'
      }
    }) as unknown as ApiResponse;
    // apiClient ya devuelve directamente data (por el interceptor), hacemos cast explícito
    return response;
  } catch (error) {
    console.error('❌ [ADMIN] Error al resetear stock de COLOMBIA:', error);
    const message = error instanceof Error ? error.message : 'Error al intentar resetear el stock de COLOMBIA';
    throw new Error(message);
  }
}


