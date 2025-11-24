import { useState, useEffect, useCallback, useMemo } from 'react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import {
  getStockGeneral,
  getResumenUbicaciones,
  getStockPorUbicacion,
  getStockIndividualPorUbicacion,
  type ResumenUbicacion,
  type InventoryItem,
  type StockIndividual,
  type StockByLocation
} from '../api/inventory.api';
import { useCountry } from '../hooks/useCountry';
import '../styles/Inventory.css';
import '../styles/DashboardHome.css';

type ViewType = 'general' | 'location' | 'individual';

export function Inventory() {
  const { paisSeleccionado, puedeEscribir } = useCountry();

  // Estados principales
  const [activeView, setActiveView] = useState<ViewType>('general');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  // Datos para cada vista
  const [stockGeneral, setStockGeneral] = useState<InventoryItem[]>([]);
  const [resumenUbicaciones, setResumenUbicaciones] = useState<ResumenUbicacion[]>([]);
  const [stockByLocation, setStockByLocation] = useState<StockByLocation[]>([]);
  const [stockIndividual, setStockIndividual] = useState<StockIndividual[]>([]);
  
  // Datos filtrados
  const [filteredData, setFilteredData] = useState<(ResumenUbicacion | StockByLocation | StockIndividual)[]>([]);
  
  // Estados de filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [marcaFilter, setMarcaFilter] = useState('all');
  const [modeloFilter, setModeloFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [stockLevelFilter, setStockLevelFilter] = useState('all'); // all, high, medium, low, empty
  
  // Ubicación seleccionada para vista "Por Ubicación" e "Individual"
  const [selectedUbicacionId, setSelectedUbicacionId] = useState<number | null>(null);

  // Función helper para obtener sufijo visual del proveedor
  const getProveedorSuffix = (proveedorNombre: string | null): string => {
    if (!proveedorNombre) return '';
    const nombreUpper = proveedorNombre.toUpperCase();
    // Mapeo de proveedores comunes a sus sufijos
    if (nombreUpper.includes('SYSCOM')) return '_S';
    if (nombreUpper.includes('ELEKTRA')) return '_E';
    if (nombreUpper.includes('STEREN')) return '_ST';
    // Si no coincide con ninguno conocido, usar primeras 2 letras
    return `_${nombreUpper.substring(0, 2)}`;
  };

  const loadInventoryData = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      if (activeView === 'general') {
        // Cargar ambos: stock general de productos Y resumen de ubicaciones
        const [responseGeneral, responseResumen] = await Promise.all([
          getStockGeneral(),
          getResumenUbicaciones()
        ]);
        
        if (responseGeneral.success) {
          setStockGeneral(responseGeneral.data);
        }
        
        if (responseResumen.success) {
          setResumenUbicaciones(responseResumen.data);
        }
        
        if (!responseGeneral.success || !responseResumen.success) {
          setError('Error al cargar el inventario general');
        }
      } else if (activeView === 'location') {
        const response = await getStockPorUbicacion();
        if (response.success) {
          setStockByLocation(response.data);
          setFilteredData(response.data);
        } else {
          setError('Error al cargar stock por ubicación');
        }
      } else if (activeView === 'individual') {
        const response = await getStockIndividualPorUbicacion(selectedUbicacionId || undefined);
        if (response.success) {
          setStockIndividual(response.data);
          setFilteredData(response.data);
        } else {
          setError('Error al cargar stock individual');
        }
      }
    } catch (error) {
      console.error('Error al cargar inventario:', error);
      setError('Error al conectar con el servidor');
    } finally {
      setLoading(false);
    }
  }, [activeView, selectedUbicacionId]);

  // Cargar datos según la vista activa
  useEffect(() => {
    loadInventoryData();
  }, [loadInventoryData]);

  // Función para obtener la clase de stock según el nivel
  const getStockClass = (stock: number): string => {
    if (stock > 45) {
      return 'stock-normal'; // Verde - Stock óptimo
    } else if (stock >= 5 && stock <= 45) {
      return 'stock-low'; // Amarillo - Stock medio/advertencia
    } else if (stock >= 1 && stock <= 4) {
      return 'stock-critical'; // Rojo - Stock bajo
    } else {
      return 'stock-empty'; // Gris - Sin stock
    }
  };


  const applyFilters = useCallback(() => {
    let filtered: (ResumenUbicacion | StockByLocation | StockIndividual)[] = [];
    
    // Obtener datos según la vista activa
    if (activeView === 'general') {
      filtered = [...resumenUbicaciones]; // Mostrar resumen de ubicaciones
    } else if (activeView === 'location') {
      filtered = [...stockByLocation];
      
      // Filtro por ubicación seleccionada
      if (selectedUbicacionId !== null) {
        filtered = (filtered as StockByLocation[]).filter(item => item.id_ubicacion === selectedUbicacionId);
      }
    } else if (activeView === 'individual') {
      filtered = [...stockIndividual];
      
      // ✅ Filtro por ubicación seleccionada (CRÍTICO: debe ser PRECISO)
      if (selectedUbicacionId !== null) {
        filtered = (filtered as StockIndividual[]).filter(item => item.id_ubicacion === selectedUbicacionId);
      }
    }

    // Filtro de búsqueda (aplica a todas las vistas excepto general)
    if (searchTerm && activeView !== 'general') {
      filtered = filtered.filter(item => {
        const hasSearchableFields = 'sku' in item || 'descripcion' in item;
        if (!hasSearchableFields) return false;
        
        const sku = 'sku' in item ? item.sku : '';
        const ean = 'ean' in item ? item.ean : '';
        const descripcion = 'descripcion' in item ? item.descripcion : '';
        
        return (
          sku?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          ean?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          descripcion?.toLowerCase().includes(searchTerm.toLowerCase())
        );
      });
    }

    // Filtro por marca (solo para vista individual)
    if (marcaFilter !== 'all' && activeView === 'individual') {
      filtered = (filtered as StockIndividual[]).filter(item => 
        item.marca?.toLowerCase() === marcaFilter.toLowerCase()
      );
    }

    // Filtro por modelo (solo para vista individual)
    if (modeloFilter && activeView === 'individual') {
      filtered = (filtered as StockIndividual[]).filter(item => 
        item.modelo?.toLowerCase().includes(modeloFilter.toLowerCase())
      );
    }

    // Filtro por tipo de stock
    if (typeFilter !== 'all' && activeView !== 'general') {
      filtered = filtered.filter(item => {
        const tipo = 'tipo' in item ? item.tipo : '';
        return tipo === typeFilter;
      });
    }

    // Filtro por nivel de stock (solo para vista individual)
    if (stockLevelFilter !== 'all' && activeView === 'individual') {
      filtered = (filtered as StockIndividual[]).filter(item => {
        const cantidad = item.cantidad;
        if (stockLevelFilter === 'high') return cantidad > 45;
        if (stockLevelFilter === 'medium') return cantidad >= 5 && cantidad <= 45;
        if (stockLevelFilter === 'low') return cantidad >= 1 && cantidad <= 4;
        if (stockLevelFilter === 'empty') return cantidad === 0;
        return true;
      });
    }

    setFilteredData(filtered);
  }, [searchTerm, marcaFilter, modeloFilter, typeFilter, stockLevelFilter, selectedUbicacionId, activeView, resumenUbicaciones, stockByLocation, stockIndividual]);

  // Aplicar filtros cuando cambien las dependencias
  useEffect(() => {
    applyFilters();
  }, [applyFilters]);

  // Limpiar filtros
  const clearFilters = () => {
    setSearchTerm('');
    setMarcaFilter('all');
    setModeloFilter('');
    setTypeFilter('all');
    setStockLevelFilter('all');
    setSelectedUbicacionId(null);
  };

  // Calcular estadísticas según la vista activa
  const calculateStats = () => {
    if (activeView === 'general') {
      const totalPiezas = resumenUbicaciones.reduce((sum, item) => sum + item.total_piezas, 0);
      const totalCajas = resumenUbicaciones.reduce((sum, item) => sum + item.total_cajas, 0);
      const totalSueltos = resumenUbicaciones.reduce((sum, item) => sum + item.piezas_sueltas, 0);
      
      return {
        label1: 'Total Ubicaciones',
        value1: resumenUbicaciones.length,
        label2: 'Total Piezas',
        value2: totalPiezas,
        label3: 'Total Cajas',
        value3: totalCajas,
        label4: 'Piezas Sueltas',
        value4: totalSueltos
      };
    } else if (activeView === 'location') {
      return {
        label1: 'Registros',
        value1: stockByLocation.length,
        label2: 'Total Stock',
        value2: stockByLocation.reduce((sum, item) => sum + item.cantidad_en_ubicacion, 0),
        label3: 'Ubicaciones',
        value3: new Set(stockByLocation.map(item => item.ubicacion)).size,
        label4: 'Cajas',
        value4: stockByLocation.reduce((sum, item) => sum + item.num_cajas, 0)
      };
    } else {
      // Vista individual
      const enCajas = stockIndividual.filter(item => item.codigo_caja !== null);
      const sueltos = stockIndividual.filter(item => item.codigo_caja === null);
      
      return {
        label1: 'Total Registros',
        value1: stockIndividual.length,
        label2: 'Total Piezas',
        value2: stockIndividual.reduce((sum, item) => sum + item.cantidad, 0),
        label3: 'En Cajas',
        value3: enCajas.reduce((sum, item) => sum + item.cantidad, 0),
        label4: 'Sueltos',
        value4: sueltos.reduce((sum, item) => sum + item.cantidad, 0)
      };
    }
  };

  const stats = calculateStats();

  // ==========================================
  // FILTROS PARA STOCK GENERAL (DASHBOARD)
  // ==========================================
  const filteredStockGeneral = useMemo(() => {
    let data = [...stockGeneral];

    // Búsqueda por SKU / EAN / descripción (incluye últimos dígitos)
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      data = data.filter((item) => {
        const sku = (item as any).sku?.toLowerCase() || '';
        const ean = (item as any).ean?.toLowerCase() || '';
        const descripcion = (item as any).descripcion?.toLowerCase() || '';

        return (
          sku.includes(term) ||
          ean.includes(term) ||
          descripcion.includes(term)
        );
      });
    }

    // Filtro por marca
    if (marcaFilter !== 'all') {
      data = data.filter((item) =>
        (item as any).marca?.toLowerCase() === marcaFilter.toLowerCase()
      );
    }

    // Filtro por modelo (opcional también para general)
    if (modeloFilter) {
      data = data.filter((item) =>
        (item as any).modelo?.toLowerCase().includes(modeloFilter.toLowerCase())
      );
    }

    // Filtro por nivel de stock (usando stock_total)
    if (stockLevelFilter !== 'all') {
      data = data.filter((item) => {
        const cantidad = (item as any).stock_total || 0;
        if (stockLevelFilter === 'high') return cantidad > 45;
        if (stockLevelFilter === 'medium') return cantidad >= 5 && cantidad <= 45;
        if (stockLevelFilter === 'low') return cantidad >= 1 && cantidad <= 4;
        if (stockLevelFilter === 'empty') return cantidad === 0;
        return true;
      });
    }

    return data;
  }, [stockGeneral, searchTerm, marcaFilter, modeloFilter, stockLevelFilter]);

  // Renderizar tabla de resumen de ubicaciones (Vista General)
  const renderResumenUbicaciones = () => {
    return (
      <div className="ubicaciones-grid">
        {(filteredData as ResumenUbicacion[]).map((ubicacion) => (
          <div 
            key={ubicacion.id_ubicacion} 
            className="ubicacion-card"
            onClick={() => {
              setSelectedUbicacionId(ubicacion.id_ubicacion);
              setActiveView('location');
            }}
          >
            <div className="ubicacion-card-header">
              <h3 className="ubicacion-nombre">
                📍 {ubicacion.nombre}
              </h3>
              <span className={`ubicacion-tipo tipo-${ubicacion.tipo}`}>
                {ubicacion.tipo}
              </span>
            </div>
            
            <div className="ubicacion-stats">
              <div className="ubicacion-stat">
                <span className="stat-label">Total Piezas</span>
                <span className="stat-value">{(ubicacion.total_piezas || 0).toLocaleString()}</span>
              </div>
              
              <div className="ubicacion-breakdown">
                <div className="breakdown-item">
                  <span className="breakdown-icon">📦</span>
                  <div>
                    <div className="breakdown-label">En Cajas</div>
                    <div className="breakdown-value">
                      {ubicacion.total_cajas || 0} cajas ({(ubicacion.piezas_en_cajas || 0).toLocaleString()} pzs)
                    </div>
                  </div>
                </div>
                
                <div className="breakdown-item">
                  <span className="breakdown-icon">🔹</span>
                  <div>
                    <div className="breakdown-label">Sueltos</div>
                    <div className="breakdown-value">
                      {(ubicacion.piezas_sueltas || 0).toLocaleString()} pzs
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="ubicacion-footer">
              <span className="ubicacion-productos">
                {ubicacion.total_productos || 0} registros
              </span>
              <span className="ubicacion-action">
                Ver detalles →
              </span>
            </div>
          </div>
        ))}
      </div>
    );
  };

  // Renderizar tabla de stock general por producto
  const renderTablaStockGeneral = () => {
    return (
      <div className="stock-general-section">
        <div className="section-header">
          <h2 className="section-title">📊 Stock General por Producto</h2>
          <span className="section-count">{stockGeneral.length} productos</span>
        </div>
        <div className="inventory-table">
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>EAN</th>
                <th>Descripción</th>
                <th>Modelo</th>
                <th>Marca</th>
                <th>Stock Total</th>
                <th>Ubicaciones</th>
                <th>Total Cajas</th>
                <th>Total Sueltos</th>
              </tr>
            </thead>
            <tbody>
              {filteredStockGeneral.map((item, index) => {
                const producto = item as InventoryItem & { ean?: string; modelo?: string; total_cajas?: number; total_sueltos?: number };
                return (
                  <tr key={`product-${producto.id_producto}-${index}`}>
                    <td className="sku-cell">{producto.sku}</td>
                    <td className="sku-cell">{producto.ean || '-'}</td>
                    <td className="product-cell">{producto.descripcion}</td>
                    <td>{producto.modelo || '-'}</td>
                    <td>{producto.marca || '-'}</td>
                    <td className="stock-cell">
                      <span className={`stock-value ${getStockClass(producto.stock_total)}`}>
                        {producto.stock_total || 0}
                      </span>
                    </td>
                    <td className="text-center">{producto.ubicaciones || 0}</td>
                    <td className="text-center">{producto.total_cajas || 0}</td>
                    <td className="text-center">{producto.total_sueltos || 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // Renderizar tabla según vista activa
  const renderTable = () => {
    if (activeView === 'general') {
      return (
        <>
          {renderResumenUbicaciones()}
          {renderTablaStockGeneral()}
        </>
      );
    } else if (activeView === 'location') {
      return (
        <table>
          <thead>
            <tr>
              <th>📍 Ubicación</th>
              <th>SKU</th>
              <th>Producto</th>
              <th>Cantidad</th>
              <th>Cajas</th>
              <th>Tipo</th>
            </tr>
          </thead>
          <tbody>
            {(filteredData as StockByLocation[]).map((item, index) => (
              <tr key={`location-${item.id_producto}-${item.id_ubicacion}-${item.tipo}-${index}`}>
                <td>
                  <span className="location-badge" title={`ID: ${item.id_ubicacion}`}>
                    📍 {item.ubicacion}
                  </span>
                </td>
                <td className="sku-cell">{item.sku}</td>
                <td className="product-cell">{item.descripcion}</td>
                <td className="stock-cell">
                  <span className={`stock-value ${getStockClass(item.cantidad_en_ubicacion)}`}>{item.cantidad_en_ubicacion}</span>
                </td>
                <td className="text-center">{item.num_cajas}</td>
                <td>
                  <span className={`type-badge type-${item.tipo}`}>{item.tipo}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    } else {
      // Vista individual por ubicación
      return (
        <table>
          <thead>
            <tr>
              <th>SKU</th>
              <th>EAN</th>
              <th>Descripción</th>
              <th>Modelo</th>
              <th>Marca</th>
              <th>📍 Ubicación</th>
              <th>Num. Caja</th>
              <th>Estado</th>
              <th>Tipo</th>
              <th>Proveedor Origen</th>
              <th>Cantidad</th>
            </tr>
          </thead>
          <tbody>
            {(filteredData as StockIndividual[]).map((item, index) => {
              const proveedorSuffix = getProveedorSuffix(item.proveedor_origen_nombre);
              const skuDisplay = item.proveedor_origen_nombre 
                ? `${item.sku}${proveedorSuffix}` 
                : item.sku;
              
              return (
                <tr key={`individual-${item.id_stock}-${item.id_ubicacion}-${index}`}>
                  <td className="sku-cell" title={item.sku}>
                    {skuDisplay}
                  </td>
                  <td className="sku-cell">{item.ean || '-'}</td>
                  <td className="product-cell">{item.descripcion}</td>
                  <td>{item.modelo || '-'}</td>
                  <td>{item.marca || '-'}</td>
                  <td>
                    <span className="location-badge" title={`ID: ${item.id_ubicacion}`}>
                      📍 {item.ubicacion}
                    </span>
                  </td>
                  <td className="sku-cell">
                    {item.codigo_caja ? (
                      <span className="box-badge">{item.codigo_caja}</span>
                    ) : (
                      <span className="loose-badge">suelto</span>
                    )}
                  </td>
                  <td className="text-center">
                    {item.estado_caja ? (
                      <span className={`status-badge status-${item.estado_caja}`}>
                        {item.estado_caja}
                      </span>
                    ) : (
                      <span className="text-muted">-</span>
                    )}
                  </td>
                  <td>
                    <span className={`type-badge type-${item.tipo}`}>{item.tipo}</span>
                  </td>
                  <td className="text-center">
                    {item.proveedor_origen_nombre ? (
                      <span className="supplier-badge" title={`ID: ${item.id_proveedor_origen}`}>
                        {item.proveedor_origen_nombre}
                      </span>
                    ) : (
                      <span className="text-muted">-</span>
                    )}
                  </td>
                  <td className="stock-cell">
                    <span className={`stock-value ${getStockClass(item.cantidad)}`}>
                      {item.cantidad}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      );
    }
  };

  // Renderizar botones de ubicación para navegación rápida
  const renderUbicacionButtons = () => {
    if ((activeView !== 'location' && activeView !== 'individual') || resumenUbicaciones.length === 0) return null;

    return (
      <div className="ubicacion-buttons">
        <button
          className={`ubicacion-btn ${selectedUbicacionId === null ? 'active' : ''}`}
          onClick={() => {
            setSelectedUbicacionId(null);
            if (activeView === 'individual') {
              loadInventoryData();
            }
          }}
        >
          📍 Todas las Ubicaciones
        </button>
        {resumenUbicaciones.map((ubicacion) => (
          <button
            key={ubicacion.id_ubicacion}
            className={`ubicacion-btn ${selectedUbicacionId === ubicacion.id_ubicacion ? 'active' : ''}`}
            onClick={() => {
              setSelectedUbicacionId(ubicacion.id_ubicacion);
              if (activeView === 'individual') {
                loadInventoryData();
              }
            }}
          >
            📍 {ubicacion.nombre}
            <span className="ubicacion-btn-count">{ubicacion.total_piezas}</span>
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="dashboard-home">
      <div className="dashboard-header">
        <div className="dashboard-title-section">
          <h1 className="dashboard-title">Gestión de Inventario</h1>
          <p className="dashboard-subtitle">
            Control y seguimiento de stock en {paisSeleccionado.toUpperCase()}
            {!puedeEscribir && <span className="readonly-badge"> (Solo lectura)</span>}
          </p>
        </div>
        <div className="dashboard-actions">
          <Button
            onClick={() => loadInventoryData()}
            variant="secondary"
            className="dashboard-action-btn-secondary"
          >
            🔄 Actualizar
          </Button>
          <Button
            onClick={() => console.log('Exportar inventario')}
            variant="primary"
            className="dashboard-action-btn-primary"
          >
            📥 Exportar
          </Button>
        </div>
      </div>

      <div className="dashboard-content">
        {/* Mensajes de estado */}
        {error && (
          <div className="alert alert-error">
            <span>⚠️</span>
            {error}
            <button onClick={() => setError(null)} className="alert-close">×</button>
          </div>
        )}

        {success && (
          <div className="alert alert-success">
            <span>✅</span>
            {success}
            <button onClick={() => setSuccess(null)} className="alert-close">×</button>
          </div>
        )}

        {/* Pestañas de vistas */}
        <div className="inventory-tabs">
          <button
            className={`inventory-tab ${activeView === 'general' ? 'active' : ''}`}
            onClick={() => {
              setActiveView('general');
              setSelectedUbicacionId(null);
              clearFilters();
            }}
          >
            📊 Dashboard
          </button>
          <button
            className={`inventory-tab ${activeView === 'location' ? 'active' : ''}`}
            onClick={() => {
              setActiveView('location');
              clearFilters();
            }}
          >
            📍 Por Ubicación (Agrupado)
          </button>
          <button
            className={`inventory-tab ${activeView === 'individual' ? 'active' : ''}`}
            onClick={() => {
              setActiveView('individual');
              clearFilters();
            }}
          >
            📋 Stock Individual por Ubicación
          </button>
        </div>

        {/* Estadísticas */}
        <div className="inventory-stats">
          <div className="stat-card">
            <div className="stat-icon">📦</div>
            <div className="stat-info">
              <span className="stat-label">{stats.label1}</span>
              <span className="stat-value">{(stats.value1 || 0).toLocaleString()}</span>
            </div>
          </div>
          <div className="stat-card stat-success">
            <div className="stat-icon">📊</div>
            <div className="stat-info">
              <span className="stat-label">{stats.label2}</span>
              <span className="stat-value">{(stats.value2 || 0).toLocaleString()}</span>
            </div>
          </div>
          <div className="stat-card stat-warning">
            <div className="stat-icon">📍</div>
            <div className="stat-info">
              <span className="stat-label">{stats.label3}</span>
              <span className="stat-value">{(stats.value3 || 0).toLocaleString()}</span>
            </div>
          </div>
          <div className="stat-card stat-danger">
            <div className="stat-icon">📋</div>
            <div className="stat-info">
              <span className="stat-label">{stats.label4}</span>
              <span className="stat-value">{(stats.value4 || 0).toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Botones de navegación por ubicación */}
        {renderUbicacionButtons()}

        {/* Filtros (disponibles también en Dashboard para la tabla de stock general) */}
        <div className="inventory-filters">
          {/* Buscar SKU/EAN */}
          <div className="filter-group">
            <label>🔍 Buscar SKU/EAN</label>
            <Input
              type="text"
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder={activeView === 'individual' ? "SKU o EAN..." : "SKU, EAN o nombre..."}
            />
          </div>

          {/* Marca: aplica para vista individual y dashboard (stock general) */}
          {(activeView === 'individual' || activeView === 'general') && (
            <div className="filter-group">
              <label>🏷️ Marca</label>
              <select
                value={marcaFilter}
                onChange={(e) => setMarcaFilter(e.target.value)}
                className="filter-select"
              >
                <option value="all">Todas</option>
                {activeView === 'individual'
                  ? [...new Set(stockIndividual.map(item => item.marca).filter(Boolean))].map(marca => (
                      <option key={marca} value={marca?.toLowerCase()}>
                        {marca}
                      </option>
                    ))
                  : [...new Set(stockGeneral.map(item => (item as any).marca).filter(Boolean))].map(marca => (
                      <option key={marca as string} value={(marca as string).toLowerCase()}>
                        {marca as string}
                      </option>
                    ))}
              </select>
            </div>
          )}

          {/* Modelo: útil en vistas por producto (individual y general) */}
          {(activeView === 'individual' || activeView === 'general') && (
            <div className="filter-group">
              <label>📦 Modelo</label>
              <Input
                type="text"
                value={modeloFilter}
                onChange={setModeloFilter}
                placeholder="Modelo del producto..."
              />
            </div>
          )}

          {/* Nivel de stock: se aplica en vista individual y en stock general */}
          {(activeView === 'individual' || activeView === 'general') && (
            <div className="filter-group">
              <label>📊 Nivel de Stock</label>
              <select
                value={stockLevelFilter}
                onChange={(e) => setStockLevelFilter(e.target.value)}
                className="filter-select"
              >
                <option value="all">Todos los niveles</option>
                <option value="high">Alto (&gt; 45)</option>
                <option value="medium">Medio (5-45)</option>
                <option value="low">Bajo (1-4)</option>
                <option value="empty">Sin stock (0)</option>
              </select>
            </div>
          )}

          {/* Tipo de stock: solo para vistas que manejan tipos (no dashboard general) */}
          {activeView !== 'general' && (
            <div className="filter-group">
              <label>🏷️ Tipo</label>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="filter-select"
              >
                <option value="all">Todos</option>
                <option value="general">General</option>
                <option value="reserva">Reserva</option>
                <option value="damaged">Dañado</option>
              </select>
            </div>
          )}

          <div className="filter-group">
            <label>&nbsp;</label>
            <Button
              onClick={clearFilters}
              variant="secondary"
            >
              🗑️ Limpiar Filtros
            </Button>
          </div>
        </div>

        {/* Lista de inventario */}
        <div className="inventory-list">
          {activeView !== 'general' && (
            <div className="inventory-table-header">
              <h2 className="list-title">
                {activeView === 'location' && (selectedUbicacionId ? 
                  `Stock en ${resumenUbicaciones.find(u => u.id_ubicacion === selectedUbicacionId)?.nombre || 'Ubicación'}` : 
                  'Stock por Ubicación (Agrupado)')}
                {activeView === 'individual' && (selectedUbicacionId ?
                  `Stock Individual - ${resumenUbicaciones.find(u => u.id_ubicacion === selectedUbicacionId)?.nombre || 'Ubicación'}` :
                  'Stock Individual - Todas las Ubicaciones')}
              </h2>
              <span className="list-count">{filteredData.length} registros</span>
            </div>
          )}

          {loading ? (
            <div className="loading-state">
              <div className="loading-spinner"></div>
              <p>Cargando inventario de {paisSeleccionado}...</p>
            </div>
          ) : filteredData.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📦</div>
              <h3>No se encontraron registros</h3>
              <p>
                {activeView === 'general' ? 
                  'No hay ubicaciones registradas en esta base de datos' : 
                  'Intenta ajustar los filtros de búsqueda'}
              </p>
            </div>
          ) : (
            <div className={activeView === 'general' ? '' : 'inventory-table'}>
              {renderTable()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
