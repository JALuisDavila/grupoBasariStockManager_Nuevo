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

type ViewMode = 'products' | 'history' | 'stats';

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
  
  // Estados de filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredProducts, setFilteredProducts] = useState<ProductoCompleto[]>([]);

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
            } catch (err) {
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
    } catch (err) {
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
    } catch (err) {
      setError('Error al crear precio');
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
    } catch (error) {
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
                    {filteredProducts.map((product: any) => {
                      const stats = product.estadisticas;
                      const stockReal = product.stock_real || [];
                      const stockTotal = stockReal.reduce((sum: number, stock: any) => {
                        return sum + (stock.cantidad || 0);
                      }, 0);
                      const valorTotal = stats && stockTotal > 0 
                        ? (stats.valor_total_stock || (stats.precio_actual * stockTotal))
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
                            {(product as any).marca_info?.nombre || product.marca || '-'}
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
      </div>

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