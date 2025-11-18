import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

// ==========================================
// COMPONENTE: RUTA PROTEGIDA
// Verifica que el usuario tenga sesión activa antes de permitir acceso
// ==========================================

export function ProtectedRoute() {
  const { authenticatedUser, isAuthenticated } = useAuth();

  // Si no hay usuario autenticado, redirigir a login
  if (!isAuthenticated || !authenticatedUser) {
    return <Navigate to="/login" replace />;
  }

  // Si el usuario está autenticado, permitir acceso
  return <Outlet />;
}

