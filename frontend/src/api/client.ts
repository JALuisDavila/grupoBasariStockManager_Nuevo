import axios, { type InternalAxiosRequestConfig, type AxiosResponse, type AxiosError } from 'axios';

// ==========================================
// CLIENTE HTTP (AXIOS)
// Configuración centralizada para todas las peticiones al backend
// ==========================================

import { getApiUrl } from '../utils/apiConfig';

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
  (error: AxiosError) => {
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
      // La petición se hizo pero no hubo respuesta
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