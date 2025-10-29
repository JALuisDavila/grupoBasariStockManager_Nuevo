import { useState, useEffect } from 'react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import {
  getStockGeneral,
  getStockPorUbicacion,
  getStockPorCaja,
  getStockSuelto
} from '../api/inventory.api';
import { apiClient } from '../api/client';
import type {
  InventoryItem,
  StockByLocation,
  StockByBox,
  StockLoose
} from '../api/inventory.api';
import '../styles/Inventory.css';
import '../styles/DashboardHome.css';

type ViewType = 'general' | 'location' | 'box' | 'loose';

export function Inventory() {
  // Estados principales
  const [activeView, setActiveView] = useState<ViewType>('general');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  // Datos para cada vista
  const [inventoryGeneral, setInventoryGeneral] = useState<InventoryItem[]>([]);
  const [stockByLocation, setStockByLocation] = useState<StockByLocation[]>([]);
  const [stockByBox, setStockByBox] = useState<StockByBox[]>([]);
  const [stockLoose, setStockLoose] = useState<StockLoose[]>([]);
  
  // Datos filtrados
  const [filteredData, setFilteredData] = useState<any[]>([]);
  
  // Estados de filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [locationFilter, setLocationFilter] = useState('all');
  const [boxFilter, setBoxFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  
  // Ubicaciones reales
  const [ubicaciones, setUbicaciones] = useState<Array<{id_ubicacion: number, nombre: string}>>([]);

  // Cargar datos según la vista activa
  useEffect(() => {
    loadInventoryData();
  }, [activeView]);

  const loadInventoryData = async () => {
    setLoading(true);
    setError(null);
    
    try {
      if (activeView === 'general') {
        const response = await getStockGeneral();
        if (response.success) {
          setInventoryGeneral(response.data);
          setFilteredData(response.data);
        } else {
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
      } else if (activeView === 'box') {
        const response = await getStockPorCaja();
        if (response.success) {
          setStockByBox(response.data);
          setFilteredData(response.data);
        } else {
          setError('Error al cargar stock por caja');
        }
      } else if (activeView === 'loose') {
        const response = await getStockSuelto();
        if (response.success) {
          setStockLoose(response.data);
          setFilteredData(response.data);
        } else {
          setError('Error al cargar stock suelto');
        }
      }
    } catch (error) {
      console.error('Error al cargar inventario:', error);
      setError('Error al conectar con el servidor');
    } finally {
      setLoading(false);
    }
  };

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

  // Cargar ubicaciones reales
  const loadUbicaciones = async () => {
    try {
      const response: any = await apiClient.get('/inventory/locations');
      if (response && response.data) {
        const ubicacionesActivas = response.data.filter((u: any) => u.activa);
        setUbicaciones(ubicacionesActivas.map((u: any) => ({
          id_ubicacion: u.id_ubicacion,
          nombre: u.nombre
        })));
      }
    } catch (error) {
      console.error('Error al cargar ubicaciones:', error);
    }
  };

  // Cargar ubicaciones al inicio
  useEffect(() => {
    loadUbicaciones();
  }, []);

  // Aplicar filtros según la vista activa
  useEffect(() => {
    applyFilters();
  }, [searchTerm, locationFilter, boxFilter, typeFilter, activeView, inventoryGeneral, stockByLocation, stockByBox, stockLoose]);

  const applyFilters = () => {
    let filtered: any[] = [];
    
    // Obtener datos según la vista activa
    if (activeView === 'general') {
      filtered = [...inventoryGeneral];
    } else if (activeView === 'location') {
      filtered = [...stockByLocation];
    } else if (activeView === 'box') {
      filtered = [...stockByBox];
    } else if (activeView === 'loose') {
      filtered = [...stockLoose];
    }

    // Filtro de búsqueda (aplica a todas las vistas)
    if (searchTerm) {
      filtered = filtered.filter((item: any) =>
        item.sku?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.descripcion?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.codigo_caja?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Filtro por ubicación (para vistas que tienen ubicación)
    if (locationFilter !== 'all' && activeView !== 'general') {
      filtered = filtered.filter((item: any) => 
        item.ubicacion?.toLowerCase() === locationFilter.toLowerCase()
      );
    }

    // Filtro por caja (solo para vista de cajas)
    if (boxFilter !== 'all' && activeView === 'box') {
      filtered = filtered.filter((item: any) => 
        item.codigo_caja?.toLowerCase().includes(boxFilter.toLowerCase())
      );
    }

    // Filtro por tipo de stock
    if (typeFilter !== 'all') {
      filtered = filtered.filter((item: any) => item.tipo === typeFilter);
    }

    setFilteredData(filtered);
  };

  // El inventario es solo de visualización - no se hacen ajustes aquí

  // Calcular estadísticas según la vista activa
  const calculateStats = () => {
    if (activeView === 'general') {
      return {
        label1: 'Total Productos',
        value1: inventoryGeneral.length,
        label2: 'Total Stock',
        value2: inventoryGeneral.reduce((sum, item) => sum + item.stock_total, 0),
        label3: 'Ubicaciones',
        value3: inventoryGeneral.reduce((sum, item) => sum + (item.ubicaciones || 0), 0),
        label4: 'Cajas Usadas',
        value4: inventoryGeneral.reduce((sum, item) => sum + (item.cajas_usadas || 0), 0)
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
    } else if (activeView === 'box') {
      return {
        label1: 'Total Cajas',
        value1: stockByBox.length,
        label2: 'Total Stock',
        value2: stockByBox.reduce((sum, item) => sum + item.cantidad, 0),
        label3: 'Activas',
        value3: stockByBox.filter(item => item.estatus === 'activa').length,
        label4: 'Cerradas',
        value4: stockByBox.filter(item => item.estatus === 'cerrada').length
      };
    } else {
      return {
        label1: 'Total Items',
        value1: stockLoose.length,
        label2: 'Total Stock',
        value2: stockLoose.reduce((sum, item) => sum + item.cantidad, 0),
        label3: 'Ubicaciones',
        value3: new Set(stockLoose.map(item => item.ubicacion)).size,
        label4: 'Productos',
        value4: new Set(stockLoose.map(item => item.id_producto)).size
      };
    }
  };

  const stats = calculateStats();

  // Renderizar tabla según vista activa
  const renderTable = () => {
    if (activeView === 'general') {
      return (
        <table>
          <thead>
            <tr>
              <th>SKU</th>
              <th>Producto</th>
              <th>Stock Total</th>
              <th>Ubicaciones</th>
              <th>Cajas</th>
              <th>Último Mov.</th>
            </tr>
          </thead>
          <tbody>
            {filteredData.map((item: InventoryItem, index: number) => (
              <tr key={`product-${item.id_producto}-${item.sku}-${index}`}>
                <td className="sku-cell">{item.sku}</td>
                <td className="product-cell">
                  <div className="product-info">
                    <strong>{item.descripcion}</strong>
                    {item.marca && <span className="product-brand">{item.marca}</span>}
                  </div>
                </td>
                <td className="stock-cell">
                  <span className={`stock-value ${getStockClass(item.stock_total)}`}>{item.stock_total}</span>
                </td>
                <td className="text-center">{item.ubicaciones || 0}</td>
                <td className="text-center">{item.cajas_usadas || 0}</td>
                <td className="date-cell">{item.ultimo_movimiento || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    } else if (activeView === 'location') {
      return (
        <table>
          <thead>
            <tr>
              <th>Ubicación</th>
              <th>SKU</th>
              <th>Producto</th>
              <th>Cantidad</th>
              <th>Cajas</th>
              <th>Tipo</th>
            </tr>
          </thead>
          <tbody>
            {filteredData.map((item: StockByLocation, index: number) => (
              <tr key={`location-${item.id_producto}-${item.id_ubicacion}-${item.tipo}-${index}`}>
                <td>
                  <span className="location-badge">{item.ubicacion}</span>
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
    } else if (activeView === 'box') {
      return (
        <table>
          <thead>
            <tr>
              <th>Código Caja</th>
              <th>Ubicación</th>
              <th>SKU</th>
              <th>Producto</th>
              <th>Cantidad</th>
              <th>Estado</th>
              <th>Tipo</th>
            </tr>
          </thead>
          <tbody>
            {filteredData.map((item: StockByBox, index: number) => (
              <tr key={`${item.id_caja}-${item.id_producto}-${item.tipo}-${index}`}>
                <td className="sku-cell">{item.codigo_caja}</td>
                <td>
                  <span className="location-badge">{item.ubicacion}</span>
                </td>
                <td className="sku-cell">{item.sku}</td>
                <td className="product-cell">{item.descripcion}</td>
                <td className="stock-cell">
                  <span className={`stock-value ${getStockClass(item.cantidad)}`}>{item.cantidad}</span>
                </td>
                <td>
                  <span className={`status-badge status-${item.estatus}`}>
                    {item.estatus}
                  </span>
                </td>
                <td>
                  <span className={`type-badge type-${item.tipo}`}>{item.tipo}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    } else {
      return (
        <table>
          <thead>
            <tr>
              <th>Ubicación</th>
              <th>SKU</th>
              <th>Producto</th>
              <th>Cantidad</th>
              <th>Tipo</th>
            </tr>
          </thead>
          <tbody>
            {filteredData.map((item: StockLoose, index: number) => (
              <tr key={`loose-${item.id_producto}-${item.id_ubicacion}-${item.tipo}-${index}`}>
                <td>
                  <span className="location-badge">{item.ubicacion}</span>
                </td>
                <td className="sku-cell">{item.sku}</td>
                <td className="product-cell">{item.descripcion}</td>
                <td className="stock-cell">
                  <span className={`stock-value ${getStockClass(item.cantidad)}`}>{item.cantidad}</span>
                </td>
                <td>
                  <span className={`type-badge type-${item.tipo}`}>{item.tipo}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    }
  };

  return (
    <div className="dashboard-home">
      <div className="dashboard-header">
        <div className="dashboard-title-section">
          <h1 className="dashboard-title">Gestión de Inventario</h1>
          <p className="dashboard-subtitle">Control y seguimiento de stock en tiempo real</p>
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
            onClick={() => setActiveView('general')}
          >
            📊 Stock General
          </button>
          <button
            className={`inventory-tab ${activeView === 'location' ? 'active' : ''}`}
            onClick={() => setActiveView('location')}
          >
            📍 Por Ubicación
          </button>
          <button
            className={`inventory-tab ${activeView === 'box' ? 'active' : ''}`}
            onClick={() => setActiveView('box')}
          >
            📦 Por Caja
          </button>
          <button
            className={`inventory-tab ${activeView === 'loose' ? 'active' : ''}`}
            onClick={() => setActiveView('loose')}
          >
            🏷️ Stock Suelto
          </button>
        </div>

        {/* Estadísticas */}
        <div className="inventory-stats">
          <div className="stat-card">
            <div className="stat-icon">📦</div>
            <div className="stat-info">
              <span className="stat-label">{stats.label1}</span>
              <span className="stat-value">{stats.value1}</span>
            </div>
          </div>
          <div className="stat-card stat-success">
            <div className="stat-icon">📊</div>
            <div className="stat-info">
              <span className="stat-label">{stats.label2}</span>
              <span className="stat-value">{stats.value2}</span>
            </div>
          </div>
          <div className="stat-card stat-warning">
            <div className="stat-icon">📍</div>
            <div className="stat-info">
              <span className="stat-label">{stats.label3}</span>
              <span className="stat-value">{stats.value3}</span>
            </div>
          </div>
          <div className="stat-card stat-danger">
            <div className="stat-icon">📋</div>
            <div className="stat-info">
              <span className="stat-label">{stats.label4}</span>
              <span className="stat-value">{stats.value4}</span>
            </div>
          </div>
        </div>

        {/* Filtros */}
        <div className="inventory-filters">
          <div className="filter-group">
            <label>🔍 Buscar</label>
            <Input
              type="text"
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="SKU, nombre, código caja..."
            />
          </div>

          {activeView !== 'general' && (
            <div className="filter-group">
              <label>📍 Ubicación</label>
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="filter-select"
              >
                <option value="all">Todas</option>
                {ubicaciones.map(u => (
                  <option key={u.id_ubicacion} value={u.nombre.toLowerCase()}>
                    {u.nombre}
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeView === 'box' && (
            <div className="filter-group">
              <label>📦 Caja</label>
              <Input
                type="text"
                value={boxFilter}
                onChange={setBoxFilter}
                placeholder="Código de caja..."
              />
            </div>
          )}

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
        </div>

        {/* Lista de inventario */}
        <div className="inventory-list">
          <div className="inventory-table-header">
            <h2 className="list-title">
              {activeView === 'general' && 'Inventario General'}
              {activeView === 'location' && 'Stock por Ubicación'}
              {activeView === 'box' && 'Stock por Caja'}
              {activeView === 'loose' && 'Stock Suelto'}
            </h2>
            <span className="list-count">{filteredData.length} registros</span>
          </div>

          {loading ? (
            <div className="loading-state">
              <div className="loading-spinner"></div>
              <p>Cargando inventario...</p>
            </div>
          ) : filteredData.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📦</div>
              <h3>No se encontraron registros</h3>
              <p>Intenta ajustar los filtros de búsqueda</p>
            </div>
          ) : (
            <div className="inventory-table">
              {renderTable()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
