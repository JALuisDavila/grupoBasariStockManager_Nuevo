import { useContext } from 'react';
import { CountryContext } from '../contexts/countryContext';

export function useCountry() {
  const context = useContext(CountryContext);
  
  if (!context) {
    throw new Error('useCountry debe usarse dentro de CountryProvider');
  }
  
  return context;
}

