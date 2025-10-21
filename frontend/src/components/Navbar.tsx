import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import './Navbar.css';

interface NavbarProps {
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
}

export function Navbar({ isSidebarOpen, onToggleSidebar }: NavbarProps) {
  const navigate = useNavigate();
  const { authenticatedUser, logout } = useAuth();
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const handleLogout = () => {
    setShowProfileDropdown(false);
    logout();
    navigate('/login');
  };

  const handleProfileClick = () => {
    setShowProfileDropdown(false);
    navigate('/dashboard/profile');
  };

  const handleDropdownToggle = () => {
    setShowProfileDropdown(!showProfileDropdown);
  };

  // Cerrar dropdown al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowProfileDropdown(false);
      }
    };

    if (showProfileDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showProfileDropdown]);

  return (
    <nav className="navbar">
      <div className="navbar-container">
        {/* Logo */}
        <div className="navbar-logo">
          <img 
            src="/src/assets/Basari-Logo-Oscuro.jpg" 
            alt="Grupo Basari Logo" 
            className="navbar-logo-img"
          />
        </div>

        {/* Menú hamburguesa */}
        <button 
          className="navbar-menu-btn"
          onClick={onToggleSidebar}
          aria-label="Abrir menú de navegación"
        >
          <span className="navbar-menu-icon">
            <span className="navbar-menu-line"></span>
            <span className="navbar-menu-line"></span>
            <span className="navbar-menu-line"></span>
          </span>
          <span className="navbar-menu-text">Navegación</span>
        </button>

        {/* Perfil de usuario */}
        <div className="navbar-profile" ref={dropdownRef}>
          <div 
            className="navbar-profile-info"
            onClick={handleDropdownToggle}
            style={{ cursor: 'pointer' }}
          >
            <div className="navbar-profile-avatar">
              <img 
                src={authenticatedUser?.profile_image_url || "/src/assets/grupo_basari_logo.jpeg"} 
                alt="Perfil de usuario" 
                className="navbar-profile-img"
              />
            </div>
            <div className="navbar-profile-details">
              <span className="navbar-profile-name">
                {authenticatedUser?.nombre_completo || 'Usuario'}
              </span>
              <span className="navbar-profile-role">
                {authenticatedUser?.rol ? 
                  authenticatedUser.rol.charAt(0).toUpperCase() + authenticatedUser.rol.slice(1) 
                  : 'Usuario'
                }
              </span>
            </div>
            <svg 
              className={`navbar-dropdown-arrow ${showProfileDropdown ? 'open' : ''}`}
              width="12" 
              height="8" 
              viewBox="0 0 12 8" 
              fill="none"
            >
              <path d="M1 1.5L6 6.5L11 1.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          
          {/* Dropdown del perfil */}
          {showProfileDropdown && (
            <div className="navbar-profile-dropdown">
              <button 
                className="navbar-dropdown-item"
                onClick={handleProfileClick}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M20 21V19C20 17.9391 19.5786 16.9217 18.8284 16.1716C18.0783 15.4214 17.0609 15 16 15H8C6.93913 15 5.92172 15.4214 5.17157 16.1716C4.42143 16.9217 4 17.9391 4 19V21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <circle cx="12" cy="7" r="4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                Ver Perfil
              </button>
              
              <button 
                className="navbar-dropdown-item"
                onClick={handleLogout}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M9 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V5C3 4.46957 3.21071 3.96086 3.58579 3.58579C3.96086 3.21071 4.46957 3 5 3H9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M16 17L21 12L16 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M21 12H9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                Cerrar Sesión
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
