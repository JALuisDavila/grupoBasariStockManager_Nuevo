// ==========================================
// CONFIGURACIÓN DE URL DEL API
// Helper centralizado para obtener la URL del backend
// ==========================================

let hasShownError = false;

/**
 * Obtiene la URL base del API según el entorno
 * 
 * Prioridad:
 * 1. Variable de entorno VITE_API_URL (si está configurada)
 * 2. Fallback a localhost para desarrollo
 * 
 * IMPORTANTE: En producción, VITE_API_URL DEBE estar configurada en Netlify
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
    // En producción, usar URL por defecto de Render si no está configurada VITE_API_URL
    // URL del backend en Render (ya desplegado)
    const defaultProductionUrl = 'https://grupobasaristockmanager-nuevo.onrender.com/api';
    
    if (!hasShownError) {
      hasShownError = true;
      if (!import.meta.env.VITE_API_URL) {
        console.warn('⚠️ VITE_API_URL no configurada en Netlify. Usando URL por defecto:', defaultProductionUrl);
        console.warn('💡 Para configurar: Site settings → Environment variables → VITE_API_URL');
      }
    }
    
    // Retornar URL por defecto de producción
    return defaultProductionUrl;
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

