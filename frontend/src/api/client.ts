import axios from 'axios';

// ==========================================
// CLIENTE HTTP (AXIOS)
// Configuración centralizada para todas las peticiones al backend
// ==========================================

// Obtener URL del backend desde .env
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Crear instancia de Axios con configuración base
export const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, // 10 segundos
});

// Interceptor para agregar token en cada request (si existe)
apiClient.interceptors.request.use(
  (config: any) => {
    // Aquí se agregaría el token si fuera necesario
    // const token = getAuthToken();
    // if (token) {
    //   config.headers.Authorization = `Bearer ${token}`;
    // }
    return config;
  },
  (error: any) => {
    return Promise.reject(error);
  }
);

// Interceptor para manejar respuestas y errores
apiClient.interceptors.response.use(
  (response: any) => {
    // Retornar solo la data
    return response.data;
  },
  (error: any) => {
    // Manejo de errores simplificado
    console.log('🔍 [AXIOS ERROR]', error.response?.status, error.response?.data);
    
    if (error.response) {
      // El servidor respondió con un error
      return Promise.reject(error.response.data);
    } else {
      // Error de conexión
      return Promise.reject({
        success: false,
        message: 'Error de conexión con el servidor',
      });
    }
  }
);