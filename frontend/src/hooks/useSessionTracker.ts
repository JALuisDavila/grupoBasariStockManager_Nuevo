import { useEffect, useRef } from 'react';
import { useAuth } from './useAuth';
import { supabase } from '../config/supabase';
import { getBaseApiUrl } from '../utils/apiConfig';
import { useOfflineBeacon } from './useOfflineBeacon';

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
  const currentStatusRef = useRef<'online' | 'offline' | 'idle' | 'offline_inactividad'>('online');
  const idleStartTimeRef = useRef<number | null>(null); // Timestamp cuando se puso en idle

  // Activar sendBeacon para detectar cierre de pestaña/navegador
  useOfflineBeacon(authenticatedUser?.id || null);

  // Actualizar estado de sesión directamente en Supabase (tabla perfiles, vía RLS)
  const updateSessionStatus = async (status: 'online' | 'offline' | 'idle' | 'offline_inactividad', force = false) => {
    if (!authenticatedUser?.id) {
      console.warn('⚠️ [SESSION] No hay authenticatedUser, no se puede actualizar estado');
      return;
    }

    // Evitar actualizaciones innecesarias (a menos que sea forzado)
    if (!force && currentStatusRef.current === status) return;

    currentStatusRef.current = status;

    try {
      // Verificar que haya sesión de Supabase Auth activa
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        console.warn('⚠️ [SESSION] No hay sesión de Supabase Auth activa');
        // Intentar usar el backend como fallback
        await updateStatusViaBackend(status);
        return;
      }

      // Calcular tiempo de actividad
      const tiempoActivo = calcularTiempoActivo(lastActivityRef.current);

      const { data, error } = await supabase
        .from('perfiles')
        .update({
          estado_sesion: status,
          ultima_conexion: new Date().toISOString(),
          tiempo_activo: tiempoActivo
        })
        .eq('id', authenticatedUser.id)
        .select();

      if (error) {
        console.error('❌ [SESSION] Error al actualizar estado en Supabase:', error);
        console.error('❌ [SESSION] Detalles:', {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code
        });
        
        // Fallback: usar backend
        await updateStatusViaBackend(status);
      } else {
        if (import.meta.env.DEV) {
          console.log(`✅ [SESSION] Estado actualizado a: ${status}`, data);
        }
      }
    } catch (error) {
      console.error('❌ [SESSION] Error al actualizar estado de sesión:', error);
      // Fallback: usar backend
      await updateStatusViaBackend(status);
    }
  };

  // Función auxiliar para actualizar estado vía backend
  const updateStatusViaBackend = async (status: 'online' | 'offline' | 'idle' | 'offline_inactividad') => {
    if (!authenticatedUser?.id) return;

    try {
      const baseUrl = getBaseApiUrl();
      const response = await fetch(`${baseUrl}/api/user/update-session-status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': authenticatedUser.id,
          'X-User-Email': authenticatedUser.email || '',
        },
        body: JSON.stringify({
          estado_sesion: status,
          ultima_conexion: new Date().toISOString(),
        }),
      });

      if (!response.ok) {
        throw new Error(`Backend responded with ${response.status}`);
      }

      if (import.meta.env.DEV) {
        console.log(`✅ [SESSION] Estado actualizado vía backend: ${status}`);
      }
    } catch (error) {
      console.error('❌ [SESSION] Error al actualizar estado vía backend:', error);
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

    // Si el usuario estaba idle, offline_inactividad u offline (por inactividad) y ahora hay actividad → ONLINE inmediato
    if (
      (currentStatusRef.current === 'idle' || 
       currentStatusRef.current === 'offline_inactividad' || 
       currentStatusRef.current === 'offline') &&
      isVisibleRef.current &&
      authenticatedUser
    ) {
      // Resetear el tiempo de idle cuando vuelve a online
      idleStartTimeRef.current = null;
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
        // Guardar el timestamp cuando se puso en idle
        idleStartTimeRef.current = Date.now();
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

  // Nota: El manejo de beforeunload ahora se hace en useOfflineBeacon con sendBeacon
  // que es más confiable para cierre de pestaña/navegador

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

    // Nota: El manejo de beforeunload se hace en useOfflineBeacon con sendBeacon

    // Heartbeat cada 10 segundos:
    // - Mantener ONLINE si hay actividad reciente
    // - Pasar a IDLE si lleva un rato sin actividad
    // - Pasar a OFFLINE_INACTIVIDAD si lleva más de 2 horas en IDLE
    intervalRef.current = setInterval(() => {
      const timeSinceLastActivity = Date.now() - lastActivityRef.current;
      const now = Date.now();

      // 1) Si el usuario está en IDLE y ya pasaron más de 2 horas desde que se puso en idle
      // → Cambiar a OFFLINE_INACTIVIDAD (NO cierra la sesión, solo se oculta del navbar)
      if (currentStatusRef.current === 'idle' && idleStartTimeRef.current !== null) {
        const timeInIdle = now - idleStartTimeRef.current;
        if (timeInIdle >= TWO_HOURS_MS) {
          updateSessionStatus('offline_inactividad');
          return;
        }
      }

      // 2) Si la pestaña está visible Y hay actividad reciente (menos de 1 min) → ONLINE
      if (isVisibleRef.current && timeSinceLastActivity < 60000) {
        // Si estaba en offline_inactividad, resetear el contador de idle
        if (currentStatusRef.current === 'offline_inactividad') {
          idleStartTimeRef.current = null;
        }
        updateSessionStatus('online');
      }
      // 3) Si no hay actividad por más de 2 min y está visible → IDLE
      else if (isVisibleRef.current && timeSinceLastActivity > 120000) {
        // Si no estaba en idle, guardar el timestamp
        if (currentStatusRef.current !== 'idle') {
          idleStartTimeRef.current = Date.now();
        }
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
      // Nota: beforeunload se maneja en useOfflineBeacon

      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }

      // Actualizar a offline cuando el componente se desmonta
      // Esto cubre: cierre de pestaña, cierre de navegador, logout, navegación
      if (authenticatedUser?.id) {
        // Usar una función async sin await para no bloquear la limpieza
        const userId = authenticatedUser.id;
        const tiempoActivo = calcularTiempoActivo(lastActivityRef.current);
        
        // Intentar actualizar con fetch keepalive (más confiable)
        const updateOffline = async () => {
          try {
            await supabase
              .from('perfiles')
              .update({
                estado_sesion: 'offline',
                ultima_conexion: new Date().toISOString(),
                tiempo_activo: tiempoActivo
              })
              .eq('id', userId);
          } catch (error) {
            // Si falla, intentar con fetch keepalive como último recurso
            try {
              const url = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/perfiles?id=eq.${userId}`;
              const data = JSON.stringify({
                estado_sesion: 'offline',
                ultima_conexion: new Date().toISOString(),
                tiempo_activo: tiempoActivo
              });
              const headers = {
                'Content-Type': 'application/json',
                'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
                'Prefer': 'return=minimal'
              };
              
              fetch(url, {
                method: 'PATCH',
                headers: headers,
                body: data,
                keepalive: true
              }).catch(() => {
                // Ignorar errores
              });
            } catch (e) {
              // Ignorar errores finales
            }
          }
        };
        
        updateOffline();
      }
    };
  }, [authenticatedUser]);
}


