import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

// ==========================================
// TIPOS DEL TEMA
// ==========================================
export type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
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
  // Estado inicial: leer de localStorage o usar 'light' por defecto
  const [theme, setTheme] = useState<Theme>(() => {
    const savedTheme = localStorage.getItem('theme') as Theme | null;
    return savedTheme || 'light';
  });

  // Función para aplicar el tema al documento HTML
  const applyTheme = (newTheme: Theme) => {
    // Aplicar data-theme al elemento <html>
    document.documentElement.setAttribute('data-theme', newTheme);
  };

  // Efecto: aplicar tema cuando cambia el estado
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Función para cambiar el tema
  const toggleTheme = () => {
    const newTheme: Theme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    // Guardar en localStorage
    localStorage.setItem('theme', newTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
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

