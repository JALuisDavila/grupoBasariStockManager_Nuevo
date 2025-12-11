import { useEffect, useRef } from 'react';
import { getBaseApiUrl } from '../utils/apiConfig';

// ==========================================
// HOOK: DETECTOR DE CIERRE DE PESTAÑA/NAVEGADOR
// Usa navigator.sendBeacon() para actualizar estado a offline
// cuando el usuario cierra la pestaña o el navegador
// ==========================================

export function useOfflineBeacon(userId: string | null) {
  const userIdRef = useRef<string | null>(userId);

  // Actualizar ref cuando cambia userId
  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  useEffect(() => {
    if (!userId) return;

    const handleBeforeUnload = () => {
      // Usar sendBeacon para enviar el estado offline antes de que la página se cierre
      const baseUrl = getBaseApiUrl();
      const beaconUrl = `${baseUrl}/api/user/beacon-offline`;

      // Preparar datos para sendBeacon
      const data = JSON.stringify({
        userId: userIdRef.current
      });

      // sendBeacon solo acepta Blob, FormData o string
      // Usamos Blob con Content-Type application/json
      const blob = new Blob([data], { type: 'application/json' });

      // Enviar con sendBeacon (más confiable que fetch para cierre de página)
      const sent = navigator.sendBeacon(beaconUrl, blob);

      if (import.meta.env.DEV) {
        if (sent) {
          console.log('✅ [BEACON] Estado offline enviado correctamente');
        } else {
          console.warn('⚠️ [BEACON] No se pudo enviar el estado offline');
        }
      }
    };

    // Agregar listener
    window.addEventListener('beforeunload', handleBeforeUnload);

    // Limpieza
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [userId]);
}

