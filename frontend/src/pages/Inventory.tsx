import { useState, useEffect, useCallback, useMemo } from 'react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import {
  getStockGeneral,
  getResumenUbicaciones,
  getStockIndividualPorUbicacion,
  type ResumenUbicacion,
  type InventoryItem,
  type StockIndividual
} from '../api/inventory.api';
import { useCountry } from '../hooks/useCountry';
import '../styles/Inventory.css';
import '../styles/DashboardHome.css';

type ViewType = 'general' | 'individual';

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
  const [stockIndividual, setStockIndividual] = useState<StockIndividual[]>([]);
  
  // Datos filtrados
  const [filteredData, setFilteredData] = useState<(ResumenUbicacion | StockIndividual)[]>([]);
  
  // Estados de filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [marcaFilter, setMarcaFilter] = useState('all');
  const [modeloFilter, setModeloFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [stockLevelFilter, setStockLevelFilter] = useState('all'); // all, high, medium, low, empty
  const [codigoCajaFilter, setCodigoCajaFilter] = useState('');
  const [proveedorFilter, setProveedorFilter] = useState('all');
  
  // Ubicación seleccionada para vista "Por Ubicación" e "Individual"
  const [selectedUbicacionId, setSelectedUbicacionId] = useState<number | null>(null);
  const [locationShortcutOffset, setLocationShortcutOffset] = useState(0);

  // Función helper para obtener sufijo visual del proveedor
  const getProveedorSuffix = (
    proveedorNombre: string | null,
    idProveedorOrigen: number | null | undefined
  ): string => {
    // ✅ Si el proveedor origen es 1, NO se agrega ningún sufijo
    if (idProveedorOrigen === 1) return '';

    const nombreUpper = (proveedorNombre || '').toUpperCase();

    // ✅ Syscom: cuando el id es 2 o el nombre contiene "SYSCOM" → usar _S
    if (idProveedorOrigen === 2 || nombreUpper.includes('SYSCOM')) return '_S';

    if (!proveedorNombre) return '';

    // Mapeo de otros proveedores comunes a sus sufijos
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
    let filtered: (ResumenUbicacion | StockIndividual)[] = [];
    
    // Obtener datos según la vista activa
    if (activeView === 'general') {
      filtered = [...resumenUbicaciones]; // Mostrar resumen de ubicaciones
    } else if (activeView === 'individual') {
      filtered = [...stockIndividual];
      
      // ✅ Filtro por ubicación seleccionada (CRÍTICO: debe ser PRECISO)
      if (selectedUbicacionId !== null) {
        filtered = (filtered as StockIndividual[]).filter(item => item.id_ubicacion === selectedUbicacionId);
      }
    }

    // Filtro de búsqueda (aplica solo a vista individual)
    if (searchTerm && activeView === 'individual') {
      filtered = filtered.filter(item => {
        const hasSearchableFields = 'sku' in item || 'descripcion' in item;
        if (!hasSearchableFields) return false;
        const normalize = (value: unknown) =>
          (value ?? '')
            .toString()
            .replace(/[\s-]/g, '')
            .toLowerCase();

        const rawSku = 'sku' in item ? (item as any).sku : '';
        const rawEan = 'ean' in item ? (item as any).ean : '';
        const rawDescripcion = 'descripcion' in item ? (item as any).descripcion : '';

        const sku = normalize(rawSku);
        const ean = normalize(rawEan);
        const descripcion = normalize(rawDescripcion);
        const term = normalize(searchTerm);

        return (
          sku.includes(term) ||
          ean.includes(term) ||
          descripcion.includes(term)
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

    // Filtro por tipo de stock (solo vistas con tipo)
    if (typeFilter !== 'all' && activeView === 'individual') {
      filtered = filtered.filter(item => {
        const tipo = 'tipo' in item ? item.tipo : '';
        return tipo === typeFilter;
      });
    }

    // Filtros específicos y orden para vista individual
    if (activeView === 'individual') {
      let individualFiltered = filtered as StockIndividual[];

      // Filtro por nivel de stock
      if (stockLevelFilter !== 'all') {
        individualFiltered = individualFiltered.filter(item => {
          const cantidad = item.cantidad;
          if (stockLevelFilter === 'high') return cantidad > 45;
          if (stockLevelFilter === 'medium') return cantidad >= 5 && cantidad <= 45;
          if (stockLevelFilter === 'low') return cantidad >= 1 && cantidad <= 4;
          if (stockLevelFilter === 'empty') return cantidad === 0;
          return true;
        });
      }

      // Filtro por número de caja (codigo_caja)
      if (codigoCajaFilter) {
        const term = codigoCajaFilter.trim().toLowerCase();
        individualFiltered = individualFiltered.filter(item =>
          (item.codigo_caja || '').toLowerCase().includes(term)
        );
      }

      // Filtro por proveedor origen
      if (proveedorFilter !== 'all') {
        const proveedorTerm = proveedorFilter.toLowerCase();
        individualFiltered = individualFiltered.filter(item =>
          (item.proveedor_origen_nombre || '').toLowerCase() === proveedorTerm
        );
      }

      // Orden: primero sueltos (sin caja) y luego cajas por número de caja (menor a mayor)
      const sortedIndividual = [...individualFiltered].sort((a, b) => {
        const aLoose = a.codigo_caja === null;
        const bLoose = b.codigo_caja === null;

        if (aLoose && !bLoose) return -1;
        if (!aLoose && bLoose) return 1;
        if (aLoose && bLoose) return 0;

        const aNum = parseInt(a.codigo_caja || '0', 10);
        const bNum = parseInt(b.codigo_caja || '0', 10);

        if (!Number.isNaN(aNum) && !Number.isNaN(bNum)) {
          return aNum - bNum;
        }

        return (a.codigo_caja || '').localeCompare(b.codigo_caja || '');
      });

      setFilteredData(sortedIndividual);
      return;
    }

    // Vista general (resumen ubicaciones)
    setFilteredData(filtered);
  }, [
    searchTerm,
    marcaFilter,
    modeloFilter,
    typeFilter,
    stockLevelFilter,
    codigoCajaFilter,
    proveedorFilter,
    selectedUbicacionId,
    activeView,
    resumenUbicaciones,
    stockIndividual
  ]);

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
     setCodigoCajaFilter('');
     setProveedorFilter('all');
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

  // Atajos de teclado: cambiar entre vistas y navegar ubicaciones
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName;
      const isEditable =
        tagName === 'INPUT' ||
        tagName === 'TEXTAREA' ||
        tagName === 'SELECT' ||
        target?.isContentEditable;

      if (isEditable) return;

      // Tab (sin modificadores): alternar rápido entre Stock General y Stock Individual
      if (event.key === 'Tab' && !event.ctrlKey && !event.altKey && !event.metaKey) {
        event.preventDefault();
        setActiveView(prev => (prev === 'general' ? 'individual' : 'general'));
        setSelectedUbicacionId(null);
        return;
      }

      // Atajos F1..F12 solo aplican en vista individual
      if (activeView !== 'individual') return;

      // Alt + F1 / Alt + F2: cambiar de página de atajos de ubicaciones (bloques de 11)
      if (event.altKey && event.key === 'F1') {
        event.preventDefault();
        setLocationShortcutOffset(prev => Math.max(0, prev - 11));
        return;
      }

      if (event.altKey && event.key === 'F2') {
        event.preventDefault();
        setLocationShortcutOffset(prev => {
          const maxOffset = Math.max(0, resumenUbicaciones.length - 11);
          const next = prev + 11;
          return next > maxOffset ? maxOffset : next;
        });
        return;
      }

      if (event.altKey) return; // otros Alt+Fx: no interceptar

      // F1: ver todas las ubicaciones
      if (event.key === 'F1') {
        event.preventDefault();
        setSelectedUbicacionId(null);
        return;
      }

      // F2..F12: asignar ubicaciones según índice
      const match = /^F(\d+)$/.exec(event.key);
      if (!match) return;

      const fnNumber = parseInt(match[1], 10);
      if (fnNumber < 2 || fnNumber > 12) return;

      const index = locationShortcutOffset + (fnNumber - 2);
      if (index < 0 || index >= resumenUbicaciones.length) return;

      event.preventDefault();
      const ubicacion = resumenUbicaciones[index];
      setSelectedUbicacionId(ubicacion.id_ubicacion);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeView, resumenUbicaciones, locationShortcutOffset]);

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
      <div className="ubicaciones-grid compact-grid">
        {(filteredData as ResumenUbicacion[]).map((ubicacion) => (
          <div 
            key={ubicacion.id_ubicacion} 
            className="ubicacion-card compact-card"
            onClick={() => {
              setSelectedUbicacionId(ubicacion.id_ubicacion);
              setActiveView('individual');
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

        {/* Filtros específicos para Stock General */}
        <div className="inventory-filters inventory-filters-general">
          {/* Buscar SKU/EAN/Descripción */}
          <div className="filter-group">
            <label>🔍 Buscar SKU/EAN/Descripción</label>
            <Input
              type="text"
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="SKU, EAN o descripción..."
            />
          </div>

          {/* Marca */}
          <div className="filter-group">
            <label>🏷️ Marca</label>
            <select
              value={marcaFilter}
              onChange={(e) => setMarcaFilter(e.target.value)}
              className="filter-select"
            >
              <option value="all">Todas</option>
              {[...new Set(stockGeneral.map(item => (item as any).marca).filter(Boolean))].map(marca => (
                <option key={marca as string} value={(marca as string).toLowerCase()}>
                  {marca as string}
                </option>
              ))}
            </select>
          </div>

          {/* Modelo */}
          <div className="filter-group">
            <label>📦 Modelo</label>
            <Input
              type="text"
              value={modeloFilter}
              onChange={setModeloFilter}
              placeholder="Modelo del producto..."
            />
          </div>

          {/* Nivel de stock */}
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
              const proveedorSuffix = getProveedorSuffix(
                item.proveedor_origen_nombre,
                item.id_proveedor_origen
              );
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
    if (activeView !== 'individual' || resumenUbicaciones.length === 0) return null;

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
          <span className="shortcut-hint">F1</span>
        </button>
        {resumenUbicaciones.map((ubicacion, index) => {
          const shortcutIndex = index - locationShortcutOffset;
          const hasShortcut = shortcutIndex >= 0 && shortcutIndex <= 10;
          const fnNumber = hasShortcut ? shortcutIndex + 2 : null;

          return (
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
              {hasShortcut && fnNumber && (
                <span className="shortcut-hint">F{fnNumber}</span>
              )}
            </button>
          );
        })}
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
            📊 Stock General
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

        {/* Botones de navegación por ubicación (solo vista individual) */}
        {renderUbicacionButtons()}

        {/* Filtros específicos para Stock Individual por Ubicación */}
        {activeView === 'individual' && (
          <div className="inventory-filters inventory-filters-individual">
            {/* Buscar SKU/EAN/Descripción */}
            <div className="filter-group">
              <label>🔍 Buscar SKU/EAN/Descripción</label>
              <Input
                type="text"
                value={searchTerm}
                onChange={setSearchTerm}
                placeholder="SKU, EAN (incluye últimos dígitos) o descripción..."
              />
            </div>

            {/* Marca */}
            <div className="filter-group">
              <label>🏷️ Marca</label>
              <select
                value={marcaFilter}
                onChange={(e) => setMarcaFilter(e.target.value)}
                className="filter-select"
              >
                <option value="all">Todas</option>
                {[...new Set(stockIndividual.map(item => item.marca).filter(Boolean))].map(marca => (
                  <option key={marca} value={marca?.toLowerCase()}>
                    {marca}
                  </option>
                ))}
              </select>
            </div>

            {/* Modelo */}
            <div className="filter-group">
              <label>📦 Modelo</label>
              <Input
                type="text"
                value={modeloFilter}
                onChange={setModeloFilter}
                placeholder="Modelo del producto..."
              />
            </div>

            {/* Nivel de stock */}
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

            {/* Tipo de stock */}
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

            {/* Número de caja (codigo_caja) */}
            <div className="filter-group">
              <label>🧱 Num. de caja</label>
              <Input
                type="text"
                value={codigoCajaFilter}
                onChange={setCodigoCajaFilter}
                placeholder="Código de caja..."
              />
            </div>

            {/* Proveedor Origen */}
            <div className="filter-group">
              <label>🚚 Proveedor Origen</label>
              <select
                value={proveedorFilter}
                onChange={(e) => setProveedorFilter(e.target.value)}
                className="filter-select"
              >
                <option value="all">Todos</option>
                {[...new Set(stockIndividual.map(item => item.proveedor_origen_nombre).filter(Boolean))].map(proveedor => (
                  <option key={proveedor as string} value={(proveedor as string).toLowerCase()}>
                    {proveedor as string}
                  </option>
                ))}
              </select>
            </div>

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
        )}

        {/* Lista de inventario */}
        <div className="inventory-list">
          {activeView !== 'general' && (
            <div className="inventory-table-header">
              <h2 className="list-title">
                {selectedUbicacionId
                  ? `Stock Individual - ${resumenUbicaciones.find(u => u.id_ubicacion === selectedUbicacionId)?.nombre || 'Ubicación'}`
                  : 'Stock Individual - Todas las Ubicaciones'}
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
