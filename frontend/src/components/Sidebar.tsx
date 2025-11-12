import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import {
  canAccessAdminPanel,
  canAccessFinanzasMenu,
  canAccessReportesMenu,
  canAccessCatalogMenus,
  canManageBoxes
} from '../utils/permissions';
import './Sidebar.css';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: string;
  path: string;
  badge?: number;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊', path: '/dashboard' },
  { id: 'productos', label: 'Productos', icon: '📦', path: '/dashboard/products' },
  { id: 'categorias', label: 'Categorías', icon: '🏷️', path: '/dashboard/categories' },
  { id: 'proveedores', label: 'Proveedores', icon: '🏢', path: '/dashboard/suppliers' },
  { id: 'movimientos', label: 'Movimientos', icon: '🔄', path: '/dashboard/movements' },
  { id: 'inventory', label: 'Inventario', icon: '📦', path: '/dashboard/inventory'},
  { id: 'cajas', label: 'Cajas', icon: '📦', path: '/dashboard/boxes'},
  { id: 'finanzas', label: 'Finanzas', icon: '💰', path: '/dashboard/finanzas' },
  { id: 'reportes', label: 'Reportes', icon: '📈', path: '/dashboard/reports' },
  { id: 'usuarios', label: 'Usuarios', icon: '👥', path: '/admin', adminOnly: true },
  { id: 'configuracion', label: 'Configuración', icon: '⚙️', path: '/dashboard/configurations' }
];

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { authenticatedUser } = useAuth();

  const handleNavClick = (path: string) => {
    navigate(path);
    // Solo cierra el sidebar en móvil al navegar
    if (window.innerWidth < 1024) {
      onClose();
    }
  };

  // Filtrar elementos de navegación según el rol del usuario
  const filteredNavItems = navItems.filter(item => {
    if (!authenticatedUser) return false;
    
    const userRole = authenticatedUser.rol;
    
    if (item.id === 'usuarios') {
      // Solo admins pueden ver el panel de usuarios
      return canAccessAdminPanel(userRole);
    }
    
    if (item.id === 'finanzas') {
      // Verificar el campo acceso_finanzas del usuario (independiente del rol)
      return canAccessFinanzasMenu(authenticatedUser);
    }
    
    if (item.id === 'reportes') {
      // Solo admins y analista_reporte
      return canAccessReportesMenu(userRole);
    }
    
    if (item.id === 'cajas') {
      // Solo admins (global/regional) y gestor_inventario
      return canManageBoxes(userRole);
    }
    
    // Productos, Categorías y Proveedores - EXCLUYE aprobador_movimientos
    if (item.id === 'productos' || item.id === 'categorias' || item.id === 'proveedores') {
      return canAccessCatalogMenus(userRole);
    }
    
    // Todos los demás menús son visibles por todos (excepto visualizador_externo se filtrará en cada página)
    return true;
  });

  return (
    <>
      {/* Overlay para móvil */}
      {isOpen && (
        <div 
          className="sidebar-overlay"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside className={`sidebar ${isOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-content">
          {/* Header del sidebar */}
          <div className="sidebar-header">
            <h2 className="sidebar-title">Navegación</h2>
            <button 
              className="sidebar-close-btn"
              onClick={onClose}
              aria-label="Cerrar menú"
            >
              <svg className="sidebar-close-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>

          {/* Lista de navegación */}
          <nav className="sidebar-nav">
            <ul className="sidebar-nav-list">
              {filteredNavItems.map((item) => (
                <li key={item.id} className="sidebar-nav-item">
                  <button
                    className={`sidebar-nav-link ${
                      location.pathname === item.path ? 'sidebar-nav-link-active' : ''
                    }`}
                    onClick={() => handleNavClick(item.path)}
                  >
                    <span className="sidebar-nav-icon">{item.icon}</span>
                    <span className="sidebar-nav-label">{item.label}</span>
                    {item.badge && (
                      <span className="sidebar-nav-badge">{item.badge}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {/* Footer del sidebar */}
          <div className="sidebar-footer">
            <div className="sidebar-footer-info">
              <div className="sidebar-footer-icon">ℹ️</div>
              <div className="sidebar-footer-text">
                <p className="sidebar-footer-title">Sistema de Inventario</p>
                <p className="sidebar-footer-subtitle">Grupo Basari v7.0</p>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
