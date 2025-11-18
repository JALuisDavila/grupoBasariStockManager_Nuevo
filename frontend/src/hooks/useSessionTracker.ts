import { useEffect, useRef } from 'react';
import { useAuth } from './useAuth';
import { apiClient } from '../api/client';

// ==========================================
// HOOK: SEGUIMIENTO AUTOMÁTICO DE SESIÓN
// Detecta actividad del usuario y actualiza estado en tiempo real
// ==========================================

export function useSessionTracker() {
  const { authenticatedUser } = useAuth();
  const lastActivityRef = useRef<number>(Date.now());
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const isVisibleRef = useRef<boolean>(true);
  const currentStatusRef = useRef<'online' | 'offline' | 'idle'>('online');

  // Actualizar estado de sesión en el backend
  const updateSessionStatus = async (status: 'online' | 'offline' | 'idle', force = false) => {
    if (!authenticatedUser?.id) return;

    // Evitar actualizaciones innecesarias (a menos que sea forzado)
    if (!force && currentStatusRef.current === status) return;

    currentStatusRef.current = status;

    try {
      // Calcular tiempo de actividad
      const tiempoActivo = calcularTiempoActivo(lastActivityRef.current);

      // Usar apiClient para incluir automáticamente headers como x-user-pais
      await apiClient.put('/user/update-session', {
        estado_sesion: status,
        ultima_conexion: new Date().toISOString(),
        tiempo_activo: tiempoActivo,
        userId: authenticatedUser.id
      }, {
        headers: {
          'x-user-id': authenticatedUser.id
        }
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
    const now = Date.now();
    const timeSinceLastActivity = now - lastActivityRef.current;
    
    lastActivityRef.current = now;
    
    // Si el usuario estaba idle y ahora hay actividad → Actualizar inmediatamente
    if (currentStatusRef.current === 'idle' && isVisibleRef.current && authenticatedUser) {
      updateSessionStatus('online');
    }
    // Si han pasado más de 3 segundos desde la última actividad → Actualizar
    // Esto evita demasiadas actualizaciones pero mantiene la respuesta rápida
    else if (isVisibleRef.current && authenticatedUser && timeSinceLastActivity > 3000) {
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
      // Usar sendBeacon para garantizar que la petición se envíe antes de cerrar
      // (sendBeacon no puede usar apiClient, debe usar fetch/beacon directo)
      const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      const apiUrl = baseUrl.endsWith('/api') ? baseUrl : `${baseUrl}/api`;
      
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

    // Heartbeat cada 10 segundos para mantener al usuario como "online" (más responsivo)
    intervalRef.current = setInterval(() => {
      const timeSinceLastActivity = Date.now() - lastActivityRef.current;
      
      // Si la pestaña está visible Y hay actividad reciente (menos de 1 min) → ONLINE
      if (isVisibleRef.current && timeSinceLastActivity < 60000) {
        updateSessionStatus('online');
      } 
      // Si no hay actividad por más de 2 min y está visible → IDLE
      else if (isVisibleRef.current && timeSinceLastActivity > 120000) {
        updateSessionStatus('idle');
      }
      // Si la pestaña NO está visible, el estado ya se actualizó en handleVisibilityChange
    }, 10000); // Reducido de 30s a 10s para mayor responsividad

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

        // NO actualizar a offline aquí si el usuario ya hizo logout
        // El logout() ya actualiza el estado a offline antes de limpiar authenticatedUser
        // Solo actualizar si el componente se desmonta por otra razón (navegación, etc.)
        // pero authenticatedUser todavía existe (no fue logout explícito)
        // Nota: En la mayoría de los casos, si authenticatedUser existe aquí, 
        // significa que el usuario navegó a otra página, no que hizo logout
        // El logout ya maneja la actualización a offline
      };
    }, [authenticatedUser]);
  }

