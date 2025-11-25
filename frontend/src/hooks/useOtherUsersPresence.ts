import { useState, useEffect, useRef } from 'react';
import { supabase } from '../config/supabase';
import { useAuth } from './useAuth';
import type { UserPresence } from './useUserPresence';

// ==========================================
// HOOK: PRESENCIA DE OTROS USUARIOS
// Recibe y mantiene actualizada la lista de usuarios activos
// con su ubicación y posición del cursor
// ==========================================

export interface OtherUserPresence extends UserPresence {
  isCurrentUser?: boolean;
}

export function useOtherUsersPresence() {
  const { authenticatedUser } = useAuth();
  const [otherUsers, setOtherUsers] = useState<Map<string, OtherUserPresence>>(new Map());
  const channelRef = useRef<any>(null);
  const cleanupTimeoutRef = useRef<Map<string, NodeJS.Timeout>>(new Map());
  const sessionIdRef = useRef<string>(`${Date.now()}-${Math.random()}`);

  useEffect(() => {
    if (!authenticatedUser?.id) return;

    const sessionId = sessionIdRef.current;

    // Canal para recibir presencia de todos los usuarios (mismo canal que useUserPresence)
    const channel = supabase.channel('presence:all-users', {
      config: {
        presence: {
          key: sessionId, // Key único por pestaña
        },
        broadcast: {
          self: true, // Permitir recibir nuestros propios eventos (de otras pestañas)
        },
      },
    });

    // Limpiar usuarios que no han actualizado su presencia en 5 segundos
    const cleanupStaleUsers = (userId: string) => {
      // Limpiar timeout anterior si existe
      const existingTimeout = cleanupTimeoutRef.current.get(userId);
      if (existingTimeout) {
        clearTimeout(existingTimeout);
      }

      // Crear nuevo timeout para limpiar si no hay actualizaciones
      const timeout = setTimeout(() => {
        setOtherUsers((prev) => {
          const updated = new Map(prev);
          updated.delete(userId);
          return updated;
        });
        cleanupTimeoutRef.current.delete(userId);
      }, 5000); // 5 segundos sin actualizaciones = usuario inactivo

      cleanupTimeoutRef.current.set(userId, timeout);
    };

    // Función para actualizar usuarios desde el estado de presencia
    const updateUsersFromPresence = () => {
      const state = channel.presenceState();
      const usersMap = new Map<string, OtherUserPresence>();

      // Procesar todos los estados de presencia
      Object.keys(state).forEach((sessionKey) => {
        const presences = state[sessionKey] as UserPresence[];
        if (presences && presences.length > 0) {
          // Tomar la presencia más reciente
          const latestPresence = presences[presences.length - 1];
          
          // Ignorar nuestra propia sesión (misma pestaña)
          if (latestPresence.sessionId === sessionId) return;
          
          // Solo incluir si tiene menos de 5 segundos
          if (Date.now() - latestPresence.timestamp < 5000) {
            // Usar sessionId como key para permitir múltiples pestañas del mismo usuario
            usersMap.set(sessionKey, {
              ...latestPresence,
              isCurrentUser: latestPresence.userId === authenticatedUser.id,
            });
            
            // Programar limpieza usando sessionKey
            cleanupStaleUsers(sessionKey);
          }
        }
      });

      setOtherUsers((prev) => {
        // Merge con usuarios existentes (mantener los que aún están activos)
        const merged = new Map(prev);
        usersMap.forEach((presence, userId) => {
          merged.set(userId, presence);
        });
        return merged;
      });
    };

    // Escuchar cambios de presencia
    channel
      .on('presence', { event: 'sync' }, () => {
        updateUsersFromPresence();
      })
      .on('presence', { event: 'join' }, ({ key, newPresences }) => {
        // Usuario se unió
        if (key !== sessionId && newPresences && newPresences.length > 0) {
          const presence = newPresences[0] as UserPresence;
          setOtherUsers((prev) => {
            const updated = new Map(prev);
            updated.set(key, {
              ...presence,
              isCurrentUser: presence.userId === authenticatedUser.id,
            });
            return updated;
          });
          cleanupStaleUsers(key);
        }
      })
      .on('presence', { event: 'leave' }, ({ key }) => {
        // Usuario se fue
        if (key !== sessionId) {
          setOtherUsers((prev) => {
            const updated = new Map(prev);
            updated.delete(key);
            return updated;
          });
          
          // Limpiar timeout
          const timeout = cleanupTimeoutRef.current.get(key);
          if (timeout) {
            clearTimeout(timeout);
            cleanupTimeoutRef.current.delete(key);
          }
        }
      })
      .on('presence', { event: 'update' }, () => {
        // Actualización de presencia existente
        updateUsersFromPresence();
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('✅ [PRESENCE] Suscrito a presencia de otros usuarios', { sessionId });
          // Sincronizar estado inicial
          setTimeout(() => updateUsersFromPresence(), 200);
        } else if (status === 'CHANNEL_ERROR') {
          console.error('❌ [PRESENCE] Error en el canal de presencia');
        } else if (status === 'TIMED_OUT') {
          // Solo mostrar una vez
          if (!channelRef.current?._timeoutWarningShown) {
            console.warn('⚠️ [PRESENCE] Timeout - Realtime puede no estar habilitado');
            if (channelRef.current) {
              channelRef.current._timeoutWarningShown = true;
            }
          }
        } else if (status === 'CLOSED') {
          // Solo mostrar una vez para no spamear
          if (!channelRef.current?._closedWarningShown) {
            console.warn('⚠️ [PRESENCE] Canal cerrado - Los cursores no funcionarán sin Realtime habilitado');
            if (channelRef.current) {
              channelRef.current._closedWarningShown = true;
            }
          }
        } else if (import.meta.env.DEV) {
          console.log('🔄 [PRESENCE] Estado del canal:', status);
        }
      });

    channelRef.current = channel;

    // Limpieza
    return () => {
      // Limpiar todos los timeouts
      cleanupTimeoutRef.current.forEach((timeout) => clearTimeout(timeout));
      cleanupTimeoutRef.current.clear();

      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, [authenticatedUser]);

  return {
    otherUsers: Array.from(otherUsers.values()),
    usersOnCurrentPage: Array.from(otherUsers.values()).filter(
      (user) => user.page === window.location.pathname
    ),
  };
}

