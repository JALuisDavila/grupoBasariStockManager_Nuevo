import { createContext, useState, useEffect, ReactNode } from 'react';
import { useAuth } from '../hooks/useAuth';

// ==========================================
// CONTEXT DE PAÍS/BD SELECCIONADA
// Maneja el cambio entre BD de México y Colombia
// ==========================================

export type Pais = 'mexico' | 'colombia';

interface CountryContextType {
  paisSeleccionado: Pais;
  paisUsuario: Pais;
  cambiarPais: (pais: Pais) => void;
  puedeEscribir: boolean;
  puedeEscribirFinanzas: boolean;
}

export const CountryContext = createContext<CountryContextType | undefined>(undefined);

interface CountryProviderProps {
  children: ReactNode;
}

export function CountryProvider({ children }: CountryProviderProps) {
  const { authenticatedUser } = useAuth();
  
  // Inicializar desde localStorage o del usuario
  const [paisSeleccionado, setPaisSeleccionado] = useState<Pais>(() => {
    const saved = localStorage.getItem('pais_seleccionado');
    if (saved === 'mexico' || saved === 'colombia') {
      return saved as Pais;
    }
    return authenticatedUser?.pais?.toLowerCase() as Pais || 'mexico';
  });

  // País del usuario (su país de origen)
  const paisUsuario: Pais = authenticatedUser?.pais?.toLowerCase() as Pais || 'mexico';

  // Al iniciar, usar el país del usuario si no hay uno guardado
  useEffect(() => {
    if (authenticatedUser) {
      const saved = localStorage.getItem('pais_seleccionado');
      if (!saved) {
        const paisInicial = authenticatedUser.pais?.toLowerCase() as Pais || 'mexico';
        setPaisSeleccionado(paisInicial);
        localStorage.setItem('pais_seleccionado', paisInicial);
        console.log(`🌎 [COUNTRY-CONTEXT] País inicial establecido: ${paisInicial}`);
      }
    }
  }, [authenticatedUser]);

  // Función para cambiar de país/BD
  const cambiarPais = (pais: Pais) => {
    setPaisSeleccionado(pais);
    localStorage.setItem('pais_seleccionado', pais);
    
    if (import.meta.env.DEV) {
      console.log(`🌎 [COUNTRY-CONTEXT] País cambiado a: ${pais}`);
      
      // Mostrar notificación si está en modo solo lectura
      if (pais !== paisUsuario && authenticatedUser?.rol !== 'admin_global') {
        console.log('⚠️ [COUNTRY-CONTEXT] Modo SOLO LECTURA activado');
      }
    }
    
    // Recargar la página para que todos los componentes usen la nueva BD
    window.location.reload();
  };

  // Permisos de escritura
  const esAdminGlobal = authenticatedUser?.rol === 'admin_global';
  const puedeEscribir = esAdminGlobal || paisSeleccionado === paisUsuario;
  
  // Finanzas: puede escribir en ambas BDs si tiene acceso_finanzas
  const puedeEscribirFinanzas = authenticatedUser?.acceso_finanzas || false;

  return (
    <CountryContext.Provider 
      value={{ 
        paisSeleccionado, 
        paisUsuario,
        cambiarPais, 
        puedeEscribir,
        puedeEscribirFinanzas
      }}
    >
      {children}
    </CountryContext.Provider>
  );
}

