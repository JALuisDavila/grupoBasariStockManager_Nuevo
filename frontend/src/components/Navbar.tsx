import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Navbar.css';

interface NavbarProps {
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
}

export function Navbar({ isSidebarOpen, onToggleSidebar }: NavbarProps) {
  const navigate = useNavigate();

  const handleLogout = () => {
    console.log('Cerrar sesión');
    navigate('/login');
  };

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
        <div className="navbar-profile">
          <div className="navbar-profile-info">
            <div className="navbar-profile-avatar">
              <img 
                src="/src/assets/grupo_basari_logo.jpeg" 
                alt="Perfil de usuario" 
                className="navbar-profile-img"
              />
            </div>
            <div className="navbar-profile-details">
              <span className="navbar-profile-name">Usuario</span>
              <span className="navbar-profile-role">Administrador</span>
            </div>
          </div>
          
          <button 
            className="navbar-logout-btn"
            onClick={handleLogout}
            title="Cerrar sesión"
          >
            <svg className="navbar-logout-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M9 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V5C3 4.46957 3.21071 3.96086 3.58579 3.58579C3.96086 3.21071 4.46957 3 5 3H9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M16 17L21 12L16 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M21 12H9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>
      </div>
    </nav>
  );
}
