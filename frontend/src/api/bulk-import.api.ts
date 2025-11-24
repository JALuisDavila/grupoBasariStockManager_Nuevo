// ==========================================
// API: IMPORTACIÓN MASIVA
// ==========================================

import { apiClient } from './client';
import type { ApiResponse } from '../types/auth';

// ==========================================
// DESCARGAR PLANTILLA EXCEL
// ==========================================
export async function descargarPlantillaImportacion(): Promise<void> {
  try {
    const response = await apiClient.get('/bulk-import/template', {
      responseType: 'blob'
    });

    // Crear URL temporal para descargar
    const url = window.URL.createObjectURL(new Blob([response as any]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Plantilla_Importacion_Ingresos_${Date.now()}.xlsx`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);

  } catch (error) {
    console.error('Error al descargar plantilla:', error);
    throw error;
  }
}

// ==========================================
// VALIDAR ARCHIVO EXCEL
// ==========================================
export interface ValidationError {
  fila: number;
  columna: string;
  error: string;
}

export interface ValidatedItem {
  id_producto: number;
  sku: string;
  descripcion: string;
  cantidad: number;
  id_ubicacion_destino: number;
  ubicacion_destino_nombre: string;
  caja_destino_codigo: string | null;
  tipo_stock_destino: 'general' | 'reserva' | 'damaged';
  id_proveedor: number;
  proveedor_nombre: string;
  motivo?: string;
  observaciones?: string;
}

export interface ValidationResult {
  success: boolean;
  errors: ValidationError[];
  warnings: string[];
  items: ValidatedItem[];
  totalFilas: number;
  filasValidas: number;
}

export async function validarArchivoImportacion(file: File): Promise<ApiResponse<ValidationResult>> {
  try {
    const formData = new FormData();
    formData.append('file', file);

    const response = await apiClient.post('/bulk-import/validate', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      },
      // La validación puede tardar más (lectura de Excel + consultas a BD)
      timeout: 60000
    });

    return response as ApiResponse<ValidationResult>;

  } catch (error: any) {
    console.error('Error al validar archivo:', error);
    return {
      success: false,
      message: error?.response?.data?.message || 'Error al validar el archivo',
      error: error?.message
    };
  }
}

// ==========================================
// PROCESAR IMPORTACIÓN
// ==========================================
export async function procesarImportacionMasiva(
  items: ValidatedItem[],
  tipoMovimiento: string
): Promise<ApiResponse<any>> {
  try {
    const response = await apiClient.post(
      '/bulk-import/process',
      {
        items,
        tipo_movimiento: tipoMovimiento
      },
      {
        // Procesar y crear muchos movimientos también puede tardar
        timeout: 120000
      }
    );

    return response as ApiResponse<any>;

  } catch (error: any) {
    console.error('Error al procesar importación:', error);
    return {
      success: false,
      message: error?.response?.data?.message || 'Error al procesar la importación',
      error: error?.message
    };
  }
}

