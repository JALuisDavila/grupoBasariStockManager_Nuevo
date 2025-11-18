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
    // En producción, SIEMPRE requerir VITE_API_URL configurada
    // No usar URL por defecto para evitar errores de CORS
    if (!hasShownError) {
      hasShownError = true;
      const errorMsg = '❌ ERROR: VITE_API_URL no configurada en Netlify\n\n' +
        'Configúrala en: Site settings → Environment variables\n' +
        'Variable: VITE_API_URL\n' +
        'Valor: https://tu-backend.onrender.com/api\n\n' +
        'Luego redespliega el sitio.';
      
      console.error(errorMsg);
      // No usar alert porque es molesto, solo console.error
    }
    
    // Retornar una URL vacía para que falle de forma clara
    // Esto evitará que se hagan peticiones a URLs incorrectas
    return '';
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

