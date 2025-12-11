import axios, { type InternalAxiosRequestConfig, type AxiosResponse, type AxiosError } from 'axios';

// ==========================================
// CLIENTE HTTP (AXIOS)
// Configuración centralizada para todas las peticiones al backend
// ==========================================

import { getApiUrl } from '../utils/apiConfig';

// Extender el tipo para incluir _retry
interface ExtendedAxiosRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

// Obtener URL del backend desde helper centralizado
const API_URL = getApiUrl();

// Log en desarrollo para verificar la URL
if (import.meta.env.DEV) {
  console.log('🔗 [API CLIENT] URL del backend:', API_URL);
}

// Crear instancia de Axios con configuración base
export const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 segundos
  // Agregar configuración adicional para desarrollo
  validateStatus: (status) => status < 500, // No lanzar error para códigos < 500
});

// Función para retry automático (útil para cold start de Render.com)
async function retryRequest(
  requestFn: () => Promise<any>,
  maxRetries: number = 3,
  delay: number = 1000
): Promise<any> {
  let lastError: any;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await requestFn();
    } catch (error: any) {
      lastError = error;
      
      // Solo hacer retry si es un error de red/timeout y no es el último intento
      if (attempt < maxRetries && (
        error?.error === 'NETWORK_ERROR' || 
        error?.message?.includes('timeout') ||
        error?.code === 'ECONNABORTED' ||
        error?.code === 'ERR_NETWORK'
      )) {
        const waitTime = delay * (attempt + 1); // Backoff exponencial
        if (import.meta.env.DEV) {
          console.log(`🔄 [RETRY] Intento ${attempt + 1}/${maxRetries} falló, reintentando en ${waitTime}ms...`);
        }
        await new Promise(resolve => setTimeout(resolve, waitTime));
        continue;
      }
      
      // Si no es un error de red o es el último intento, lanzar el error
      throw error;
    }
  }
  
  throw lastError;
}

// Interceptor para agregar headers automáticamente
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Agregar país seleccionado (BD objetivo)
    const paisSeleccionado = localStorage.getItem('pais_seleccionado') || 'mexico';
    config.headers['X-User-Pais'] = paisSeleccionado;
    
    // Agregar userId y email para autenticación
    // Usar sessionStorage para sesiones independientes por pestaña
    const authUser = sessionStorage.getItem('authenticated_user');
    if (authUser) {
      try {
        const userData = JSON.parse(authUser);
        if (userData?.id) {
          config.headers['X-User-Id'] = userData.id;
        }
        // Agregar email para validación de permisos
        if (userData?.email) {
          config.headers['X-User-Email'] = userData.email;
        }
      } catch (error) {
        console.error('Error al parsear authenticated_user:', error);
      }
    }
    
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

// Interceptor para manejar respuestas y errores
apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    // Retornar solo la data
    return response.data;
  },
  async (error: AxiosError) => {
    // Manejo de errores mejorado
    if (error.response) {
      // El servidor respondió con un error
      const errorData = error.response.data || {
        success: false,
        message: `Error ${error.response.status}: ${error.response.statusText}`,
      };
      console.log('🔍 [AXIOS ERROR]', error.response.status, errorData);
      return Promise.reject(errorData);
    } else if (error.request) {
      // La petición se hizo pero no hubo respuesta (posible cold start)
      // Intentar retry automático solo para errores de red
      const originalRequest = error.config as ExtendedAxiosRequestConfig;
      
      if (originalRequest && !originalRequest._retry) {
        originalRequest._retry = true;
        
        // Retry automático para cold start de Render.com
        try {
          return await retryRequest(() => apiClient(originalRequest), 2, 1500);
        } catch (retryError) {
          console.error('🔍 [AXIOS ERROR] Sin respuesta del servidor después de retries', error.message);
          return Promise.reject({
            success: false,
            message: 'Error de conexión con el servidor. El servidor puede estar iniciando, intenta de nuevo en unos segundos.',
            error: 'NETWORK_ERROR'
          });
        }
      }
      
      console.error('🔍 [AXIOS ERROR] Sin respuesta del servidor', error.message);
      return Promise.reject({
        success: false,
        message: 'Error de conexión con el servidor. Verifica tu conexión a internet.',
        error: 'NETWORK_ERROR'
      });
    } else {
      // Error al configurar la petición
      console.error('🔍 [AXIOS ERROR] Error de configuración', error.message);
      return Promise.reject({
        success: false,
        message: 'Error al realizar la petición',
        error: 'REQUEST_ERROR'
      });
    }
  }
);