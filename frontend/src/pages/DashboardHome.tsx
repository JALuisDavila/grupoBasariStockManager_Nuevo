import { useState } from 'react';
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

const statCards: StatCard[] = [
  {
    id: 'total-productos',
    title: 'Total Productos',
    value: '1,247',
    change: '+12%',
    changeType: 'positive',
    icon: '📦',
    color: 'blue'
  },
  {
    id: 'inventario-bajo',
    title: 'Inventario Bajo',
    value: '23',
    change: '-5%',
    changeType: 'negative',
    icon: '⚠️',
    color: 'orange'
  },
  {
    id: 'ventas-mes',
    title: 'Ventas del Mes',
    value: '$45,230',
    change: '+8%',
    changeType: 'positive',
    icon: '💰',
    color: 'green'
  },
  {
    id: 'categorias',
    title: 'Categorías',
    value: '18',
    change: '+2',
    changeType: 'neutral',
    icon: '🏷️',
    color: 'purple'
  }
];

export function DashboardHome() {
  const [isLoading] = useState(false);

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
          <button className="dashboard-action-btn dashboard-refresh-btn">
            <svg className="dashboard-action-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M3 12C3 7.03 7.03 3 12 3C16.97 3 21 7.03 21 12C21 16.97 16.97 21 12 21C7.03 21 3 16.97 3 12Z" stroke="currentColor" strokeWidth="2"/>
              <path d="M12 3V12L16 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Actualizar
          </button>
        </div>
      </div>

      {/* Cards de estadísticas */}
      <div className="dashboard-stats">
        <div className="dashboard-stats-grid">
          {statCards.map((card) => (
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
