import { useTheme } from '../contexts/themeContext';
import { useAuth } from '../hooks/useAuth';
import { updateConfigUsuario } from '../api/config.api';
import './ThemeToggle.css';

// ==========================================
// COMPONENTE: Toggle de Tema
// Botón para cambiar entre modo claro y oscuro
// Ahora se guarda automáticamente en la BD
// ==========================================
export function ThemeToggle() {
  const { isDarkMode, toggleTheme } = useTheme();
  const { authenticatedUser } = useAuth();

  const handleToggle = async () => {
    // Cambiar tema inmediatamente en la interfaz
    toggleTheme();
    
    // Guardar en BD automáticamente
    if (authenticatedUser?.id) {
      const nuevoModoOscuro = !isDarkMode; // Invertir el modo actual
      
      try {
        await updateConfigUsuario(authenticatedUser.id, {
          modo_oscuro: nuevoModoOscuro
        });
      } catch (error) {
        // El tema ya se aplicó visualmente, pero no se guardó en BD
      }
    }
  };

  return (
    <button
      className="theme-toggle"
      onClick={handleToggle}
      aria-label={`Cambiar a modo ${isDarkMode ? 'claro' : 'oscuro'}`}
      title={`Cambiar a modo ${isDarkMode ? 'claro' : 'oscuro'}`}
    >
      {!isDarkMode ? (
        <span className="theme-icon">🌙</span>
      ) : (
        <span className="theme-icon">☀️</span>
      )}
    </button>
  );
}

