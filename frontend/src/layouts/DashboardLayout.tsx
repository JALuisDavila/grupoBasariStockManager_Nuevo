import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { Sidebar } from '../components/Sidebar';
import { UserCursors } from '../components/UserCursors';
import { RealtimeStatus } from '../components/RealtimeStatus';
import { useSessionTracker } from '../hooks/useSessionTracker';
import { useUserPresence } from '../hooks/useUserPresence';
import './DashboardLayout.css';

export function DashboardLayout() {
  // Activar tracking automático de sesión
  useSessionTracker();
  
  // Activar sistema de presencia (rastrea cursor y página actual)
  useUserPresence();
  
  // En desktop empieza abierto, en móvil cerrado
  const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth >= 1024);

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const closeSidebar = () => {
    // Cierra el sidebar (funciona en móvil y desktop)
    setIsSidebarOpen(false);
  };

  return (
    <div className="dashboard-layout">
      {/* Navbar */}
      <Navbar 
        isSidebarOpen={isSidebarOpen}
        onToggleSidebar={toggleSidebar}
      />
      
      {/* Sidebar */}
      <Sidebar 
        isOpen={isSidebarOpen} 
        onClose={closeSidebar}
      />
      
      {/* Contenido principal */}
      <main className={`dashboard-main ${isSidebarOpen ? 'dashboard-main-sidebar-open' : ''}`}>
        <div className="dashboard-main-content">
          <Outlet />
        </div>
      </main>
      
      {/* Cursores de otros usuarios en tiempo real */}
      <UserCursors />
      
      {/* Indicador de estado de Realtime */}
      <RealtimeStatus />
    </div>
  );
}
