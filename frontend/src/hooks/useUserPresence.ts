import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../config/supabase';
import { useAuth } from './useAuth';

// ==========================================
// HOOK: PRESENCIA DEL USUARIO ACTUAL
// Rastrea la posición del cursor y la página actual
// y la comparte en tiempo real con otros usuarios
// ==========================================

export interface UserPresence {
  userId: string;
  sessionId: string; // ID único por pestaña/sesión
  nombre_completo: string;
  avatar_url: string | null;
  page: string;
  cursor: {
    x: number;
    y: number;
  } | null;
  timestamp: number;
}

export function useUserPresence() {
  const { authenticatedUser } = useAuth();
  const location = useLocation();
  const channelRef = useRef<any>(null);
  const lastCursorUpdateRef = useRef<number>(0);
  const sessionIdRef = useRef<string>(`${Date.now()}-${Math.random()}`);
  const throttleDelay = 100; // Actualizar cursor cada 100ms máximo

  useEffect(() => {
    if (!authenticatedUser?.id) return;

    // Crear canal de broadcast para presencia (compartido para todos)
    // Usamos sessionId como key para permitir múltiples pestañas del mismo usuario
    const channelName = `presence:all-users`;
    const channel = supabase.channel(channelName, {
      config: {
        presence: {
          key: sessionIdRef.current, // Key único por pestaña
        },
      },
    });

    // Variable para saber si el canal está suscrito
    let isSubscribed = false;

    // Enviar presencia (solo si el canal está suscrito)
    const sendPresence = (cursor: { x: number; y: number } | null = null) => {
      if (!isSubscribed) {
        return; // No enviar si no está suscrito
      }

      const presence: UserPresence = {
        userId: authenticatedUser.id,
        sessionId: sessionIdRef.current,
        nombre_completo: authenticatedUser.nombre_completo || authenticatedUser.email || 'Usuario',
        avatar_url: authenticatedUser.avatar_url || null,
        page: location.pathname,
        cursor,
        timestamp: Date.now(),
      };

      try {
        channel.track(presence);
      } catch (error) {
        console.error('❌ [PRESENCE] Error al hacer track:', error);
      }
    };

    // Rastrear movimiento del cursor
    const handleMouseMove = (e: MouseEvent) => {
      const now = Date.now();
      
      // Throttle: solo actualizar cada 100ms
      if (now - lastCursorUpdateRef.current < throttleDelay) {
        return;
      }

      lastCursorUpdateRef.current = now;

      sendPresence({
        x: e.clientX,
        y: e.clientY,
      });
    };

    // Cuando el usuario sale de la página, enviar null
    const handleMouseLeave = () => {
      sendPresence(null);
    };

    // Suscribirse al canal PRIMERO
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        isSubscribed = true;
        console.log('✅ [PRESENCE] Suscrito al canal de presencia', { sessionId: sessionIdRef.current });
        // Ahora sí enviar presencia inicial
        setTimeout(() => sendPresence(null), 100); // Pequeño delay para asegurar que está listo
      } else if (status === 'CHANNEL_ERROR') {
        isSubscribed = false;
        console.error('❌ [PRESENCE] Error en el canal de presencia');
        console.error('💡 Verifica que Realtime esté habilitado en Supabase Dashboard → Database → Replication');
      } else if (status === 'TIMED_OUT') {
        isSubscribed = false;
        console.warn('⚠️ [PRESENCE] Timeout al suscribirse al canal');
        console.warn('💡 El WebSocket puede estar bloqueado o Realtime no está habilitado');
      } else if (status === 'CLOSED') {
        isSubscribed = false;
        // Solo mostrar warning una vez para no spamear la consola
        if (!channelRef.current?._closedWarningShown) {
          console.warn('⚠️ [PRESENCE] Canal cerrado - Realtime puede no estar habilitado');
          console.warn('💡 Para habilitar: Supabase Dashboard → Database → Replication → Activar Realtime');
          if (channelRef.current) {
            channelRef.current._closedWarningShown = true;
          }
        }
      } else {
        // Solo log en desarrollo
        if (import.meta.env.DEV) {
          console.log('🔄 [PRESENCE] Estado del canal:', status);
        }
      }
    });

    // Agregar event listeners
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseleave', handleMouseLeave);

    channelRef.current = channel;

    // Limpieza
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      
      // Remover presencia al desmontar
      if (channelRef.current) {
        channelRef.current.untrack();
        supabase.removeChannel(channelRef.current);
      }
    };
  }, [authenticatedUser, location.pathname]);

  // Actualizar presencia cuando cambia la página (solo si está suscrito)
  useEffect(() => {
    if (channelRef.current && authenticatedUser && channelRef.current.state === 'joined') {
      const presence: UserPresence = {
        userId: authenticatedUser.id,
        sessionId: sessionIdRef.current,
        nombre_completo: authenticatedUser.nombre_completo || authenticatedUser.email || 'Usuario',
        avatar_url: authenticatedUser.avatar_url || null,
        page: location.pathname,
        cursor: null, // Reset cursor al cambiar de página
        timestamp: Date.now(),
      };

      try {
        channelRef.current.track(presence);
      } catch (error) {
        console.error('❌ [PRESENCE] Error al actualizar presencia:', error);
      }
    }
  }, [location.pathname, authenticatedUser]);
}

