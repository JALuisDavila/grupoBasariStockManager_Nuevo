// ==========================================
// ETIQUETAS Y OPCIONES DE TIPOS DE MOVIMIENTO
// Por País (México y Colombia)
// ==========================================

import type { TipoMovimiento } from '../../../backend/src/types';

/**
 * Opciones de tipos de movimiento por país
 * Cada país tiene sus propios nombres/etiquetas pero internamente
 * usan los mismos valores en la base de datos
 */

export interface MovementOption {
  value: string;
  label: string;
  description?: string;
  requiresGuide?: boolean; // Si requiere número de guía
}

// ==========================================
// MÉXICO - Opciones de Movimientos
// ==========================================
export const MOVEMENT_OPTIONS_MEXICO: MovementOption[] = [
  {
    value: 'ingreso_mercancia',
    label: 'Ingreso de Mercancía',
    description: 'Entrada de productos nuevos al inventario',
    requiresGuide: false
  },
  {
    value: 'ventas',
    label: 'Ventas',
    description: 'Salida por venta directa',
    requiresGuide: false
  },
  {
    value: 'salida_full',
    label: 'Salida FULL',
    description: 'Salida a Mercado Libre Full',
    requiresGuide: true
  },
  {
    value: 'retiro_full',
    label: 'Retiro FULL',
    description: 'Retiro desde Mercado Libre Full',
    requiresGuide: false
  },
  {
    value: 'devolucion',
    label: 'Devolución',
    description: 'Devolución de productos',
    requiresGuide: false
  },
  {
    value: 'salida_consigna',
    label: 'Salida Consigna',
    description: 'Salida a consigna',
    requiresGuide: false
  },
  {
    value: 'salida_consigna_bw',
    label: 'Salida Consigna BW',
    description: 'Salida a consigna BW',
    requiresGuide: false
  },
  {
    value: 'traslado_bodegas',
    label: 'Traslado entre Bodegas',
    description: 'Movimiento entre ubicaciones',
    requiresGuide: false
  },
  {
    value: 'ajuste',
    label: 'Ajuste',
    description: 'Ajuste manual de inventario',
    requiresGuide: false
  }
];

// ==========================================
// COLOMBIA - Opciones de Movimientos
// ==========================================
export const MOVEMENT_OPTIONS_COLOMBIA: MovementOption[] = [
  {
    value: 'ingreso_china',
    label: 'China - Ingreso de Mercancía',
    description: 'Ingreso de mercancía desde China',
    requiresGuide: false
  },
  {
    value: 'ingreso_mexico_col',
    label: 'México - Ingreso de Mercancía',
    description: 'Ingreso de mercancía desde México',
    requiresGuide: false
  },
  {
    value: 'compra_nacional',
    label: 'Compra Nacional',
    description: 'Compra de mercancía nacional',
    requiresGuide: false
  },
  {
    value: 'ventas',
    label: 'Ventas',
    description: 'Salida por venta directa',
    requiresGuide: false
  },
  {
    value: 'salida_full',
    label: 'Salida de Mercancía para Full',
    description: 'Salida a Mercado Libre Full',
    requiresGuide: true
  },
  {
    value: 'salida_mexico',
    label: 'MEX Salida Para México',
    description: 'Salida de mercancía hacia México (no requiere guía)',
    requiresGuide: false
  },
  {
    value: 'devolucion',
    label: 'Devolución',
    description: 'Devolución de productos',
    requiresGuide: false
  },
  {
    value: 'retiro_full',
    label: 'Retiro de Full',
    description: 'Retiro desde Mercado Libre Full',
    requiresGuide: false
  },
  {
    value: 'traslado_bodegas',
    label: 'Traslado entre Bodegas',
    description: 'Movimiento entre ubicaciones',
    requiresGuide: false
  },
  {
    value: 'ajuste',
    label: 'Ajuste',
    description: 'Ajuste manual de inventario',
    requiresGuide: false
  }
];

// ==========================================
// FUNCIONES HELPER
// ==========================================

/**
 * Obtener las opciones de movimiento según el país
 */
export function getMovementOptions(pais: string): MovementOption[] {
  const paisNormalizado = pais.toUpperCase().trim();
  
  if (paisNormalizado === 'COLOMBIA' || paisNormalizado === 'CO') {
    return MOVEMENT_OPTIONS_COLOMBIA;
  }
  
  // Por defecto: México
  return MOVEMENT_OPTIONS_MEXICO;
}

/**
 * Obtener la etiqueta de un tipo de movimiento según el país
 */
export function getMovementLabel(tipoMovimiento: string, pais: string): string {
  const options = getMovementOptions(pais);
  const option = options.find(opt => opt.value === tipoMovimiento);
  return option?.label || tipoMovimiento;
}

/**
 * Verificar si un tipo de movimiento requiere número de guía
 */
export function requiresGuideNumber(tipoMovimiento: string, pais: string): boolean {
  const options = getMovementOptions(pais);
  const option = options.find(opt => opt.value === tipoMovimiento);
  return option?.requiresGuide || false;
}

/**
 * Obtener la descripción de un tipo de movimiento
 */
export function getMovementDescription(tipoMovimiento: string, pais: string): string {
  const options = getMovementOptions(pais);
  const option = options.find(opt => opt.value === tipoMovimiento);
  return option?.description || '';
}

// ==========================================
// MAPEO DE ETIQUETAS (Para mostrar en tablas)
// ==========================================

export const MOVEMENT_LABELS_MEXICO: Record<string, string> = {
  'ingreso_mercancia': 'Ingreso de Mercancía',
  'ventas': 'Ventas',
  'devolucion': 'Devolución',
  'salida_full': 'Salida FULL',
  'retiro_full': 'Retiro FULL',
  'salida_consigna': 'Salida Consigna',
  'salida_consigna_bw': 'Salida Consigna BW',
  'traslado_bodegas': 'Traslado entre Bodegas',
  'ajuste': 'Ajuste'
};

export const MOVEMENT_LABELS_COLOMBIA: Record<string, string> = {
  'ingreso_china': 'China - Ingreso de Mercancía',
  'ingreso_mexico_col': 'México - Ingreso de Mercancía',
  'compra_nacional': 'Compra Nacional',
  'ventas': 'Ventas',
  'devolucion': 'Devolución',
  'salida_full': 'Salida de Mercancía para Full',
  'salida_mexico': 'MEX Salida Para México',
  'retiro_full': 'Retiro de Full',
  'traslado_bodegas': 'Traslado entre Bodegas',
  'ajuste': 'Ajuste'
};

/**
 * Obtener todas las etiquetas según el país
 */
export function getMovementLabels(pais: string): Record<string, string> {
  const paisNormalizado = pais.toUpperCase().trim();
  
  if (paisNormalizado === 'COLOMBIA' || paisNormalizado === 'CO') {
    return MOVEMENT_LABELS_COLOMBIA;
  }
  
  return MOVEMENT_LABELS_MEXICO;
}

