// ==========================================
// MODAL: IMPORTACIÓN MASIVA DE INGRESOS
// ==========================================

import { useState, useRef } from 'react';
import { useCountry } from '../hooks/useCountry';
import { useTheme } from '../contexts/themeContext';
import { Button } from './Button';
import { 
  descargarPlantillaImportacion, 
  validarArchivoImportacion, 
  procesarImportacionMasiva,
  type ValidationResult,
  type ValidatedItem
} from '../api/bulk-import.api';
import '../styles/BulkImportModal.css';

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  tipoMovimiento: string;
}

type Step = 'upload' | 'preview' | 'processing' | 'success' | 'error';

export function BulkImportModal({ isOpen, onClose, onSuccess, tipoMovimiento }: BulkImportModalProps) {
  const { paisSeleccionado } = useCountry();
  const { isDarkMode } = useTheme();
  
  const [step, setStep] = useState<Step>('upload');
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // ==========================================
  // HANDLERS
  // ==========================================

  const handleClose = () => {
    setStep('upload');
    setSelectedFile(null);
    setValidationResult(null);
    setErrorMessage('');
    setSuccessMessage('');
    setIsDragging(false);
    onClose();
  };

  const handleDescargarPlantilla = async () => {
    try {
      await descargarPlantillaImportacion();
    } catch (error) {
      setErrorMessage('Error al descargar la plantilla');
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const file = e.dataTransfer.files[0];
    if (file) {
      await procesarArchivo(file);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await procesarArchivo(file);
    }
  };

  const procesarArchivo = async (file: File) => {
    // Validar extensión
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      setErrorMessage('Solo se permiten archivos Excel (.xlsx, .xls)');
      return;
    }

    // Validar tamaño (máximo 10MB)
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage('El archivo debe ser menor a 10MB');
      return;
    }

    setSelectedFile(file);
    setErrorMessage('');
    setIsValidating(true);

    try {
      const resultado = await validarArchivoImportacion(file);
      
      if (resultado.success && resultado.data) {
        setValidationResult(resultado.data);
        setStep('preview');
      } else {
        setErrorMessage(resultado.message || 'Error al validar el archivo');
      }
    } catch (error) {
      setErrorMessage('Error al procesar el archivo');
    } finally {
      setIsValidating(false);
    }
  };

  const handleConfirmarImportacion = async () => {
    if (!validationResult || validationResult.items.length === 0) return;

    setIsProcessing(true);
    setErrorMessage('');

    try {
      const resultado = await procesarImportacionMasiva(
        validationResult.items,
        tipoMovimiento
      );

      if (resultado.success) {
        setSuccessMessage(`✅ Se importaron ${resultado.data?.movimientos_creados || 0} movimientos correctamente`);
        setStep('success');
        
        // Cerrar después de 2 segundos y recargar movimientos
        setTimeout(() => {
          onSuccess();
          handleClose();
        }, 2000);
      } else {
        setErrorMessage(resultado.message || 'Error al procesar la importación');
        setStep('error');
      }
    } catch (error) {
      setErrorMessage('Error al procesar la importación');
      setStep('error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleVolverASubir = () => {
    setStep('upload');
    setSelectedFile(null);
    setValidationResult(null);
    setErrorMessage('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div className="bulk-import-modal-overlay" onClick={handleClose}>
      <div 
        className={`bulk-import-modal-content ${isDarkMode ? 'dark' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bulk-import-modal-header">
          <div>
            <h2 className="bulk-import-modal-title">
              📥 Importación Masiva de Ingresos
            </h2>
            <p className="bulk-import-modal-subtitle">
              {paisSeleccionado === 'mexico' ? '🇲🇽 México' : '🇨🇴 Colombia'}
            </p>
          </div>
          <button onClick={handleClose} className="bulk-import-modal-close">
            ✕
          </button>
        </div>

        {/* Contenido */}
        <div className="bulk-import-modal-body">
          
          {/* PASO 1: SUBIR ARCHIVO */}
          {step === 'upload' && (
            <>
              <div className="bulk-import-step-info">
                <h3>📋 Paso 1: Sube tu archivo Excel</h3>
                <p>Descarga la plantilla, complétala y súbela aquí para validar</p>
              </div>

              {/* Botón descargar plantilla */}
              <div className="bulk-import-download-section">
                <Button 
                  onClick={handleDescargarPlantilla}
                  variant="secondary"
                >
                  📥 Descargar Plantilla Excel
                </Button>
                <p className="bulk-import-help-text">
                  Completa la plantilla con tus productos y guárdala
                </p>
              </div>

              {/* Área de drag & drop */}
              <div 
                className={`bulk-import-dropzone ${isDragging ? 'dragging' : ''}`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleFileSelect}
                  style={{ display: 'none' }}
                />
                
                {isValidating ? (
                  <>
                    <div className="bulk-import-spinner"></div>
                    <p>Validando archivo...</p>
                  </>
                ) : (
                  <>
                    <div className="bulk-import-dropzone-icon">📂</div>
                    <p className="bulk-import-dropzone-text">
                      Arrastra tu archivo aquí o haz clic para seleccionar
                    </p>
                    <p className="bulk-import-dropzone-hint">
                      Archivos permitidos: .xlsx, .xls (máximo 10MB)
                    </p>
                  </>
                )}
              </div>

              {errorMessage && (
                <div className="bulk-import-error-message">
                  ❌ {errorMessage}
                </div>
              )}
            </>
          )}

          {/* PASO 2: VISTA PREVIA */}
          {step === 'preview' && validationResult && (
            <>
              <div className="bulk-import-step-info">
                <h3>👀 Paso 2: Vista Previa y Validación</h3>
                <p>Revisa los datos antes de confirmar la importación</p>
              </div>

              {/* Resumen */}
              <div className="bulk-import-summary">
                <div className="bulk-import-summary-item">
                  <span className="bulk-import-summary-label">Archivo:</span>
                  <span className="bulk-import-summary-value">{selectedFile?.name}</span>
                </div>
                <div className="bulk-import-summary-item">
                  <span className="bulk-import-summary-label">Total de filas:</span>
                  <span className="bulk-import-summary-value">{validationResult.totalFilas}</span>
                </div>
                <div className="bulk-import-summary-item">
                  <span className="bulk-import-summary-label">Filas válidas:</span>
                  <span className={`bulk-import-summary-value ${validationResult.filasValidas > 0 ? 'success' : 'error'}`}>
                    {validationResult.filasValidas}
                  </span>
                </div>
                <div className="bulk-import-summary-item">
                  <span className="bulk-import-summary-label">Errores:</span>
                  <span className={`bulk-import-summary-value ${validationResult.errors.length === 0 ? 'success' : 'error'}`}>
                    {validationResult.errors.length}
                  </span>
                </div>
              </div>

              {/* Errores */}
              {validationResult.errors.length > 0 && (
                <div className="bulk-import-errors-section">
                  <h4>❌ Errores Encontrados ({validationResult.errors.length})</h4>
                  <div className="bulk-import-errors-list">
                    {validationResult.errors.map((error, index) => (
                      <div key={index} className="bulk-import-error-item">
                        <span className="bulk-import-error-fila">Fila {error.fila}</span>
                        <span className="bulk-import-error-columna">{error.columna}:</span>
                        <span className="bulk-import-error-text">{error.error}</span>
                      </div>
                    ))}
                  </div>
                  <div className="bulk-import-error-help">
                    <p>⚠️ Corrige estos errores en tu archivo Excel y vuelve a subirlo.</p>
                  </div>
                </div>
              )}

              {/* Warnings */}
              {validationResult.warnings.length > 0 && (
                <div className="bulk-import-warnings-section">
                  <h4>⚠️ Avisos ({validationResult.warnings.length})</h4>
                  <ul className="bulk-import-warnings-list">
                    {validationResult.warnings.map((warning, index) => (
                      <li key={index}>{warning}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Items válidos */}
              {validationResult.items.length > 0 && (
                <div className="bulk-import-items-section">
                  <h4>✅ Productos a Importar ({validationResult.items.length})</h4>
                  <div className="bulk-import-items-table-container">
                    <table className="bulk-import-items-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>SKU</th>
                          <th>Descripción</th>
                          <th>Cantidad</th>
                          <th>Ubicación</th>
                          <th>Caja</th>
                          <th>Proveedor</th>
                        </tr>
                      </thead>
                      <tbody>
                        {validationResult.items.map((item, index) => (
                          <tr key={index}>
                            <td>{index + 1}</td>
                            <td className="bulk-import-sku">{item.sku}</td>
                            <td className="bulk-import-descripcion">{item.descripcion}</td>
                            <td className="bulk-import-cantidad">{item.cantidad}</td>
                            <td>{item.ubicacion_destino_nombre}</td>
                            <td>{item.caja_destino_codigo || '🏷️ Suelto'}</td>
                            <td>{item.proveedor_nombre}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Acciones */}
              <div className="bulk-import-actions">
                <Button 
                  onClick={handleVolverASubir}
                  variant="secondary"
                  disabled={isProcessing}
                >
                  ← Subir Otro Archivo
                </Button>
                
                {validationResult.errors.length === 0 && validationResult.items.length > 0 && (
                  <Button 
                    onClick={handleConfirmarImportacion}
                    disabled={isProcessing}
                  >
                    {isProcessing ? '⏳ Importando...' : '✅ Confirmar Importación'}
                  </Button>
                )}
              </div>

              {/* Advertencia transaccional */}
              {validationResult.errors.length === 0 && validationResult.items.length > 0 && (
                <div className="bulk-import-warning-box">
                  <p>
                    <strong>🔒 Importante:</strong> Si hay algún error durante la importación, 
                    NINGÚN movimiento se creará. Todos los movimientos se importan juntos o no se importa nada.
                  </p>
                </div>
              )}
            </>
          )}

          {/* PASO 3: PROCESANDO */}
          {step === 'processing' && (
            <div className="bulk-import-processing">
              <div className="bulk-import-spinner-large"></div>
              <h3>⏳ Procesando Importación...</h3>
              <p>Por favor espera mientras se crean los movimientos</p>
            </div>
          )}

          {/* PASO 4: ÉXITO */}
          {step === 'success' && (
            <div className="bulk-import-success">
              <div className="bulk-import-success-icon">✅</div>
              <h3>¡Importación Exitosa!</h3>
              <p>{successMessage}</p>
              <p className="bulk-import-success-hint">
                Los movimientos se han creado como <strong>PENDIENTES</strong> y deben ser aprobados
              </p>
            </div>
          )}

          {/* PASO 5: ERROR */}
          {step === 'error' && (
            <div className="bulk-import-error">
              <div className="bulk-import-error-icon">❌</div>
              <h3>Error en la Importación</h3>
              <p>{errorMessage}</p>
              <div className="bulk-import-actions">
                <Button onClick={handleVolverASubir}>
                  ← Intentar de Nuevo
                </Button>
                <Button onClick={handleClose} variant="secondary">
                  Cerrar
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

