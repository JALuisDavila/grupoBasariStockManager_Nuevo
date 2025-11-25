import { useState, useEffect } from 'react';
import { getBaseApiUrl } from '../utils/apiConfig';
import { supabase } from '../config/supabase';
import { isAdminGlobal, isAdminRegional } from '../utils/permissions';

export interface OnlineUser {
  id: string;
  nombre_completo: string;
  email: string;
  avatar_url: string | null;
  estado_sesion: 'online' | 'idle' | 'offline';
  ultima_conexion: string;
}

export function useOnlineUsers() {
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOnlineUsers = async () => {
    try {
      setLoading(true);
      
      // Obtener userId del sessionStorage (donde se guarda después del login)
      const authUser = sessionStorage.getItem('authenticated_user');
      if (!authUser) {
        setError(null); // No mostrar error si no hay usuario autenticado
        setOnlineUsers([]);
        setLoading(false);
        return;
      }

      const userData = JSON.parse(authUser);
      
      // Verificar que tenga el id (auth_supabase_id)
      if (!userData.id) {
        setError(null);
        setOnlineUsers([]);
        setLoading(false);
        return;
      }

      // ⚠️ IMPORTANTE: Solo usuarios con permisos de admin pueden ver otros usuarios
      // Si el usuario no es admin, no hacer la petición y devolver array vacío
      // Normalizar el rol a minúsculas para evitar problemas de formato
      const userRole = userData.rol?.toLowerCase()?.trim();
      const isAdmin = isAdminGlobal(userRole) || isAdminRegional(userRole);
      
      if (!userRole || !isAdmin) {
        // No es admin, no hacer la petición
        setOnlineUsers([]);
        setError(null);
        setLoading(false);
        return;
      }
      
      // Construir URL base usando helper
      const baseUrl = getBaseApiUrl();
      const apiUrl = `${baseUrl}/api`;
      
      // Obtener país del usuario (si está disponible)
      const pais = userData.pais || 'mexico';
      
      const response = await fetch(`${apiUrl}/admin/confirmed-users`, {
        headers: {
          'X-User-Id': userData.id,
          'X-User-Pais': pais
        }
      });
      
      // Si el servidor responde con 403 (Forbidden), significa que no tiene permisos
      // Manejar esto silenciosamente sin mostrar error
      if (response.status === 403) {
        setOnlineUsers([]);
        setError(null);
        setLoading(false);
        return;
      }
      
      if (!response.ok) {
        // Solo mostrar error si no es 403
        throw new Error('Error al obtener usuarios');
      }

      const data = await response.json();
      
      if (data.success && data.data) {
        // Filtrar usuarios online Y idle (activos)
        // EXCLUIR: offline_inactividad (usuarios inactivos por más de 2 horas)
        // EXCLUIR: offline (usuarios desconectados)
        const activeUsers = data.data.filter((user: OnlineUser) => 
          user.estado_sesion === 'online' || user.estado_sesion === 'idle'
        );
        
        setOnlineUsers(activeUsers);
        setError(null);
      } else {
        setOnlineUsers([]);
        setError(null);
      }
    } catch (err) {
      // Solo mostrar error si no es un error de permisos
      const errorMessage = err instanceof Error ? err.message : 'Error desconocido';
      if (!errorMessage.includes('403') && !errorMessage.includes('Forbidden')) {
        setError(errorMessage);
      } else {
        setError(null);
      }
      setOnlineUsers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Verificar si el usuario es admin antes de hacer cualquier cosa
    const authUser = sessionStorage.getItem('authenticated_user');
    if (!authUser) {
      setLoading(false);
      return;
    }

    const userData = JSON.parse(authUser);
    const userRole = userData.rol?.toLowerCase()?.trim();
    const isAdmin = isAdminGlobal(userRole) || isAdminRegional(userRole);

    // Si no es admin, no hacer nada (ni petición ni suscripción)
    if (!userRole || !isAdmin) {
      setLoading(false);
      return;
    }

    // Solo si es admin, hacer la petición inicial
    const timer = setTimeout(() => {
      fetchOnlineUsers();
    }, 100);

    // Suscripción a Supabase Realtime sobre la tabla perfiles
    // Solo suscribirse si el usuario es admin
    const channel = supabase
      .channel('online-users-perfiles')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'perfiles'
        },
        () => {
          // Verificar permisos nuevamente antes de hacer la petición
          const currentAuthUser = sessionStorage.getItem('authenticated_user');
          if (!currentAuthUser) return;
          
          const currentUserData = JSON.parse(currentAuthUser);
          const currentUserRole = currentUserData.rol?.toLowerCase()?.trim();
          const currentIsAdmin = isAdminGlobal(currentUserRole) || isAdminRegional(currentUserRole);
          
          if (currentIsAdmin) {
            // Solo hacer la petición si sigue siendo admin
            fetchOnlineUsers();
          }
        }
      )
      .subscribe();

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, []);

  return { onlineUsers, loading, error, refresh: fetchOnlineUsers };
}

