import { useState, useEffect, useRef } from 'react';

/**
 * Hook personalizado para aplicar debounce a un valor
 * OPTIMIZADO: Evita actualizaciones innecesarias del estado
 * @param value Valor a hacer debounce
 * @param delay Tiempo de espera en milisegundos (default: 500ms)
 * @returns Valor con debounce aplicado
 */
export function useDebounce<T>(value: T, delay: number = 500): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const previousValueRef = useRef<T>(value);

  useEffect(() => {
    // Solo actualizar si el valor realmente cambió
    if (previousValueRef.current === value) {
      return;
    }
    
    previousValueRef.current = value;
    
    // Limpiar timeout anterior si existe
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    
    // Configurar el nuevo timeout
    timeoutRef.current = setTimeout(() => {
      setDebouncedValue(value);
      timeoutRef.current = null;
    }, delay);

    // Limpiar el timeout si el valor cambia antes de que expire el delay
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [value, delay]);

  return debouncedValue;
}

