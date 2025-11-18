// ==========================================
// CONFIGURACIÓN DE URL DEL API
// Helper centralizado para obtener la URL del backend
// ==========================================

/**
 * Obtiene la URL base del API según el entorno
 * 
 * Prioridad:
 * 1. Variable de entorno VITE_API_URL (si está configurada)
 * 2. Detección automática de producción (window.location.origin)
 * 3. Fallback a localhost para desarrollo
 */
export function getApiUrl(): string {
  // Si hay variable de entorno, usarla directamente
  if (import.meta.env.VITE_API_URL) {
    const url = import.meta.env.VITE_API_URL;
    // Asegurar que termine en /api
    return url.endsWith('/api') ? url : `${url}/api`;
  }

  // Detectar si estamos en producción
  const isProduction = import.meta.env.PROD || window.location.hostname !== 'localhost';
  
  if (isProduction) {
    // En producción, usar la URL del backend de Render
    // IMPORTANTE: Configurar VITE_API_URL en Netlify para producción
    // Si no está configurada, intentar detectar automáticamente
    // Por defecto usar la URL común de Render (ajustar si es diferente)
    const productionApiUrl = 'https://grupobasari-stockmanager-backend.onrender.com/api';
    console.warn('⚠️ VITE_API_URL no configurada. Usando URL por defecto de Render:', productionApiUrl);
    console.warn('💡 Configura VITE_API_URL en Netlify (Site settings → Environment variables)');
    return productionApiUrl;
  }

  // Desarrollo local
  return 'http://localhost:5000/api';
}

/**
 * Obtiene la URL base sin el /api al final
 */
export function getBaseApiUrl(): string {
  const apiUrl = getApiUrl();
  return apiUrl.replace('/api', '');
}

