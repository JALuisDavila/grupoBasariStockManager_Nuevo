import { useContext } from 'react';
import { AuthContext } from '../contexts/authContext';

// ==========================================
// HOOK DE AUTENTICACIÓN
// Facilita el uso del AuthContext en componentes
// ==========================================

/**
 * Hook personalizado para acceder al contexto de autenticación
 * 
 * @returns Objeto con:
 *   - user: Datos del usuario actual (o null)
 *   - isAuthenticated: boolean indicando si hay usuario logueado
 *   - setUser: Función para establecer el usuario
 *   - updateStatus: Función para actualizar solo el estado
 *   - logout: Función para cerrar sesión
 * 
 * @throws Error si se usa fuera de un AuthProvider
 * 
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { user, isAuthenticated, setUser } = useAuth();
 *   
 *   if (!isAuthenticated) {
 *     return <div>No autenticado</div>;
 *   }
 *   
 *   return <div>Hola {user.email}</div>;
 * }
 * ```
 */
export function useAuth() {
  const context = useContext(AuthContext);

  if (context === undefined) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider');
  }

  return context;
}