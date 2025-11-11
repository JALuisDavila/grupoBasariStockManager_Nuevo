import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

// ==========================================
// TIPOS DEL TEMA
// ==========================================
export type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  isDarkMode: boolean;
  toggleTheme: () => void;
  setThemeFromDB: (modoOscuro: boolean) => void;
}

// ==========================================
// CONTEXT
// ==========================================
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

// ==========================================
// PROVIDER
// ==========================================
interface ThemeProviderProps {
  children: ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  // Estado inicial: siempre empezar en modo claro
  // Se cargará el tema correcto desde la BD después del login o al cargar
  const [theme, setTheme] = useState<Theme>('light');
  const [isInitialized, setIsInitialized] = useState(false);

  // Función para aplicar el tema al documento HTML
  const applyTheme = (newTheme: Theme) => {
    // Aplicar data-theme al elemento <html>
    document.documentElement.setAttribute('data-theme', newTheme);
  };

  // Efecto: aplicar tema cuando cambia el estado
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Efecto: Cargar tema desde BD al inicializar (si hay usuario en sessionStorage)
  useEffect(() => {
    const loadThemeFromDB = async () => {
      try {
        const authUser = sessionStorage.getItem('authenticated_user');
        if (authUser) {
          const userData = JSON.parse(authUser);
          if (userData?.id) {
            // Importar dinámicamente para evitar dependencias circulares
            const { apiClient } = await import('../api/client');
            const response = await apiClient.get(`/config/usuario/${userData.id}/or-create`);
            
            if (response?.success && response?.data) {
              const modoOscuro = response.data.modo_oscuro;
              const newTheme: Theme = modoOscuro ? 'dark' : 'light';
              setTheme(newTheme);
            }
          }
        }
      } catch (error) {
        // Error silencioso al cargar tema inicial
      } finally {
        setIsInitialized(true);
      }
    };

    loadThemeFromDB();
  }, []); // Solo al montar el componente

  // Función para setear el tema desde la BD (llamada después del login)
  const setThemeFromDB = (modoOscuro: boolean) => {
    const newTheme: Theme = modoOscuro ? 'dark' : 'light';
    setTheme(newTheme);
  };

  // Función para cambiar el tema (solo cambia el estado local, NO guarda en BD)
  // La página de Configuración será la que guarde en la BD
  const toggleTheme = () => {
    const newTheme: Theme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
  };

  const isDarkMode = theme === 'dark';

  return (
    <ThemeContext.Provider value={{ theme, isDarkMode, toggleTheme, setThemeFromDB }}>
      {children}
    </ThemeContext.Provider>
  );
}

// ==========================================
// HOOK personalizado para usar el tema
// ==========================================
export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme debe ser usado dentro de ThemeProvider');
  }
  return context;
}

