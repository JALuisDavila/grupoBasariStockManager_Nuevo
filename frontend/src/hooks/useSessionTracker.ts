import { useEffect, useRef } from 'react';
import { useAuth } from './useAuth';

// ==========================================
// HOOK: SEGUIMIENTO AUTOMÁTICO DE SESIÓN
// Detecta actividad del usuario y actualiza estado en tiempo real
// ==========================================

export function useSessionTracker() {
  const { authenticatedUser } = useAuth();
  const lastActivityRef = useRef<number>(Date.now());
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const isVisibleRef = useRef<boolean>(true);

  // Actualizar estado de sesión en el backend
  const updateSessionStatus = async (status: 'online' | 'offline' | 'idle') => {
    if (!authenticatedUser?.id) return;

    try {
      // Calcular tiempo de actividad
      const tiempoActivo = calcularTiempoActivo(lastActivityRef.current);

      // Construir URL base (evitar duplicación de /api)
      const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      const apiUrl = baseUrl.endsWith('/api') ? baseUrl : `${baseUrl}/api`;

      await fetch(`${apiUrl}/user/update-session`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-id': authenticatedUser.id
        },
        body: JSON.stringify({
          estado_sesion: status,
          ultima_conexion: new Date().toISOString(),
          tiempo_activo: tiempoActivo,
          userId: authenticatedUser.id
        })
      });
    } catch (error) {
      console.error('Error al actualizar estado de sesión:', error);
    }
  };

  // Calcular tiempo de actividad en formato PostgreSQL interval
  const calcularTiempoActivo = (inicio: number): string => {
    const ahora = Date.now();
    const segundos = Math.floor((ahora - inicio) / 1000);
    const horas = Math.floor(segundos / 3600);
    const minutos = Math.floor((segundos % 3600) / 60);
    const segs = segundos % 60;
    
    // Formato PostgreSQL: 'X hours Y minutes Z seconds'
    return `${horas}:${minutos}:${segs}`;
  };

  // Detectar actividad del usuario
  const handleActivity = () => {
    lastActivityRef.current = Date.now();
    
    if (isVisibleRef.current && authenticatedUser) {
      updateSessionStatus('online');
    }
  };

  // Detectar cambio de visibilidad (tab/navegador visible o no)
  const handleVisibilityChange = () => {
    const isVisible = !document.hidden;
    isVisibleRef.current = isVisible;

    if (authenticatedUser) {
      if (isVisible) {
        // Usuario volvió a la pestaña → Actualizar a online inmediatamente
        lastActivityRef.current = Date.now();
        updateSessionStatus('online');
      } else {
        // Usuario cambió de pestaña → Actualizar a idle
        updateSessionStatus('idle');
      }
    }
  };

  // Detectar cuando la ventana obtiene/ pierde el foco
  const handleWindowFocus = () => {
    if (authenticatedUser && document.hasFocus()) {
      // Ventana volvió a tener foco → Usuario reactivó
      lastActivityRef.current = Date.now();
      updateSessionStatus('online');
    }
  };

  const handleWindowBlur = () => {
    if (authenticatedUser) {
      // Ventana perdió el foco → Usuario cambió de app
      // No hacer nada inmediatamente, el visibilitychange lo manejará
    }
  };

  // Detectar cuando el usuario va a cerrar
  const handleBeforeUnload = () => {
    if (authenticatedUser) {
      // Construir URL base (evitar duplicación de /api)
      const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      const apiUrl = baseUrl.endsWith('/api') ? baseUrl : `${baseUrl}/api`;
      
      // Intentar sincronizar antes de cerrar (puede no ejecutarse siempre)
      navigator.sendBeacon(
        `${apiUrl}/user/update-session`,
        JSON.stringify({
          estado_sesion: 'offline',
          ultima_conexion: new Date().toISOString(),
          tiempo_activo: calcularTiempoActivo(lastActivityRef.current),
          userId: authenticatedUser.id
        })
      );
    }
  };

  useEffect(() => {
    if (!authenticatedUser) return;

    // Inicializar estado como online
    lastActivityRef.current = Date.now();
    updateSessionStatus('online');

    // Event listeners para detectar actividad
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    events.forEach(event => {
      document.addEventListener(event, handleActivity);
    });

    // Detectar cambios de visibilidad (tab visible/oculta)
    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    // Detectar cuando la ventana obtiene/pierde el foco
    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('blur', handleWindowBlur);
    
    // Detectar antes de cerrar
    window.addEventListener('beforeunload', handleBeforeUnload);

    // Heartbeat cada 30 segundos para mantener al usuario como "online"
    intervalRef.current = setInterval(() => {
      // Si la pestaña está visible Y hay actividad reciente → ONLINE
      if (isVisibleRef.current && Date.now() - lastActivityRef.current < 60000) {
        updateSessionStatus('online');
      } 
      // Si no hay actividad por más de 5 min y está visible → IDLE
      else if (isVisibleRef.current && Date.now() - lastActivityRef.current > 300000) {
        updateSessionStatus('idle');
      }
      // Si la pestaña NO está visible, el estado ya se actualizó en handleVisibilityChange
    }, 30000);

      // Limpieza
      return () => {
        events.forEach(event => {
          document.removeEventListener(event, handleActivity);
        });
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('focus', handleWindowFocus);
        window.removeEventListener('blur', handleWindowBlur);
        window.removeEventListener('beforeunload', handleBeforeUnload);
        
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
        }

        // Actualizar a offline cuando el componente se desmonta
        // Solo si still authenticated (no fue un logout explícito)
        if (authenticatedUser) {
          updateSessionStatus('offline');
        }
      };
    }, [authenticatedUser]);
  }

