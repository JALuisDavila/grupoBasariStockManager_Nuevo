import { useState, useEffect } from 'react';
import { getBaseApiUrl } from '../utils/apiConfig';
import { supabase } from '../config/supabase';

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
        setError('Usuario no autenticado');
        setLoading(false);
        return;
      }

      const userData = JSON.parse(authUser);
      
      // Verificar que tenga el id (auth_supabase_id)
      if (!userData.id) {
        setError('Usuario no tiene ID válido');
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
      
      if (!response.ok) {
        throw new Error('Error al obtener usuarios');
      }

      const data = await response.json();
      
      if (data.success && data.data) {
        // Filtrar usuarios online Y idle (activos)
        const activeUsers = data.data.filter((user: OnlineUser) => 
          user.estado_sesion === 'online' || user.estado_sesion === 'idle'
        );
        
        setOnlineUsers(activeUsers);
        setError(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Carga inicial desde el backend (mantiene la lógica de roles y país)
    fetchOnlineUsers();

    // Suscripción a Supabase Realtime sobre la tabla perfiles
    // Cada vez que cambie un perfil (por ejemplo, estado_sesion) volvemos a consultar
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
          // Recalcular lista de usuarios activos cuando haya cambios
          fetchOnlineUsers();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return { onlineUsers, loading, error, refresh: fetchOnlineUsers };
}

