import { createContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { getUserData, saveUserData, clearUserData, saveUserStatus } from '../utils/storage';
import type { AuthenticatedUser as AuthenticatedUserType } from '../types/auth';
import { apiClient } from '../api/client';

// ==========================================
// CONTEXT DE AUTENTICACIÓN
// Estado global del usuario en toda la app
// ==========================================

// Tipo de datos del usuario (solicitud pendiente)
export interface UserData {
  id_auth: string;  // ID del usuario en Supabase Auth (vacío hasta que admin apruebe)
  email: string;
  provider: 'google' | 'microsoft';
  status: 'pending' | 'approved' | 'rejected';
}

// Usar el tipo del archivo de tipos principal
export type AuthenticatedUser = AuthenticatedUserType;

// Tipo del contexto
interface AuthContextType {
  user: UserData | null;
  authenticatedUser: AuthenticatedUser | null;
  isAuthenticated: boolean;
  setUser: (user: UserData) => void;
  setAuthenticatedUser: (user: AuthenticatedUser) => void;
  updateStatus: (status: 'pending' | 'approved' | 'rejected') => void;
  logout: () => void;
}

// Crear el contexto
export const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ==========================================
// PROVIDER DEL CONTEXTO
// ==========================================

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUserState] = useState<UserData | null>(null);
  const [authenticatedUser, setAuthenticatedUserState] = useState<AuthenticatedUser | null>(null);

  // Cargar datos del usuario desde localStorage al iniciar
  useEffect(() => {
    const storedData = getUserData();
    
    // Solo requerimos email y status, id_auth puede estar vacío si aún no se aprueba
    if (storedData.email && storedData.provider && storedData.status) {
      setUserState({
        id_auth: storedData.id_auth || '', // Puede estar vacío si aún no se aprueba
        email: storedData.email,
        provider: storedData.provider as 'google' | 'microsoft',
        status: storedData.status as 'pending' | 'approved' | 'rejected',
      });
    }

    // Cargar usuario autenticado desde sessionStorage (independiente por pestaña)
    const authUserData = sessionStorage.getItem('authenticated_user');
    if (authUserData) {
      try {
        setAuthenticatedUserState(JSON.parse(authUserData));
      } catch (error) {
        sessionStorage.removeItem('authenticated_user');
      }
    }
  }, []);

  // Función para establecer el usuario (solicitud)
  const setUser = (userData: UserData) => {
    setUserState(userData);
    saveUserData({
      id_auth: userData.id_auth,
      email: userData.email,
      provider: userData.provider,
      status: userData.status,
    });
  };

  // Función para establecer usuario autenticado (login exitoso)
  const setAuthenticatedUser = (authUser: AuthenticatedUser) => {
    setAuthenticatedUserState(authUser);
    // Usar sessionStorage para que cada pestaña tenga su propia sesión
    sessionStorage.setItem('authenticated_user', JSON.stringify(authUser));
  };

  // Función para actualizar solo el estado
  const updateStatus = (status: 'pending' | 'approved' | 'rejected') => {
    if (user) {
      const updatedUser = { ...user, status };
      setUserState(updatedUser);
      saveUserStatus(status);
    }
  };

  // Función para cerrar sesión
  const logout = async () => {
    // Actualizar estado a offline antes de cerrar sesión
    if (authenticatedUser) {
      try {
        // Calcular tiempo de actividad antes de cerrar
        const tiempoActivo = '0 seconds'; // Se calcula en el backend si es necesario
        
        // Usar apiClient para incluir automáticamente headers como x-user-pais
        await apiClient.put('/user/update-session', {
          estado_sesion: 'offline',
          ultima_conexion: new Date().toISOString(),
          tiempo_activo: tiempoActivo,
          userId: authenticatedUser.id
        }, {
          headers: {
            'x-user-id': authenticatedUser.id
          }
        });
        
        console.log('✅ Estado de sesión actualizado a offline');
      } catch (error) {
        console.error('Error al actualizar estado de sesión:', error);
        // Continuar con el logout incluso si falla la actualización
      }
    }
    
    // Limpiar estados locales
    setUserState(null);
    setAuthenticatedUserState(null);
    clearUserData();
    // Limpiar sessionStorage (sesión independiente por pestaña)
    sessionStorage.removeItem('authenticated_user');
    
    console.log('✅ Sesión cerrada correctamente');
  };

  const value: AuthContextType = {
    user,
    authenticatedUser,
    isAuthenticated: authenticatedUser !== null,
    setUser,
    setAuthenticatedUser,
    updateStatus,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}