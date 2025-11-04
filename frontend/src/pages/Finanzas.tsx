import { useState, useEffect } from 'react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { useAuth } from '../hooks/useAuth';
import {
  crearPrecio,
  obtenerHistorialPorProducto,
  obtenerEstadisticasPrecio
} from '../api/finanzas.api';
import { getAllProducts } from '../api/products.api';
import type {
  HistorialPrecio,
  EstadisticasPrecio,
  ProductoCompleto
} from '../types/products';
import '../styles/DashboardHome.css';
import '../styles/Finanzas.css';

type ViewMode = 'products' | 'history' | 'stats' | 'import';

export const Finanzas: React.FC = () => {
  // Hook de autenticación
  const { authenticatedUser } = useAuth();
  
  // Estados principales
  const [activeView, setActiveView] = useState<ViewMode>('products');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  // Datos
  const [selectedProduct, setSelectedProduct] = useState<ProductoCompleto | null>(null);
  const [historialPrecios, setHistorialPrecios] = useState<HistorialPrecio[]>([]);
  const [estadisticas, setEstadisticas] = useState<EstadisticasPrecio | null>(null);
  const [productosConEstadisticas, setProductosConEstadisticas] = useState<(ProductoCompleto & { estadisticas?: EstadisticasPrecio | null })[]>([]);
  
  // Estados del formulario
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    id_producto: 0,
    precio: '',
    comentario: ''
  });
  
  // Estados de importación masiva
  const [importFile, setImportFile] = useState<File | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [validationData, setValidationData] = useState<any>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [importResult, setImportResult] = useState<{
    exitosos: number;
    total: number;
    errores: Array<{ fila: number; sku: string; error: string }>;
  } | null>(null);
  
  // Estados de filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredProducts, setFilteredProducts] = useState<(ProductoCompleto & { estadisticas?: EstadisticasPrecio | null })[]>([]);

  // Cargar productos al inicio
  useEffect(() => {
    loadProducts();
  }, []);

  // Filtrar productos
  useEffect(() => {
    const filtered = productosConEstadisticas.filter(product =>
      product.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.descripcion.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (product.marca && product.marca.toLowerCase().includes(searchTerm.toLowerCase()))
    );
    setFilteredProducts(filtered);
  }, [productosConEstadisticas, searchTerm]);

  // Cargar productos
  const loadProducts = async () => {
    setLoading(true);
    try {
      const response = await getAllProducts();
      if (response.success && response.data) {
        // Cargar estadísticas para todos los productos
        const productosConStats = await Promise.all(
          response.data.map(async (product) => {
            try {
              const statsResponse = await obtenerEstadisticasPrecio(product.id_producto);
              return {
                ...product,
                estadisticas: statsResponse.success && statsResponse.data ? statsResponse.data : null
              };
            } catch {
              return {
                ...product,
                estadisticas: null
              };
            }
          })
        );
        
        setProductosConEstadisticas(productosConStats);
      } else {
        setError(response.message || 'Error al cargar productos');
      }
    } catch {
      setError('Error al cargar productos');
    } finally {
      setLoading(false);
    }
  };

  // Seleccionar producto y cargar datos
  const selectProduct = async (product: ProductoCompleto) => {
    setSelectedProduct(product);
    setFormData(prev => ({ ...prev, id_producto: product.id_producto }));
    
    // Cargar historial y estadísticas
    try {
      const [historialResponse, statsResponse] = await Promise.all([
        obtenerHistorialPorProducto(product.id_producto),
        obtenerEstadisticasPrecio(product.id_producto)
      ]);
      
      if (historialResponse.success && historialResponse.data) {
        setHistorialPrecios(historialResponse.data);
      }
      
      if (statsResponse.success && statsResponse.data) {
        setEstadisticas(statsResponse.data);
      }
    } catch (err) {
      console.error('Error al cargar datos del producto:', err);
    }
  };

  // Crear nuevo precio
  const handleCreatePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const precioData = {
        id_producto: formData.id_producto,
        precio: parseFloat(formData.precio),
        observaciones: formData.comentario || undefined,
        id_usuario: authenticatedUser?.id || ''
      };
      
      if (!precioData.id_usuario) {
        setError('Error: No se pudo identificar al usuario');
        setLoading(false);
        return;
      }
      
      const response = await crearPrecio(precioData);
      if (response.success) {
        setSuccess('Precio creado exitosamente');
        setShowForm(false);
        setFormData({
          id_producto: selectedProduct?.id_producto || 0,
          precio: '',
          comentario: ''
        });
        
        // Recargar datos del producto
        if (selectedProduct) {
          await selectProduct(selectedProduct);
        }
        
        // Recargar la tabla completa
        await loadProducts();
      } else {
        setError(response.message || 'Error al crear precio');
      }
    } catch {
      setError('Error al crear precio');
    } finally {
      setLoading(false);
    }
  };

  // Importar precios (TRANSACCIONAL con progreso)
  const handleConfirmImport = async () => {
    if (!importFile || !authenticatedUser?.id) {
      setError('Datos incompletos');
      return;
    }

    setIsImporting(true);
    setError(null);
    setImportProgress(0);

    try {
      const formData = new FormData();
      formData.append('file', importFile);

      const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      const apiUrl = baseUrl.endsWith('/api') ? baseUrl : `${baseUrl}/api`;
      const paisSeleccionado = localStorage.getItem('pais_seleccionado') || 'mexico';

      // Simular progreso
      const progressInterval = setInterval(() => {
        setImportProgress(prev => Math.min(prev + 10, 90));
      }, 200);

      const response = await fetch(`${apiUrl}/finanzas/importar-precios`, {
        method: 'POST',
        headers: {
          'X-User-Pais': paisSeleccionado,
          'X-User-Id': authenticatedUser.id
        },
        body: formData
      });

      clearInterval(progressInterval);
      setImportProgress(100);

      const result = await response.json();

      if (result.success) {
        setSuccess(result.message);
        setImportResult(result.data);
        setImportFile(null);
        setShowImportModal(false);
        setValidationData(null);
        
        // Recargar productos
        await loadProducts();
      } else {
        setError(result.message || 'Importación cancelada por errores');
        setImportResult(result.data);
      }
    } catch (err) {
      console.error('Error al importar:', err);
      setError('Error crítico en la importación. NO SE INSERTÓ NADA.');
    } finally {
      setIsImporting(false);
      setImportProgress(0);
    }
  };

  // Manejar selección de archivo
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImportFile(file);
      setImportResult(null);
      setValidationData(null);
    }
  };

  // Descargar plantilla Excel desde backend
  const downloadTemplate = async () => {
    try {
      const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      const apiUrl = baseUrl.endsWith('/api') ? baseUrl : `${baseUrl}/api`;
      
      const response = await fetch(`${apiUrl}/finanzas/plantilla-importacion`, {
        method: 'GET'
      });

      if (!response.ok) {
        throw new Error('Error al descargar plantilla');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'plantilla-importacion-precios.xlsx';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      console.log('✅ Plantilla Excel descargada');
    } catch (error) {
      console.error('Error al descargar plantilla:', error);
      setError('Error al descargar plantilla');
    }
  };

  // Validar archivo (Vista Previa)
  const handleValidateFile = async () => {
    if (!importFile) {
      setError('Por favor selecciona un archivo');
      return;
    }

    setLoading(true);
    setError(null);
    setValidationData(null);

    try {
      const formData = new FormData();
      formData.append('file', importFile);

      const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      const apiUrl = baseUrl.endsWith('/api') ? baseUrl : `${baseUrl}/api`;
      const paisSeleccionado = localStorage.getItem('pais_seleccionado') || 'mexico';

      const response = await fetch(`${apiUrl}/finanzas/validar-importacion`, {
        method: 'POST',
        headers: {
          'X-User-Pais': paisSeleccionado
        },
        body: formData
      });

      const result = await response.json();

      if (result.success) {
        setValidationData(result.data);
        setShowImportModal(true);
      } else {
        setError(result.message || 'Error al validar archivo');
      }
    } catch (err) {
      console.error('Error al validar:', err);
      setError('Error al validar archivo');
    } finally {
      setLoading(false);
    }
  };

  // Formatear moneda
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(amount);
  };

  // Formatear fecha
  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      
      // Si la fecha es inválida, retornar un fallback
      if (isNaN(date.getTime())) {
        return 'Fecha inválida';
      }
      
      return date.toLocaleString('es-MX', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'America/Mexico_City'
      });
    } catch {
      return 'Fecha inválida';
    }
  };

  return (
    <div className="dashboard-container">
      {/* Header */}
      <div className="dashboard-header">
        <div className="dashboard-title-section">
          <h1 className="dashboard-title">💰 Finanzas</h1>
          <p className="dashboard-subtitle">Gestión de precios y estadísticas de productos</p>
        </div>
        
        <div className="dashboard-actions">
          {selectedProduct && (
            <Button
              onClick={() => setShowForm(true)}
              className="dashboard-action-btn-primary"
            >
              ➕ Nuevo Precio
            </Button>
          )}
        </div>
      </div>

      {/* Alertas */}
      {error && (
        <div className="alert alert-error">
          ❌ {error}
          <button onClick={() => setError(null)}>✕</button>
        </div>
      )}
      
      {success && (
        <div className="alert alert-success">
          ✅ {success}
          <button onClick={() => setSuccess(null)}>✕</button>
        </div>
      )}

      {/* Navegación */}
      <div className="finanzas-nav">
        <button
          className={`nav-btn ${activeView === 'products' ? 'active' : ''}`}
          onClick={() => setActiveView('products')}
        >
          📦 Productos
        </button>
        <button
          className={`nav-btn ${activeView === 'import' ? 'active' : ''}`}
          onClick={() => setActiveView('import')}
        >
          📤 Importar Masivo
        </button>
        {selectedProduct && (
          <>
            <button
              className={`nav-btn ${activeView === 'history' ? 'active' : ''}`}
              onClick={() => setActiveView('history')}
            >
              📊 Historial
            </button>
            <button
              className={`nav-btn ${activeView === 'stats' ? 'active' : ''}`}
              onClick={() => setActiveView('stats')}
            >
              📈 Estadísticas
            </button>
          </>
        )}
      </div>

      {/* Contenido principal */}
      <div className="finanzas-content">
        {activeView === 'products' && (
          <div className="products-section">
            {/* Búsqueda */}
            <div className="search-section">
              <Input
                type="text"
                placeholder="Buscar productos por SKU o descripción..."
                value={searchTerm}
                onChange={(value) => setSearchTerm(value)}
                className="search-input"
              />
            </div>

            {/* Tabla de productos */}
            <div className="products-table-container">
              {loading ? (
                <div className="loading">🔄 Cargando productos...</div>
              ) : filteredProducts.length === 0 ? (
                <div className="empty-state">
                  <p>📦 No se encontraron productos</p>
                </div>
              ) : (
                <table className="products-table">
                  <thead>
                    <tr>
                      <th>SKU/EAN</th>
                      <th>Descripción</th>
                      <th>Marca</th>
                      <th>Proveedor</th>
                      <th>Categoría</th>
                      <th>Precio Alto</th>
                      <th>Precio Promedio</th>
                      <th>Precio Actual</th>
                      <th>Stock</th>
                      <th>Valor Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map((product) => {
                      const stats = product.estadisticas;
                      const stockReal = product.stock_real || [];
                      const stockTotal = stockReal.reduce((sum: number, stock) => {
                        return sum + (stock.cantidad || 0);
                      }, 0);
                      const valorTotal = stats && stockTotal > 0 
                        ? (stats.valor_stock || (stats.precio_actual * stockTotal))
                        : 0;
                      
                      return (
                        <tr
                          key={product.id_producto}
                          className={`product-row ${selectedProduct?.id_producto === product.id_producto ? 'selected' : ''}`}
                          onClick={() => {
                            selectProduct(product);
                            setActiveView('history');
                          }}
                          style={{ cursor: 'pointer' }}
                        >
                          <td className="sku-cell">
                            <strong>{product.sku}</strong>
                            {product.ean && <small> / {product.ean}</small>}
                          </td>
                          <td className="desc-cell">{product.descripcion}</td>
                          <td className="marca-cell">
                            {product.marca_info?.nombre || product.marca || '-'}
                          </td>
                          <td>{product.proveedor?.nombre || '-'}</td>
                          <td>{product.categoria?.nombre || '-'}</td>
                          <td className="price-cell-high">
                            {stats?.precio_maximo ? formatCurrency(stats.precio_maximo) : '-'}
                          </td>
                          <td className="price-cell-avg">
                            {stats?.precio_promedio ? formatCurrency(stats.precio_promedio) : '-'}
                          </td>
                          <td className="price-cell-current">
                            {stats?.precio_actual ? formatCurrency(stats.precio_actual) : '-'}
                          </td>
                          <td className="stock-cell">{stockTotal}</td>
                          <td className="value-cell">
                            {valorTotal > 0 ? formatCurrency(valorTotal) : '-'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {activeView === 'history' && selectedProduct && (
          <div className="history-section">
            <h2>📊 Historial de Precios - {selectedProduct.sku}</h2>
            
            {historialPrecios.length === 0 ? (
              <div className="empty-state">
                <p>📈 No hay historial de precios para este producto</p>
              </div>
            ) : (
              <div className="history-table">
                <table>
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Precio</th>
                      <th>Acción</th>
                      <th>Usuario</th>
                      <th>Observaciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historialPrecios.map((precio) => (
                      <tr key={precio.id}>
                        <td>{formatDate(precio.fecha_registro)}</td>
                        <td className="price-cell">{formatCurrency(precio.precio)}</td>
                        <td>
                          <span className="action-badge">
                            {precio.accion || 'Registro'}
                          </span>
                        </td>
                        <td>{precio.nombre_usuario || 'Usuario no disponible'}</td>
                        <td>{precio.observaciones || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeView === 'stats' && selectedProduct && estadisticas && (
          <div className="stats-section">
            <h2>📈 Estadísticas de Precios - {selectedProduct.sku}</h2>
            
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon">💰</div>
                <div className="stat-content">
                  <h3>Precio Actual</h3>
                  <p className="stat-value">{formatCurrency(estadisticas.precio_actual)}</p>
                </div>
              </div>
              
              <div className="stat-card">
                <div className="stat-icon">📈</div>
                <div className="stat-content">
                  <h3>Precio Máximo</h3>
                  <p className="stat-value">{formatCurrency(estadisticas.precio_maximo)}</p>
                </div>
              </div>
              
              <div className="stat-card">
                <div className="stat-icon">📉</div>
                <div className="stat-content">
                  <h3>Precio Mínimo</h3>
                  <p className="stat-value">{formatCurrency(estadisticas.precio_minimo)}</p>
                </div>
              </div>
              
              <div className="stat-card">
                <div className="stat-icon">📊</div>
                <div className="stat-content">
                  <h3>Precio Promedio</h3>
                  <p className="stat-value">{formatCurrency(estadisticas.precio_promedio)}</p>
                </div>
              </div>
              
              <div className="stat-card">
                <div className="stat-icon">📦</div>
                <div className="stat-content">
                  <h3>Stock General</h3>
                  <p className="stat-value">{estadisticas.stock_general} unidades</p>
                </div>
              </div>
              
              <div className="stat-card highlight">
                <div className="stat-icon">💎</div>
                <div className="stat-content">
                  <h3>Valor Total Stock</h3>
                  <p className="stat-value">
                    {estadisticas.valor_stock && estadisticas.valor_stock !== 0 && !isNaN(estadisticas.valor_stock)
                      ? formatCurrency(estadisticas.valor_stock) 
                      : estadisticas.precio_actual === 0 || !estadisticas.precio_actual
                        ? 'Sin precio registrado'
                        : formatCurrency(estadisticas.stock_general * estadisticas.precio_actual)
                    }
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeView === 'import' && (
          <div className="import-section">
            <h2>📤 Importación Masiva de Precios</h2>
            
            <div className="import-instructions">
              <h3>📋 Instrucciones:</h3>
              <ol>
                <li>Descarga la plantilla Excel (.xlsx) con ejemplos incluidos</li>
                <li>Llena los datos: <code>sku</code>, <code>precio</code>, <code>observaciones</code>, <code>fecha_registro</code>, <code>accion</code></li>
                <li>Guarda el archivo Excel</li>
                <li>Sube el archivo y valida los datos</li>
                <li>Si todo está correcto, confirma la importación</li>
              </ol>
              
              <Button onClick={downloadTemplate} variant="secondary">
                📥 Descargar Plantilla Excel (.xlsx)
              </Button>
            </div>

            <div className="import-form">
              <div className="file-upload-area">
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleFileChange}
                  id="file-input"
                  style={{ display: 'none' }}
                />
                <label htmlFor="file-input" className="file-upload-label">
                  {importFile ? (
                    <>
                      ✅ {importFile.name}
                      <span className="file-size">({(importFile.size / 1024).toFixed(2)} KB)</span>
                    </>
                  ) : (
                    <>
                      📁 Seleccionar archivo Excel (.xlsx)
                      <span className="file-hint">Click para seleccionar o arrastra aquí</span>
                    </>
                  )}
                </label>
              </div>

              {importFile && (
                <Button
                  onClick={handleValidateFile}
                  variant="primary"
                  disabled={loading}
                >
                  {loading ? '⏳ Validando...' : '🔍 Validar y Vista Previa'}
                </Button>
              )}
            </div>

            {importResult && (
              <div className="import-result">
                <div className={`result-summary ${importResult.errores.length === 0 ? 'success' : 'error'}`}>
                  <h3>✅ Resultado Final de la Importación</h3>
                  <div className="result-stats">
                    <div className="result-stat success">
                      <span className="result-icon">✅</span>
                      <div>
                        <div className="result-label">Insertados</div>
                        <div className="result-value">{importResult.exitosos}</div>
                      </div>
                    </div>
                    <div className="result-stat">
                      <span className="result-icon">📊</span>
                      <div>
                        <div className="result-label">Total Procesado</div>
                        <div className="result-value">{importResult.total}</div>
                      </div>
                    </div>
                  </div>
                  
                  {importResult.errores.length === 0 ? (
                    <p className="success-message">
                      🎉 Todos los precios se importaron correctamente a la base de datos.
                    </p>
                  ) : (
                    <p className="error-message-box">
                      ❌ La importación fue cancelada. NO SE INSERTÓ NINGÚN REGISTRO por encontrar errores.
                    </p>
                  )}
                </div>

                {importResult.errores.length > 0 && (
                  <div className="error-list">
                    <h4>⚠️ Errores Que Causaron la Cancelación:</h4>
                    <table className="error-table">
                      <thead>
                        <tr>
                          <th>Fila</th>
                          <th>SKU</th>
                          <th>Error</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importResult.errores.slice(0, 10).map((err, index) => (
                          <tr key={index}>
                            <td>{err.fila}</td>
                            <td className="sku-cell">{err.sku}</td>
                            <td className="error-message">{err.error}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {importResult.errores.length > 10 && (
                      <p className="more-errors">
                        ... y {importResult.errores.length - 10} errores más
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal de Vista Previa de Importación */}
      {showImportModal && validationData && (
        <div className="modal-overlay">
          <div className="modal-content modal-large">
            <div className="modal-header">
              <h2>🔍 Vista Previa de Importación</h2>
              <button onClick={() => setShowImportModal(false)} className="close-btn">✕</button>
            </div>
            
            <div className="modal-body">
              {/* Resumen de validación */}
              <div className={`validation-summary ${validationData.valido ? 'valid' : 'invalid'}`}>
                <div className="validation-icon">
                  {validationData.valido ? '✅' : '⚠️'}
                </div>
                <div className="validation-content">
                  <h3>
                    {validationData.valido ? 
                      '✅ Archivo Válido - Listo para Importar' : 
                      `⚠️ Se encontraron ${validationData.errores.length} errores`}
                  </h3>
                  <p>
                    <strong>{validationData.datos_procesados.filter((d: any) => d.estado === 'ok').length}</strong> registros listos de <strong>{validationData.total}</strong> total
                  </p>
                  
                  {!validationData.valido && (
                    <div className="warning-box">
                      ⚠️ <strong>IMPORTANTE:</strong> Si continúas con errores, la importación será CANCELADA y NO SE INSERTARÁ NADA.
                      Corrige los errores y vuelve a subir el archivo.
                    </div>
                  )}
                </div>
              </div>

              {/* Tabla de vista previa */}
              <div className="preview-table-container">
                <h4>📋 Vista Previa de Datos:</h4>
                <div className="preview-table-scroll">
                  <table className="preview-table">
                    <thead>
                      <tr>
                        <th>Estado</th>
                        <th>Fila</th>
                        <th>SKU</th>
                        <th>ID Producto</th>
                        <th>Precio</th>
                        <th>Observaciones</th>
                        <th>Fecha</th>
                        <th>Acción</th>
                        <th>Mensaje</th>
                      </tr>
                    </thead>
                    <tbody>
                      {validationData.datos_procesados.slice(0, 20).map((dato: any, index: number) => (
                        <tr key={index} className={dato.estado === 'ok' ? 'row-ok' : 'row-error'}>
                          <td className="status-cell">
                            {dato.estado === 'ok' ? '✅' : '❌'}
                          </td>
                          <td>{dato.fila}</td>
                          <td className="sku-cell">{dato.sku}</td>
                          <td>{dato.id_producto || '-'}</td>
                          <td>${dato.precio?.toFixed(2) || '0.00'}</td>
                          <td className="obs-cell">{dato.observaciones || '-'}</td>
                          <td>{dato.fecha_registro || 'Ahora'}</td>
                          <td>{dato.accion || 'registro'}</td>
                          <td className={dato.estado === 'error' ? 'error-message' : 'success-text'}>
                            {dato.mensaje || '✓'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {validationData.datos_procesados.length > 20 && (
                  <p className="preview-note">
                    Mostrando 20 de {validationData.datos_procesados.length} registros
                  </p>
                )}
              </div>

              {/* Lista de errores */}
              {validationData.errores.length > 0 && (
                <div className="error-list">
                  <h4>❌ Errores Detectados:</h4>
                  <table className="error-table">
                    <thead>
                      <tr>
                        <th>Fila</th>
                        <th>SKU</th>
                        <th>Problema</th>
                      </tr>
                    </thead>
                    <tbody>
                      {validationData.errores.slice(0, 10).map((err: any, index: number) => (
                        <tr key={index}>
                          <td>{err.fila}</td>
                          <td className="sku-cell">{err.sku}</td>
                          <td className="error-message">{err.error}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {validationData.errores.length > 10 && (
                    <p className="more-errors">
                      ... y {validationData.errores.length - 10} errores más
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="modal-footer">
              <Button
                onClick={() => setShowImportModal(false)}
                variant="secondary"
              >
                Cancelar
              </Button>
              
              {validationData.valido && (
                <Button
                  onClick={handleConfirmImport}
                  variant="primary"
                  disabled={isImporting}
                >
                  {isImporting ? 
                    `⏳ Importando... ${importProgress}%` : 
                    `✅ Confirmar e Importar ${validationData.datos_procesados.filter((d: any) => d.estado === 'ok').length} Registros`}
                </Button>
              )}
              
              {!validationData.valido && (
                <p className="cancel-message">
                  ⚠️ Corrige los errores antes de importar
                </p>
              )}
            </div>

            {/* Barra de progreso */}
            {isImporting && (
              <div className="progress-bar-container">
                <div className="progress-bar">
                  <div 
                    className="progress-fill" 
                    style={{ width: `${importProgress}%` }}
                  ></div>
                </div>
                <p className="progress-text">
                  Importando... {importProgress}% completado
                  {importProgress < 100 && ' - Por favor espera...'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal de formulario */}
      {showForm && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>💰 Nuevo Precio</h2>
              <button onClick={() => setShowForm(false)} className="close-btn">✕</button>
            </div>
            
            <form onSubmit={handleCreatePrice} className="price-form">
              <div className="form-group">
                <label>Producto</label>
                <Input
                  type="text"
                  value={selectedProduct?.sku || ''}
                  onChange={() => {}}
                  disabled
                  className="form-input"
                />
              </div>
              
              <div className="form-group">
                <label>Precio (MXN) *</label>
                <Input
                  type="text"
                  value={formData.precio}
                  onChange={(value) => setFormData(prev => ({ ...prev, precio: value }))}
                  placeholder="0.00"
                  className="form-input"
                />
              </div>
              
              <div className="form-group">
                <label>Comentario</label>
                <textarea
                  value={formData.comentario}
                  onChange={(e) => setFormData(prev => ({ ...prev, comentario: e.target.value }))}
                  className="form-textarea"
                  rows={3}
                />
              </div>
              
              <div className="form-actions">
                <Button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="btn-secondary"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={loading}
                  className="btn-primary"
                >
                  {loading ? '🔄 Creando...' : '✅ Crear Precio'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};