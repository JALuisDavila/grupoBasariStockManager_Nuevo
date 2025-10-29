import { useState, useEffect } from 'react';
import { getAllProducts } from '../api/products.api';
import { getStockGeneral } from '../api/inventory.api';
import { obtenerEstadisticasFinancieras } from '../api/finanzas.api';
import type { EstadisticasFinancieras } from '../api/finanzas.api';
import '../styles/DashboardHome.css';

interface StatCard {
  id: string;
  title: string;
  value: string;
  change: string;
  changeType: 'positive' | 'negative' | 'neutral';
  icon: string;
  color: string;
}

export function DashboardHome() {
  const [isLoading, setIsLoading] = useState(false);
  const [totalProductos, setTotalProductos] = useState(0);
  const [productosActivos, setProductosActivos] = useState(0);
  const [productosInactivos, setProductosInactivos] = useState(0);
  const [productosDescontinuados, setProductosDescontinuados] = useState(0);
  
  // Estados para niveles de stock
  const [stockVerde, setStockVerde] = useState(0);
  const [stockAmarillo, setStockAmarillo] = useState(0);
  const [stockRojo, setStockRojo] = useState(0);
  const [stockGris, setStockGris] = useState(0);

  // Estados para estadísticas financieras
  const [finanzasStats, setFinanzasStats] = useState<EstadisticasFinancieras | null>(null);

  // Cargar estadísticas de productos y stock al montar el componente
  useEffect(() => {
    loadProductosStats();
    loadStockStats();
    loadFinanzasStats();
  }, []);

  const loadProductosStats = async () => {
    try {
      setIsLoading(true);
      const result = await getAllProducts();
      
      if (result.success && result.data) {
        const productos = result.data || [];
        
        // Contar por estado
        const activos = productos.filter((p: any) => p.estatus === 'activo').length;
        const inactivos = productos.filter((p: any) => p.estatus === 'inactivo').length;
        const descontinuados = productos.filter((p: any) => p.estatus === 'descontinuado').length;
        
        setTotalProductos(productos.length);
        setProductosActivos(activos);
        setProductosInactivos(inactivos);
        setProductosDescontinuados(descontinuados);
      }
    } catch (error) {
      console.error('Error al cargar estadísticas de productos:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadStockStats = async () => {
    try {
      const result = await getStockGeneral();
      
      // El backend devuelve { success: true, data: [...] }
      const stockData = (result.success && result.data) ? result.data : [];
        
      // Clasificar productos por nivel de stock
      // Verde: > 45 piezas
      // Amarillo: 5-45 piezas
      // Rojo: 1-4 piezas
      // Gris: <= 0 piezas
        
      let verde = 0;
      let amarillo = 0;
      let rojo = 0;
      let gris = 0;
        
      stockData.forEach((item: any) => {
        const stock = item.stock_total || 0;
        
        if (stock > 45) {
          verde++;
        } else if (stock >= 5 && stock <= 45) {
          amarillo++;
        } else if (stock >= 1 && stock <= 4) {
          rojo++;
        } else {
          // stock <= 0
          gris++;
        }
      });
        
      setStockVerde(verde);
      setStockAmarillo(amarillo);
      setStockRojo(rojo);
      setStockGris(gris);
    } catch (error) {
      // Error silencioso
    }
  };

  const loadFinanzasStats = async () => {
    try {
      const result = await obtenerEstadisticasFinancieras();
      
      if (result.success && result.data) {
        setFinanzasStats(result.data);
      }
    } catch (error) {
      // Error silencioso
    }
  };

  // Actualizar el card de productos con datos reales
  const updatedStatCards = [
    // Cards de estado de productos
  {
    id: 'total-productos',
    title: 'Total Productos',
      value: totalProductos.toLocaleString(),
      change: `Activos: ${productosActivos}`,
      changeType: 'positive' as const,
    icon: '📦',
    color: 'blue'
  },
  {
      id: 'productos-activos',
      title: 'Productos Activos',
      value: productosActivos.toLocaleString(),
      change: `${totalProductos > 0 ? ((productosActivos / totalProductos) * 100).toFixed(0) : 0}%`,
      changeType: 'positive' as const,
      icon: '✅',
      color: 'green'
    },
    {
      id: 'productos-inactivos',
      title: 'Productos Inactivos',
      value: productosInactivos.toLocaleString(),
      change: productosInactivos > 0 ? 'Revisar' : 'OK',
      changeType: productosInactivos > 0 ? 'negative' as const : 'neutral' as const,
      icon: '⏸️',
      color: 'orange'
    },
    {
      id: 'productos-descontinuados',
      title: 'Descontinuados',
      value: productosDescontinuados.toLocaleString(),
      change: productosDescontinuados > 0 ? 'Archivados' : 'Ninguno',
      changeType: productosDescontinuados > 0 ? 'neutral' as const : 'positive' as const,
      icon: '🏷️',
      color: 'purple'
    },
    // Cards de niveles de stock
    {
      id: 'stock-verde',
      title: 'Stock Óptimo (>45)',
      value: stockVerde.toLocaleString(),
      change: 'Stock alto',
      changeType: 'positive' as const,
      icon: '✅',
      color: 'green'
    },
    {
      id: 'stock-amarillo',
      title: 'Stock Medio (5-45)',
      value: stockAmarillo.toLocaleString(),
      change: 'Advertencia',
      changeType: 'negative' as const,
    icon: '⚠️',
    color: 'orange'
  },
  {
      id: 'stock-rojo',
      title: 'Stock Bajo (1-4)',
      value: stockRojo.toLocaleString(),
      change: 'Muy bajo',
      changeType: 'negative' as const,
      icon: '🔴',
      color: 'red'
    },
    {
      id: 'stock-gris',
      title: 'Sin Stock (0)',
      value: stockGris.toLocaleString(),
      change: 'Agotado',
      changeType: 'neutral' as const,
      icon: '⚪',
      color: 'purple'
    },
    // Cards financieros
    {
      id: 'valor-total-inventario',
      title: 'Valor Total Inventario',
      value: finanzasStats ? `$${finanzasStats.valor_total_inventario.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}` : '$0',
      change: finanzasStats ? `${finanzasStats.total_piezas_inventario.toLocaleString()} piezas` : '0 piezas',
      changeType: 'positive' as const,
    icon: '💰',
    color: 'green'
  },
  {
      id: 'productos-con-precio',
      title: 'Productos con Precio',
      value: finanzasStats ? finanzasStats.total_productos_con_precio.toLocaleString() : '0',
      change: finanzasStats && finanzasStats.total_productos_con_precio > 0 ? `${((finanzasStats.total_productos_con_precio / (finanzasStats.total_productos_con_precio + finanzasStats.total_productos_sin_precio)) * 100).toFixed(0)}%` : '0%',
      changeType: 'positive' as const,
      icon: '✅',
      color: 'blue'
    },
    {
      id: 'productos-sin-precio',
      title: 'Sin Precio Asignado',
      value: finanzasStats ? finanzasStats.total_productos_sin_precio.toLocaleString() : '0',
      change: finanzasStats && finanzasStats.total_productos_sin_precio > 0 ? 'Requiere atención' : 'Completo',
      changeType: finanzasStats && finanzasStats.total_productos_sin_precio > 0 ? 'negative' as const : 'positive' as const,
      icon: '❌',
      color: 'orange'
    },
    {
      id: 'promedio-precio',
      title: 'Precio Promedio',
      value: finanzasStats ? `$${finanzasStats.promedio_precio_productos.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}` : '$0',
      change: finanzasStats ? `${finanzasStats.total_productos_con_precio.toLocaleString()} productos` : '0 productos',
      changeType: 'neutral' as const,
      icon: '📊',
    color: 'purple'
    },
    {
      id: 'productos-alto-valor',
      title: 'Alto Valor (>$10K)',
      value: finanzasStats ? finanzasStats.productos_alto_valor.toLocaleString() : '0',
      change: finanzasStats && finanzasStats.productos_alto_valor > 0 ? 'Productos críticos' : 'Ninguno',
      changeType: finanzasStats && finanzasStats.productos_alto_valor > 0 ? 'negative' as const : 'neutral' as const,
      icon: '💎',
      color: 'red'
    },
    {
      id: 'valor-promedio-pieza',
      title: 'Valor/Pieza',
      value: finanzasStats ? `$${finanzasStats.valor_promedio_por_pieza.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}` : '$0',
      change: finanzasStats ? 'Promedio' : '-',
      changeType: 'neutral' as const,
      icon: '📈',
      color: 'blue'
    }
  ];

  return (
    <div className="dashboard-home">
      {/* Header del dashboard */}
      <div className="dashboard-header">
        <div className="dashboard-header-content">
          <h1 className="dashboard-title">
            ¡Bienvenido de vuelta!
          </h1>
          <p className="dashboard-subtitle">
            Aquí tienes un resumen de tu sistema de inventario
          </p>
        </div>
        <div className="dashboard-header-actions">
          <button 
            className="dashboard-action-btn dashboard-refresh-btn"
            onClick={() => {
              loadProductosStats();
              loadStockStats();
              loadFinanzasStats();
            }}
            disabled={isLoading}
          >
            <svg className="dashboard-action-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M3 12C3 7.03 7.03 3 12 3C16.97 3 21 7.03 21 12C21 16.97 16.97 21 12 21C7.03 21 3 16.97 3 12Z" stroke="currentColor" strokeWidth="2"/>
              <path d="M12 3V12L16 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            {isLoading ? 'Actualizando...' : 'Actualizar'}
          </button>
        </div>
      </div>

      {/* Cards de estadísticas */}
      <div className="dashboard-stats">
        <div className="dashboard-stats-grid">
          {updatedStatCards.map((card) => (
            <div key={card.id} className={`dashboard-stat-card dashboard-stat-card-${card.color}`}>
              <div className="dashboard-stat-header">
                <div className="dashboard-stat-icon">
                  {card.icon}
                </div>
                <div className={`dashboard-stat-change dashboard-stat-change-${card.changeType}`}>
                  {card.change}
                </div>
              </div>
              <div className="dashboard-stat-content">
                <h3 className="dashboard-stat-title">{card.title}</h3>
                <p className="dashboard-stat-value">{card.value}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sección de contenido principal */}
      <div className="dashboard-content">
        <div className="dashboard-content-grid">
          {/* Gráfico de ventas */}
          <div className="dashboard-chart-card">
            <div className="dashboard-chart-header">
              <h3 className="dashboard-chart-title">Ventas de los Últimos 7 Días</h3>
              <div className="dashboard-chart-actions">
                <button className="dashboard-chart-btn">Ver Detalles</button>
              </div>
            </div>
            <div className="dashboard-chart-content">
              <div className="dashboard-chart-placeholder">
                <div className="dashboard-chart-icon">📈</div>
                <p className="dashboard-chart-text">Gráfico de ventas</p>
                <p className="dashboard-chart-subtext">Los datos se mostrarán aquí</p>
              </div>
            </div>
          </div>

          {/* Productos recientes */}
          <div className="dashboard-recent-card">
            <div className="dashboard-recent-header">
              <h3 className="dashboard-recent-title">Productos Recientes</h3>
              <button className="dashboard-recent-btn">Ver Todos</button>
            </div>
            <div className="dashboard-recent-content">
              <div className="dashboard-recent-list">
                {[
                  { name: 'Laptop Dell XPS 13', category: 'Electrónicos', stock: 15 },
                  { name: 'Mouse Inalámbrico', category: 'Accesorios', stock: 42 },
                  { name: 'Teclado Mecánico', category: 'Accesorios', stock: 8 },
                  { name: 'Monitor 24"', category: 'Electrónicos', stock: 23 },
                  { name: 'Cable USB-C', category: 'Cables', stock: 67 }
                ].map((product, index) => (
                  <div key={index} className="dashboard-recent-item">
                    <div className="dashboard-recent-item-info">
                      <h4 className="dashboard-recent-item-name">{product.name}</h4>
                      <p className="dashboard-recent-item-category">{product.category}</p>
                    </div>
                    <div className="dashboard-recent-item-stock">
                      <span className={`dashboard-recent-item-stock-badge ${
                        product.stock < 20 ? 'dashboard-recent-item-stock-low' : 'dashboard-recent-item-stock-good'
                      }`}>
                        {product.stock} unidades
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Acciones rápidas */}
      <div className="dashboard-quick-actions">
        <h3 className="dashboard-quick-title">Acciones Rápidas</h3>
        <div className="dashboard-quick-grid">
          <button className="dashboard-quick-btn dashboard-quick-btn-primary">
            <span className="dashboard-quick-icon">➕</span>
            <span className="dashboard-quick-label">Agregar Producto</span>
          </button>
          <button className="dashboard-quick-btn dashboard-quick-btn-secondary">
            <span className="dashboard-quick-icon">📊</span>
            <span className="dashboard-quick-label">Ver Reportes</span>
          </button>
          <button className="dashboard-quick-btn dashboard-quick-btn-secondary">
            <span className="dashboard-quick-icon">🏷️</span>
            <span className="dashboard-quick-label">Gestionar Categorías</span>
          </button>
          <button className="dashboard-quick-btn dashboard-quick-btn-secondary">
            <span className="dashboard-quick-icon">👥</span>
            <span className="dashboard-quick-label">Usuarios</span>
          </button>
        </div>
      </div>
    </div>
  );
}
