import { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useCountry } from '../hooks/useCountry';
import { useTheme } from '../contexts/themeContext';
import { Button } from '../components/Button';
import axios from 'axios';
import { apiClient } from '../api/client';
import type { ApiResponse } from '../types/auth';
import '../styles/Reports.css';

interface Ubicacion {
  id_ubicacion: number;
  nombre: string;
}

export function Reports() {
  const { authenticatedUser } = useAuth();
  const { paisSeleccionado, puedeEscribir } = useCountry();
  const { isDarkMode } = useTheme();
  const [isGenerating, setIsGenerating] = useState(false);
  const [lastGenerated, setLastGenerated] = useState<string | null>(null);
  
  // Estados para el modal de configuración
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([]);
  const [selectedUbicacion, setSelectedUbicacion] = useState<number | null>(null);
  const [tipoStock, setTipoStock] = useState<'todos' | 'sueltos' | 'cajas'>('todos');
  const [cantidadMinima, setCantidadMinima] = useState<number | ''>('');
  const [cantidadMaxima, setCantidadMaxima] = useState<number | ''>('');

  // Cargar ubicaciones al montar el componente
  useEffect(() => {
    loadUbicaciones();
  }, []);

  const loadUbicaciones = async () => {
    try {
      const response = await apiClient.get('/inventory/locations') as ApiResponse<Ubicacion[]>;
      if (response.success && response.data) {
        const ubicacionesActivas = response.data.filter((u: any) => u.activa);
        setUbicaciones(ubicacionesActivas);
      }
    } catch (error) {
      console.error('Error al cargar ubicaciones:', error);
    }
  };

  const handleDownloadReport = async (reportType: 'stock' | 'movements' | 'products') => {
    try {
      setIsGenerating(true);
      setLastGenerated(null);

      console.log(`📊 Generando reporte de ${reportType} para ${paisSeleccionado}...`);

      const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      const apiUrl = baseUrl.endsWith('/api') ? baseUrl : `${baseUrl}/api`;
      
      // Usar axios con headers correctos
      const response = await axios.get(`${apiUrl}/reports/${reportType}`, {
        headers: {
          'X-User-Pais': paisSeleccionado,
          'X-User-Id': authenticatedUser?.id || ''
        },
        responseType: 'blob' // Importante para descargar archivos
      });

      // Obtener el blob del archivo Excel
      const blob = response.data;
      
      // Crear link temporal para descargar
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      
      // Nombre del archivo con país
      const contentDisposition = response.headers['content-disposition'];
      let fileName = `${reportType}-${paisSeleccionado}-${new Date().toISOString().split('T')[0]}.xlsx`;
      
      if (contentDisposition) {
        const fileNameMatch = contentDisposition.match(/filename="?(.+)"?/);
        if (fileNameMatch) fileName = fileNameMatch[1];
      }
      
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      setLastGenerated(new Date().toLocaleString('es-MX'));
      console.log(`✅ Reporte de ${paisSeleccionado} descargado exitosamente`);

    } catch (error) {
      console.error('❌ Error al generar reporte:', error);
      alert('Error al generar el reporte. Por favor intenta de nuevo.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadIndividualReport = async () => {
    if (!selectedUbicacion) {
      alert('Debes seleccionar una ubicación');
      return;
    }

    try {
      setIsGenerating(true);
      setLastGenerated(null);

      console.log(`📊 Generando reporte individual para ubicación ${selectedUbicacion}...`);

      const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      const apiUrl = baseUrl.endsWith('/api') ? baseUrl : `${baseUrl}/api`;
      
      // Construir parámetros de query
      const params = new URLSearchParams({
        ubicacion: selectedUbicacion.toString(),
        tipo: tipoStock
      });

      if (cantidadMinima !== '') {
        params.append('cantidadMin', cantidadMinima.toString());
      }
      if (cantidadMaxima !== '') {
        params.append('cantidadMax', cantidadMaxima.toString());
      }

      const response = await axios.get(`${apiUrl}/reports/individual?${params.toString()}`, {
        headers: {
          'X-User-Pais': paisSeleccionado,
          'X-User-Id': authenticatedUser?.id || ''
        },
        responseType: 'blob'
      });

      // Obtener el blob del archivo Excel
      const blob = response.data;
      
      // Crear link temporal para descargar
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      
      const ubicacionNombre = ubicaciones.find(u => u.id_ubicacion === selectedUbicacion)?.nombre || 'ubicacion';
      const fileName = `inventario-individual-${ubicacionNombre}-${paisSeleccionado}-${new Date().toISOString().split('T')[0]}.xlsx`;
      
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      setLastGenerated(new Date().toLocaleString('es-MX'));
      console.log(`✅ Reporte individual descargado exitosamente`);
      
      // Cerrar modal y resetear filtros
      setShowConfigModal(false);
      resetFilters();

    } catch (error) {
      console.error('❌ Error al generar reporte individual:', error);
      alert('Error al generar el reporte. Por favor intenta de nuevo.');
    } finally {
      setIsGenerating(false);
    }
  };

  const resetFilters = () => {
    setSelectedUbicacion(null);
    setTipoStock('todos');
    setCantidadMinima('');
    setCantidadMaxima('');
  };

  return (
    <div className="reports-container">
      <div className="reports-header">
        <h1 className="reports-title">📊 Reportes y Exportaciones</h1>
        <p className="reports-subtitle">
          Genera reportes detallados en Excel para análisis y auditoría de <strong>{paisSeleccionado.toUpperCase()}</strong>
          {!puedeEscribir && <span className="readonly-badge"> (Solo lectura)</span>}
        </p>
      </div>

      {/* Reporte de Stock General */}
      <div className="report-card">
        <div className="report-icon">
          📦
        </div>
        <div className="report-content">
          <h3 className="report-card-title">Stock General</h3>
          <p className="report-card-description">
            Reporte completo de inventario con productos, cantidades, ubicaciones y stock bajo.
            Incluye resumen estadístico.
          </p>
          <div className="report-card-features">
            <span className="feature-tag">✅ Productos activos</span>
            <span className="feature-tag">✅ Stock por ubicación</span>
            <span className="feature-tag">✅ Alertas de stock bajo</span>
            <span className="feature-tag">✅ Resumen estadístico</span>
          </div>
        </div>
        <div className="report-card-actions">
          <Button
            variant="primary"
            onClick={() => handleDownloadReport('stock')}
            disabled={isGenerating}
            className="report-button"
          >
            {isGenerating ? '⏳ Generando...' : '📥 Descargar Excel'}
          </Button>
          {lastGenerated && (
            <span className="last-generated">
              Última generación: {lastGenerated}
            </span>
          )}
        </div>
      </div>

      {/* Reporte de Inventario Individual por Ubicación */}
      <div className="report-card">
        <div className="report-icon">
          📍
        </div>
        <div className="report-content">
          <h3 className="report-card-title">Inventario Individual por Ubicación</h3>
          <p className="report-card-description">
            Reporte detallado de piezas individuales (sueltas y en cajas) por ubicación específica.
            Configurable con filtros avanzados.
          </p>
          <div className="report-card-features">
            <span className="feature-tag">✅ Filtro por ubicación</span>
            <span className="feature-tag">✅ Sueltos / Cajas / Ambos</span>
            <span className="feature-tag">✅ Rango de cantidad</span>
            <span className="feature-tag">✅ Resumen estadístico</span>
          </div>
        </div>
        <div className="report-card-actions">
          <Button
            variant="primary"
            onClick={() => setShowConfigModal(true)}
            disabled={isGenerating}
            className="report-button"
          >
            {isGenerating ? '⏳ Generando...' : '⚙️ Configurar Reporte'}
          </Button>
          {lastGenerated && (
            <span className="last-generated">
              Última generación: {lastGenerated}
            </span>
          )}
        </div>
      </div>

      <div className="report-card disabled">
        <div className="report-icon">
          💰
        </div>
        <div className="report-content">
          <h3 className="report-card-title">Análisis Financiero</h3>
          <p className="report-card-description">
            Reporte de precios, margen de ganancia y valor de inventario.
          </p>
          <div className="report-card-features">
            <span className="feature-tag">⏳ Próximamente</span>
          </div>
        </div>
        <div className="report-card-actions">
          <Button variant="secondary" disabled className="report-button">
            Próximamente
          </Button>
        </div>
      </div>

      {/* Modal de Configuración del Reporte Individual */}
      {showConfigModal && (
        <div className="modal-overlay" onClick={() => setShowConfigModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>⚙️ Configurar Reporte Individual</h2>
              <button className="modal-close" onClick={() => setShowConfigModal(false)}>✕</button>
            </div>
            
            <div className="modal-body">
              {/* Ubicación (Obligatorio) */}
              <div style={{ marginBottom: '24px' }}>
                <label style={{ 
                  display: 'block', 
                  fontWeight: '600', 
                  marginBottom: '8px', 
                  color: isDarkMode ? '#f1f5f9' : '#1e293b' 
                }}>
                  📍 Ubicación * <span style={{ color: '#ef4444', fontSize: '0.875rem' }}>(Obligatorio)</span>
                </label>
                <select
                  value={selectedUbicacion || ''}
                  onChange={(e) => setSelectedUbicacion(e.target.value ? Number(e.target.value) : null)}
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: `2px solid ${isDarkMode ? '#475569' : '#e2e8f0'}`,
                    borderRadius: '8px',
                    fontSize: '1rem',
                    background: isDarkMode ? '#334155' : '#ffffff',
                    color: isDarkMode ? '#f1f5f9' : '#1e293b'
                  }}
                >
                  <option value="">Selecciona una ubicación</option>
                  {ubicaciones.map(ub => (
                    <option key={ub.id_ubicacion} value={ub.id_ubicacion}>
                      {ub.nombre}
                    </option>
                  ))}
                </select>
                <small style={{ color: isDarkMode ? '#94a3b8' : '#64748b', marginTop: '4px', display: 'block' }}>
                  Selecciona la ubicación para generar el reporte
                </small>
              </div>

              {/* Tipo de Stock (Opcional) */}
              <div style={{ marginBottom: '24px' }}>
                <label style={{ 
                  display: 'block', 
                  fontWeight: '600', 
                  marginBottom: '8px', 
                  color: isDarkMode ? '#f1f5f9' : '#1e293b' 
                }}>
                  📦 Tipo de Stock
                </label>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button
                    onClick={() => setTipoStock('todos')}
                    style={{
                      flex: 1,
                      padding: '10px',
                      border: tipoStock === 'todos' 
                        ? '2px solid #3b82f6' 
                        : `2px solid ${isDarkMode ? '#475569' : '#e2e8f0'}`,
                      background: tipoStock === 'todos' 
                        ? (isDarkMode ? '#1e3a8a' : '#eff6ff')
                        : (isDarkMode ? '#334155' : 'white'),
                      color: isDarkMode ? '#f1f5f9' : '#1e293b',
                      borderRadius: '8px',
                      fontWeight: '600',
                      cursor: 'pointer'
                    }}
                    disabled={!selectedUbicacion}
                  >
                    🔀 Todos
                  </button>
                  <button
                    onClick={() => setTipoStock('sueltos')}
                    style={{
                      flex: 1,
                      padding: '10px',
                      border: tipoStock === 'sueltos' 
                        ? '2px solid #3b82f6' 
                        : `2px solid ${isDarkMode ? '#475569' : '#e2e8f0'}`,
                      background: tipoStock === 'sueltos' 
                        ? (isDarkMode ? '#1e3a8a' : '#eff6ff')
                        : (isDarkMode ? '#334155' : 'white'),
                      color: isDarkMode ? '#f1f5f9' : '#1e293b',
                      borderRadius: '8px',
                      fontWeight: '600',
                      cursor: 'pointer'
                    }}
                    disabled={!selectedUbicacion}
                  >
                    🏷️ Sueltos
                  </button>
                  <button
                    onClick={() => setTipoStock('cajas')}
                    style={{
                      flex: 1,
                      padding: '10px',
                      border: tipoStock === 'cajas' 
                        ? '2px solid #3b82f6' 
                        : `2px solid ${isDarkMode ? '#475569' : '#e2e8f0'}`,
                      background: tipoStock === 'cajas' 
                        ? (isDarkMode ? '#1e3a8a' : '#eff6ff')
                        : (isDarkMode ? '#334155' : 'white'),
                      color: isDarkMode ? '#f1f5f9' : '#1e293b',
                      borderRadius: '8px',
                      fontWeight: '600',
                      cursor: 'pointer'
                    }}
                    disabled={!selectedUbicacion}
                  >
                    📦 Cajas
                  </button>
                </div>
              </div>

              {/* Rango de Cantidad (Opcional) */}
              <div style={{ marginBottom: '24px' }}>
                <label style={{ 
                  display: 'block', 
                  fontWeight: '600', 
                  marginBottom: '8px', 
                  color: isDarkMode ? '#f1f5f9' : '#1e293b' 
                }}>
                  🔢 Rango de Cantidad <span style={{ fontSize: '0.875rem', color: isDarkMode ? '#94a3b8' : '#64748b' }}>(Opcional)</span>
                </label>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <input
                    type="number"
                    placeholder="Mínimo"
                    value={cantidadMinima}
                    onChange={(e) => setCantidadMinima(e.target.value ? Number(e.target.value) : '')}
                    disabled={!selectedUbicacion}
                    style={{
                      flex: 1,
                      padding: '10px',
                      border: `2px solid ${isDarkMode ? '#475569' : '#e2e8f0'}`,
                      borderRadius: '8px',
                      fontSize: '1rem',
                      background: isDarkMode ? '#334155' : '#ffffff',
                      color: isDarkMode ? '#f1f5f9' : '#1e293b'
                    }}
                  />
                  <span style={{ color: isDarkMode ? '#94a3b8' : '#64748b', fontWeight: '600' }}>→</span>
                  <input
                    type="number"
                    placeholder="Máximo"
                    value={cantidadMaxima}
                    onChange={(e) => setCantidadMaxima(e.target.value ? Number(e.target.value) : '')}
                    disabled={!selectedUbicacion}
                    style={{
                      flex: 1,
                      padding: '10px',
                      border: `2px solid ${isDarkMode ? '#475569' : '#e2e8f0'}`,
                      borderRadius: '8px',
                      fontSize: '1rem',
                      background: isDarkMode ? '#334155' : '#ffffff',
                      color: isDarkMode ? '#f1f5f9' : '#1e293b'
                    }}
                  />
                </div>
                <small style={{ color: isDarkMode ? '#94a3b8' : '#64748b', marginTop: '4px', display: 'block' }}>
                  Filtra productos por rango de cantidad (deja vacío para todos)
                </small>
              </div>

              {/* Botones */}
              <div style={{ display: 'flex', gap: '12px', marginTop: '32px' }}>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setShowConfigModal(false);
                    resetFilters();
                  }}
                  style={{ flex: 1 }}
                  disabled={isGenerating}
                >
                  Cancelar
                </Button>
                <Button
                  variant="primary"
                  onClick={handleDownloadIndividualReport}
                  style={{ flex: 1 }}
                  disabled={!selectedUbicacion || isGenerating}
                >
                  {isGenerating ? '⏳ Generando...' : '📥 Descargar Reporte'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

