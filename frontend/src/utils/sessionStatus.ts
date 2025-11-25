// ==========================================
// UTILIDADES PARA ESTADOS DE SESIÓN
// ==========================================

import type { SessionStatus } from '../types/auth';

/**
 * Convertir estado de sesión a texto legible en español
 */
export function getSessionStatusDisplay(status: SessionStatus | string | undefined): string {
  if (!status) return 'Desconocido';
  
  const statusMap: Record<string, string> = {
    'online': '🟢 En línea',
    'idle': '🟡 Inactivo',
    'offline': '🔴 Desconectado',
    'offline_inactividad': '⚪ Offline por inactividad'
  };

  return statusMap[status] || status;
}

/**
 * Obtener clase CSS para el estado de sesión
 */
export function getSessionStatusClass(status: SessionStatus | string | undefined): string {
  if (!status) return 'status-unknown';
  
  // Normalizar offline_inactividad para CSS (usar guión)
  const normalizedStatus = status === 'offline_inactividad' ? 'offline-inactividad' : status;
  return `status-${normalizedStatus}`;
}

/**
 * Obtener emoji para el estado de sesión
 */
export function getSessionStatusEmoji(status: SessionStatus | string | undefined): string {
  if (!status) return '❓';
  
  const emojiMap: Record<string, string> = {
    'online': '🟢',
    'idle': '🟡',
    'offline': '🔴',
    'offline_inactividad': '⚪'
  };

  return emojiMap[status] || '❓';
}

