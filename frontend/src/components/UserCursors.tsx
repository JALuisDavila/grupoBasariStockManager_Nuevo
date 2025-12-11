import { useEffect, useState } from 'react';
import { useOtherUsersPresence } from '../hooks/useOtherUsersPresence';
import { useAuth } from '../hooks/useAuth';
import './UserCursors.css';

// ==========================================
// COMPONENTE: CURSORES DE OTROS USUARIOS
// Muestra los cursores y ubicaciones de otros usuarios en tiempo real
// Incluye cursores del mismo usuario en otras pestañas
// ==========================================

export function UserCursors() {
  // Siempre llamar hooks en el mismo orden
  const { authenticatedUser } = useAuth();
  const { usersOnCurrentPage } = useOtherUsersPresence();
  const [cursors, setCursors] = useState<Array<{
    id: string;
    sessionId: string;
    x: number;
    y: number;
    nombre: string;
    avatar: string | null;
    page: string;
    isCurrentUser: boolean;
  }>>([]);

  useEffect(() => {
    // Filtrar solo usuarios en la página actual con cursor visible
    const activeCursors = usersOnCurrentPage
      .filter((user) => user.cursor !== null)
      .map((user) => ({
        id: user.userId,
        sessionId: user.sessionId,
        x: user.cursor!.x,
        y: user.cursor!.y,
        nombre: user.nombre_completo,
        avatar: user.avatar_url,
        page: user.page,
        isCurrentUser: user.isCurrentUser || false,
      }));

    setCursors(activeCursors);
  }, [usersOnCurrentPage]);

  // Renderizar siempre, pero sin contenido si no hay cursores
  if (!authenticatedUser || cursors.length === 0) {
    return null;
  }

  return (
    <div className="user-cursors-container">
      {cursors.map((cursor) => (
        <div
          key={cursor.sessionId}
          className={`user-cursor ${cursor.isCurrentUser ? 'user-cursor-own' : ''}`}
          style={{
            left: `${cursor.x}px`,
            top: `${cursor.y}px`,
          }}
        >
          <div className="cursor-pointer">
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M3 3L3 17L13 10L8 8.5L13 5L3 3Z"
                fill="currentColor"
                stroke="white"
                strokeWidth="1"
              />
            </svg>
          </div>
          <div className="cursor-label">
            {cursor.avatar ? (
              <img
                src={cursor.avatar}
                alt={cursor.nombre}
                className="cursor-avatar"
              />
            ) : (
              <div className="cursor-avatar-placeholder">
                {cursor.nombre.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="cursor-name">
              {cursor.nombre}
              {cursor.isCurrentUser && ' (otra pestaña)'}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

