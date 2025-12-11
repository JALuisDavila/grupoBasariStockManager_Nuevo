/* eslint-disable react-refresh/only-export-components */
import { createContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { getUserData, saveUserData, clearUserData, saveUserStatus } from '../utils/storage';
import type { AuthenticatedUser as AuthenticatedUserType } from '../types/auth';
import { supabase } from '../config/supabase';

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
      } catch {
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
    // Actualizar estado a offline en el backend antes de cerrar sesión
    if (authenticatedUser?.id) {
      const userId = authenticatedUser.id;
      const userEmail = authenticatedUser.email || '';
      
      // Usar el endpoint del backend que siempre funciona (usa service_role_key)
      try {
        const baseUrl = getBaseApiUrl();

        const response = await fetch(`${baseUrl}/api/user/update-session-status`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Id': userId,
            'X-User-Email': userEmail,
          },
          body: JSON.stringify({
            estado_sesion: 'offline',
            ultima_conexion: new Date().toISOString(),
            tiempo_activo: '0:0:0'
          }),
        });

        if (response.ok) {
          console.log('✅ Estado de sesión actualizado a offline (Backend)');
        } else {
          const errorData = await response.json().catch(() => ({}));
          console.error('Error al actualizar estado de sesión:', errorData);
        }
      } catch (error) {
        console.error('Error al actualizar estado de sesión en backend:', error);
        // Continuar con el logout incluso si falla
      }

      try {
        // Cerrar sesión de Supabase Auth en el cliente
        await supabase.auth.signOut();
      } catch (error) {
        console.error('Error al cerrar sesión de Supabase Auth:', error);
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