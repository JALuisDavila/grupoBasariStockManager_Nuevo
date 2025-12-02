import { useEffect, useRef } from 'react';
import { useAuth } from './useAuth';
import { supabase } from '../config/supabase';

// ==========================================
// HOOK: SEGUIMIENTO AUTOMÁTICO DE SESIÓN
// Detecta actividad del usuario y actualiza estado en tiempo real
// ==========================================

// 2 horas en milisegundos → para "offline por inactividad"
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

export function useSessionTracker() {
  const { authenticatedUser } = useAuth();
  const lastActivityRef = useRef<number>(Date.now());
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const isVisibleRef = useRef<boolean>(true);
  const currentStatusRef = useRef<'online' | 'offline' | 'idle'>('online');

  // Actualizar estado de sesión directamente en Supabase (tabla perfiles, vía RLS)
  const updateSessionStatus = async (status: 'online' | 'offline' | 'idle', force = false) => {
    if (!authenticatedUser?.id) return;

    // Evitar actualizaciones innecesarias (a menos que sea forzado)
    if (!force && currentStatusRef.current === status) return;

    currentStatusRef.current = status;

    try {
      // Calcular tiempo de actividad
      const tiempoActivo = calcularTiempoActivo(lastActivityRef.current);

      await supabase
        .from('perfiles')
        .update({
          estado_sesion: status,
          ultima_conexion: new Date().toISOString(),
          tiempo_activo: tiempoActivo
        })
        .eq('id', authenticatedUser.id);
    } catch (error) {
      console.error('Error al actualizar estado de sesión:', error);
    }
  };

  // Calcular tiempo de actividad en formato "horas:minutos:segundos"
  const calcularTiempoActivo = (inicio: number): string => {
    const ahora = Date.now();
    const segundos = Math.floor((ahora - inicio) / 1000);
    const horas = Math.floor(segundos / 3600);
    const minutos = Math.floor((segundos % 3600) / 60);
    const segs = segundos % 60;

    return `${horas}:${minutos}:${segs}`;
  };

  // Detectar actividad del usuario
  const handleActivity = () => {
    const now = Date.now();
    const timeSinceLastActivity = now - lastActivityRef.current;

    lastActivityRef.current = now;

    // Si el usuario estaba idle u offline (por inactividad) y ahora hay actividad → ONLINE inmediato
    if (
      (currentStatusRef.current === 'idle' || currentStatusRef.current === 'offline') &&
      isVisibleRef.current &&
      authenticatedUser
    ) {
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
        // Usuario cambió de pestaña → Pasamos a idle (la sesión sigue abierta)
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
      // Mejor esfuerzo: marcar offline antes de cerrar pestaña
      // (no es garantizado, pero evitamos depender del backend)
      updateSessionStatus('offline', true);
    }
  };

  useEffect(() => {
    if (!authenticatedUser) return;

    // Inicializar estado como online
    lastActivityRef.current = Date.now();
    updateSessionStatus('online', true);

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

    // Heartbeat cada 10 segundos:
    // - Mantener ONLINE si hay actividad reciente
    // - Pasar a IDLE si lleva un rato sin actividad
    // - Pasar a OFFLINE por inactividad si superó las 2 horas sin ninguna señal
    intervalRef.current = setInterval(() => {
      const timeSinceLastActivity = Date.now() - lastActivityRef.current;

      // 1) Si ya pasaron más de 2 horas sin actividad → OFFLINE por inactividad
      if (timeSinceLastActivity >= TWO_HOURS_MS) {
        // Importante: esto NO cierra la sesión, solo marca al usuario como offline
        updateSessionStatus('offline');
        return;
      }

      // 2) Si la pestaña está visible Y hay actividad reciente (menos de 1 min) → ONLINE
      if (isVisibleRef.current && timeSinceLastActivity < 60000) {
        updateSessionStatus('online');
      }
      // 3) Si no hay actividad por más de 2 min y está visible → IDLE
      else if (isVisibleRef.current && timeSinceLastActivity > 120000) {
        updateSessionStatus('idle');
      }
      // Si la pestaña NO está visible, el estado ya se actualizó en handleVisibilityChange
    }, 10000);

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
    };
  }, [authenticatedUser]);
}


