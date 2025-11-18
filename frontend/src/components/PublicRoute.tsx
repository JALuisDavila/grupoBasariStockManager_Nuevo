import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

// ==========================================
// COMPONENTE: RUTA PÚBLICA
// Redirige al dashboard si el usuario ya está autenticado
// ==========================================

interface PublicRouteProps {
  children: React.ReactNode;
}

export function PublicRoute({ children }: PublicRouteProps) {
  const { authenticatedUser, isAuthenticated } = useAuth();

  // Si el usuario ya está autenticado, redirigir al dashboard
  if (isAuthenticated && authenticatedUser) {
    return <Navigate to="/dashboard" replace />;
  }

  // Si no está autenticado, mostrar la página pública
  return <>{children}</>;
}

