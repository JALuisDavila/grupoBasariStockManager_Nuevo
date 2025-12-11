import { supabase } from '../config/supabase.js';
import { supabaseColombia } from '../config/supabase-colombia.js';
import type { SupabaseClient } from '@supabase/supabase-js';

// ==========================================
// SELECTOR DE BASE DE DATOS
// Retorna el cliente de Supabase según el país
// ==========================================

export type Pais = 'MEXICO' | 'COLOMBIA';

/**
 * Obtener cliente de Supabase según el país
 * @param pais - País de la BD a consultar
 * @returns Cliente de Supabase correspondiente
 */
export function getSupabaseClient(pais: Pais): SupabaseClient {
  // Log solo en desarrollo
  if (process.env.NODE_ENV === 'development') {
    console.log(`🌎 [DB-SELECTOR] Usando BD de: ${pais}`);
  }
  
  if (pais === 'COLOMBIA') {
    return supabaseColombia;
  }
  
  // Por defecto: México (siempre usa schema 'public')
  return supabase;
}

/**
 * Obtener cliente para usuarios (siempre México - centralizado)
 */
export function getSupabaseUsuarios(): SupabaseClient {
  return supabase; // SIEMPRE México
}

/**
 * Normalizar el país del usuario al formato esperado
 * @param pais - País del usuario (Mexico, MX, colombia, CO, MEXICO, COLOMBIA, etc.)
 * @returns Pais normalizado ('MEXICO' o 'COLOMBIA')
 */ 
export function normalizarPais(pais: string): Pais {
  const paisUpper = pais.toUpperCase().trim();

  if (paisUpper === 'MEXICO' || paisUpper === 'MX') {
    return 'MEXICO';
  } else if (paisUpper === 'COLOMBIA' || paisUpper === 'CO') {
    return 'COLOMBIA';
  } else {
    return 'MEXICO';
  }
}