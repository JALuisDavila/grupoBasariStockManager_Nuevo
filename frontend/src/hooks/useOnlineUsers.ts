import { useState, useEffect } from 'react';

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
      
      // Obtener userId del localStorage
      const authUser = localStorage.getItem('authenticated_user');
      if (!authUser) {
        setError('Usuario no autenticado');
        setLoading(false);
        return;
      }

      const userData = JSON.parse(authUser);
      
      // Construir URL base (evitar duplicación de /api)
      const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      const apiUrl = baseUrl.endsWith('/api') ? baseUrl : `${baseUrl}/api`;
      
      const response = await fetch(`${apiUrl}/admin/confirmed-users`, {
        headers: {
          'X-User-Id': userData.id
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
    fetchOnlineUsers();
    
    // Actualizar cada 30 segundos
    const interval = setInterval(fetchOnlineUsers, 30000);
    
    return () => clearInterval(interval);
  }, []);

  return { onlineUsers, loading, error, refresh: fetchOnlineUsers };
}

