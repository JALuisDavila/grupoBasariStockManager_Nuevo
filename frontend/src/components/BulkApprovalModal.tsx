import { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { getMovementLabel } from '../utils/movementLabels';
import { useCountry } from '../hooks/useCountry';
import '../styles/BulkApprovalModal.css';

interface BulkApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  userId: string;
}

interface ResumenPendientes {
  total_pendientes: number;
  por_tipo: Record<string, number>;
  envios_full: {
    numeros_envio: string[];
    pendientes_por_envio: Record<string, number>;
  };
}

export function BulkApprovalModal({ isOpen, onClose, onSuccess, userId }: BulkApprovalModalProps) {
  const { paisSeleccionado } = useCountry();
  const [resumen, setResumen] = useState<ResumenPendientes | null>(null);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadResumen();
    }
  }, [isOpen]);

  const loadResumen = async () => {
    setLoading(true);
    try {
      const response = await apiClient.get('/movements/pending-summary');
      console.log('📊 Respuesta resumen pendientes:', response);
      
      // El apiClient ya extrae .data, entonces response ES el data
      if (response.success) {
        setResumen(response.data);
        console.log('✅ Resumen cargado:', response.data);
      } else {
        console.error('❌ Error en respuesta:', response.message);
      }
    } catch (error) {
      console.error('❌ Error al cargar resumen de pendientes:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApproveAll = async () => {
    if (!window.confirm(`¿Estás seguro de aprobar TODOS los ${resumen?.total_pendientes || 0} movimientos pendientes?\n\nEsta acción no se puede deshacer.`)) {
      return;
    }

    setProcessing(true);
    try {
      const response = await apiClient.post('/movements/approve-all', {
        aprobado_por: userId
      });

      if (response.success) {
        alert(`✅ ${response.message}\n\n${response.data.aprobados} movimientos aprobados exitosamente.`);
        onSuccess();
        onClose();
      } else {
        alert(`❌ Error: ${response.message}`);
      }
    } catch (error: any) {
      console.error('Error al aprobar todos:', error);
      alert(`❌ Error al aprobar movimientos: ${error.response?.data?.message || error.message}`);
    } finally {
      setProcessing(false);
    }
  };

  const handleRejectAll = async () => {
    const motivo = window.prompt(`¿Por qué rechazas TODOS los ${resumen?.total_pendientes || 0} movimientos pendientes?\n\n⚠️ PRECAUCIÓN: Esta es una acción peligrosa.`);
    
    if (!motivo || motivo.trim() === '') {
      alert('❌ Debes proporcionar un motivo para el rechazo masivo');
      return;
    }

    if (!window.confirm(`⚠️ CONFIRMACIÓN FINAL\n\n¿Estás COMPLETAMENTE SEGURO de rechazar todos los movimientos?\n\nEsto rechazará ${resumen?.total_pendientes || 0} movimientos y devolverá las reservas al stock.`)) {
      return;
    }

    setProcessing(true);
    try {
      const response = await apiClient.post('/movements/reject-all', {
        aprobado_por: userId,
        motivo
      });

      if (response.success) {
        alert(`✅ ${response.message}\n\n${response.data.rechazados} movimientos rechazados.`);
        onSuccess();
        onClose();
      } else {
        alert(`❌ Error: ${response.message}`);
      }
    } catch (error: any) {
      console.error('Error al rechazar todos:', error);
      alert(`❌ Error al rechazar movimientos: ${error.response?.data?.message || error.message}`);
    } finally {
      setProcessing(false);
    }
  };

  const handleApproveByType = async (tipoMovimiento: string, cantidad: number) => {
    const tipoLabel = getMovementLabel(tipoMovimiento, paisSeleccionado);
    
    if (!window.confirm(`¿Aprobar los ${cantidad} movimientos pendientes de tipo "${tipoLabel}"?`)) {
      return;
    }

    setProcessing(true);
    try {
      const response = await apiClient.post('/movements/approve-by-type', {
        tipo_movimiento: tipoMovimiento,
        aprobado_por: userId
      });

      if (response.success) {
        alert(`✅ ${response.message}`);
        loadResumen(); // Recargar resumen
        onSuccess(); // Actualizar lista principal
      } else {
        alert(`❌ Error: ${response.message}`);
      }
    } catch (error: any) {
      console.error('Error al aprobar por tipo:', error);
      alert(`❌ Error: ${error.response?.data?.message || error.message}`);
    } finally {
      setProcessing(false);
    }
  };

  const handleRejectByType = async (tipoMovimiento: string, cantidad: number) => {
    const tipoLabel = getMovementLabel(tipoMovimiento, paisSeleccionado);
    const motivo = window.prompt(`¿Por qué rechazas los ${cantidad} movimientos de tipo "${tipoLabel}"?`);
    
    if (!motivo || motivo.trim() === '') {
      alert('❌ Debes proporcionar un motivo para el rechazo');
      return;
    }

    setProcessing(true);
    try {
      const response = await apiClient.post('/movements/reject-by-type', {
        tipo_movimiento: tipoMovimiento,
        aprobado_por: userId,
        motivo
      });

      if (response.success) {
        alert(`✅ ${response.message}`);
        loadResumen(); // Recargar resumen
        onSuccess(); // Actualizar lista principal
      } else {
        alert(`❌ Error: ${response.message}`);
      }
    } catch (error: any) {
      console.error('Error al rechazar por tipo:', error);
      alert(`❌ Error: ${error.response?.data?.message || error.message}`);
    } finally {
      setProcessing(false);
    }
  };

  const handleApproveByEnvio = async (numeroEnvio: string, cantidad: number) => {
    if (!window.confirm(`¿Aprobar los ${cantidad} movimientos del envío Full "${numeroEnvio}"?`)) {
      return;
    }

    setProcessing(true);
    try {
      const response = await apiClient.post('/movements/approve-by-envio', {
        numero_envio_full: numeroEnvio,
        aprobado_por: userId
      });

      if (response.success) {
        alert(`✅ ${response.message}`);
        loadResumen(); // Recargar resumen
        onSuccess(); // Actualizar lista principal
      } else {
        alert(`❌ Error: ${response.message}`);
      }
    } catch (error: any) {
      console.error('Error al aprobar por envío:', error);
      alert(`❌ Error: ${error.response?.data?.message || error.message}`);
    } finally {
      setProcessing(false);
    }
  };

  const handleRejectByEnvio = async (numeroEnvio: string, cantidad: number) => {
    const motivo = window.prompt(`¿Por qué rechazas los ${cantidad} movimientos del envío Full "${numeroEnvio}"?`);
    
    if (!motivo || motivo.trim() === '') {
      alert('❌ Debes proporcionar un motivo para el rechazo');
      return;
    }

    setProcessing(true);
    try {
      const response = await apiClient.post('/movements/reject-by-envio', {
        numero_envio_full: numeroEnvio,
        aprobado_por: userId,
        motivo
      });

      if (response.success) {
        alert(`✅ ${response.message}`);
        loadResumen(); // Recargar resumen
        onSuccess(); // Actualizar lista principal
      } else {
        alert(`❌ Error: ${response.message}`);
      }
    } catch (error: any) {
      console.error('Error al rechazar por envío:', error);
      alert(`❌ Error: ${error.response?.data?.message || error.message}`);
    } finally {
      setProcessing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="bulk-approval-modal-overlay" onClick={onClose}>
      <div className="bulk-approval-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="bulk-approval-modal-header">
          <h2 className="bulk-approval-modal-title">⚡ Aprobación Masiva de Movimientos</h2>
          <button className="bulk-approval-close-btn" onClick={onClose} disabled={processing}>
            ✕
          </button>
        </div>

        {/* Loading */}
        {loading && (
          <div className="bulk-approval-loading">
            <div className="bulk-approval-spinner"></div>
            <p className="bulk-approval-loading-text">Cargando movimientos pendientes...</p>
          </div>
        )}

        {/* Sin pendientes */}
        {!loading && resumen && resumen.total_pendientes === 0 && (
          <div className="bulk-approval-empty">
            <div className="bulk-approval-empty-icon">✅</div>
            <p className="bulk-approval-empty-text">No hay movimientos pendientes</p>
          </div>
        )}

        {/* Contenido principal */}
        {!loading && resumen && resumen.total_pendientes > 0 && (
          <>
            {/* Resumen total */}
            <div className="bulk-approval-summary">
              <h3>📊 Total de Movimientos Pendientes</h3>
              <p>{resumen.total_pendientes} movimientos</p>
            </div>

            {/* Acciones globales */}
            <div className="bulk-approval-global-actions">
              <button 
                className="bulk-approval-global-btn approve"
                onClick={handleApproveAll}
                disabled={processing}
              >
                ✅ Aprobar TODOS ({resumen.total_pendientes})
              </button>
              <button 
                className="bulk-approval-global-btn reject"
                onClick={handleRejectAll}
                disabled={processing}
              >
                ❌ Rechazar TODOS ({resumen.total_pendientes})
              </button>
            </div>

            {/* Por tipo de movimiento */}
            <div className="bulk-approval-section">
              <h3 className="bulk-approval-section-title">📋 Por Tipo de Movimiento</h3>
              <div className="bulk-approval-type-list">
                {Object.entries(resumen.por_tipo)
                  .sort(([, a], [, b]) => b - a) // Ordenar por cantidad descendente
                  .map(([tipo, cantidad]) => (
                    <div key={tipo} className="bulk-approval-type-item">
                      <div className="bulk-approval-type-info">
                        <div className="bulk-approval-type-name">
                          {getMovementLabel(tipo, paisSeleccionado)}
                        </div>
                        <div className="bulk-approval-type-count">
                          <span className="count">{cantidad}</span> movimiento{cantidad !== 1 ? 's' : ''} pendiente{cantidad !== 1 ? 's' : ''}
                        </div>
                      </div>
                      <div className="bulk-approval-type-actions">
                        <button
                          className="bulk-approval-type-btn approve"
                          onClick={() => handleApproveByType(tipo, cantidad)}
                          disabled={processing}
                        >
                          ✅ Aprobar
                        </button>
                        <button
                          className="bulk-approval-type-btn reject"
                          onClick={() => handleRejectByType(tipo, cantidad)}
                          disabled={processing}
                        >
                          ❌ Rechazar
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            {/* Por número de envío Full */}
            {resumen.envios_full.numeros_envio.length > 0 && (
              <div className="bulk-approval-section">
                <h3 className="bulk-approval-section-title">📦 Envíos Full Pendientes</h3>
                <div className="bulk-approval-envio-list">
                  {resumen.envios_full.numeros_envio.map((numeroEnvio) => {
                    const cantidad = resumen.envios_full.pendientes_por_envio[numeroEnvio];
                    return (
                      <div key={numeroEnvio} className="bulk-approval-envio-item">
                        <div className="bulk-approval-envio-info">
                          <div className="bulk-approval-envio-number">
                            📦 Envío: {numeroEnvio}
                          </div>
                          <div className="bulk-approval-envio-count">
                            {cantidad} producto{cantidad !== 1 ? 's' : ''} pendiente{cantidad !== 1 ? 's' : ''}
                          </div>
                        </div>
                        <div className="bulk-approval-envio-actions">
                          <button
                            className="bulk-approval-type-btn approve"
                            onClick={() => handleApproveByEnvio(numeroEnvio, cantidad)}
                            disabled={processing}
                          >
                            ✅ Aprobar
                          </button>
                          <button
                            className="bulk-approval-type-btn reject"
                            onClick={() => handleRejectByEnvio(numeroEnvio, cantidad)}
                            disabled={processing}
                          >
                            ❌ Rechazar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

