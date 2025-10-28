import { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Button } from '../components/Button';
import '../styles/Reports.css';

export function Reports() {
  const { authenticatedUser } = useAuth();
  const [isGenerating, setIsGenerating] = useState(false);
  const [lastGenerated, setLastGenerated] = useState<string | null>(null);

  const handleDownloadReport = async (reportType: 'stock' | 'movements' | 'products') => {
    try {
      setIsGenerating(true);
      setLastGenerated(null);

      console.log(`📊 Generando reporte de ${reportType}...`);

      const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      const apiUrl = baseUrl.endsWith('/api') ? baseUrl : `${baseUrl}/api`;
      
      const response = await fetch(`${apiUrl}/reports/${reportType}`, {
        method: 'GET',
        headers: {
          'x-user-email': authenticatedUser?.email || ''
        }
      });

      if (!response.ok) {
        throw new Error('Error al generar reporte');
      }

      // Obtener el blob del archivo Excel
      const blob = await response.blob();
      
      // Crear link temporal para descargar
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      
      // Nombre del archivo
      const contentDisposition = response.headers.get('Content-Disposition');
      let fileName = `${reportType}-report-${new Date().toISOString().split('T')[0]}.xlsx`;
      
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
      console.log('✅ Reporte descargado exitosamente');

    } catch (error) {
      console.error('❌ Error al generar reporte:', error);
      alert('Error al generar el reporte. Por favor intenta de nuevo.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="reports-container">
      <div className="reports-header">
        <h1 className="reports-title">📊 Reportes y Exportaciones</h1>
        <p className="reports-subtitle">
          Genera reportes detallados en Excel para análisis y auditoría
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

      {/* Placeholder para futuros reportes */}
      <div className="report-card disabled">
        <div className="report-icon">
          📋
        </div>
        <div className="report-content">
          <h3 className="report-card-title">Movimientos de Inventario</h3>
          <p className="report-card-description">
            Reporte de ingresos, salidas, traslados y ajustes.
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
    </div>
  );
}

