import { useEffect, useState } from 'react';
import { supabase } from '../config/supabase';
import './RealtimeStatus.css';

// ==========================================
// COMPONENTE: INDICADOR DE ESTADO DE REALTIME
// Muestra si Realtime está funcionando correctamente
// ==========================================

export function RealtimeStatus() {
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    let testChannel: any = null;
    let hasChecked = false;

    // Crear un canal de prueba para verificar Realtime Presence
    const checkRealtime = () => {
      if (hasChecked) return; // Evitar múltiples checks
      
      testChannel = supabase.channel(`realtime-test-${Date.now()}`, {
        config: {
          presence: {
            key: `test-${Date.now()}`,
          },
        },
      });

      const timeout = setTimeout(() => {
        if (!hasChecked) {
          hasChecked = true;
          setIsConnected(false);
          if (testChannel) {
            try {
              supabase.removeChannel(testChannel);
            } catch (e) {
              // Ignorar errores al limpiar
            }
          }
        }
      }, 3000); // Timeout de 3 segundos

      testChannel.subscribe((status: string) => {
        if (hasChecked) return;
        
        if (status === 'SUBSCRIBED') {
          hasChecked = true;
          clearTimeout(timeout);
          setIsConnected(true);
          // Limpiar después de un momento
          setTimeout(() => {
            if (testChannel) {
              try {
                testChannel.unsubscribe();
                supabase.removeChannel(testChannel);
              } catch (e) {
                // Ignorar errores
              }
            }
          }, 500);
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          if (!hasChecked) {
            hasChecked = true;
            clearTimeout(timeout);
            setIsConnected(false);
            if (testChannel) {
              try {
                testChannel.unsubscribe();
                supabase.removeChannel(testChannel);
              } catch (e) {
                // Ignorar errores
              }
            }
          }
        }
      });
    };

    // Esperar un poco antes de verificar
    const timer = setTimeout(checkRealtime, 1000);

    return () => {
      clearTimeout(timer);
      if (testChannel) {
        try {
          testChannel.unsubscribe();
          supabase.removeChannel(testChannel);
        } catch (e) {
          // Ignorar errores al limpiar
        }
      }
    };
  }, []);

  // No mostrar nada si está conectado
  if (isConnected === true) {
    return null;
  }

  // Mostrar advertencia si no está conectado
  return (
    <div className="realtime-status">
      <div className="realtime-status-header" onClick={() => setShowDetails(!showDetails)}>
        <span className="realtime-status-icon">⚠️</span>
        <span className="realtime-status-text">
          Realtime no conectado - Los cursores no funcionarán
        </span>
        <span className="realtime-status-toggle">{showDetails ? '▼' : '▶'}</span>
      </div>
      {showDetails && (
        <div className="realtime-status-details">
          <p><strong>Para habilitar los cursores en tiempo real:</strong></p>
          <ol>
            <li>Ve a tu <strong>Supabase Dashboard</strong></li>
            <li>Navega a <strong>Database → Replication</strong></li>
            <li>Activa <strong>Realtime</strong> para tu proyecto</li>
            <li>O verifica en <strong>Settings → API → Realtime</strong></li>
          </ol>
          <p className="realtime-status-note">
            <strong>Nota:</strong> El sistema de online/offline funciona porque usa una conexión diferente.
            Los cursores requieren Realtime habilitado.
          </p>
        </div>
      )}
    </div>
  );
}

