// ==========================================
// CONFIGURACIÓN DE SUPABASE AUTH (CLIENTE)
// Cliente público para autenticación en el frontend
// ==========================================

import { createClient } from '@supabase/supabase-js';

// Leer variables de entorno
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Validar que existan las credenciales
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('❌ Faltan credenciales de Supabase en .env (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY)');
}

// Crear y exportar el cliente de Supabase para el frontend
// Este cliente usa la anon key (segura para frontend) y maneja la autenticación
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true
  },
  realtime: {
    params: {
      eventsPerSecond: 10
    },
    // Configuración adicional para mejorar la conexión
    heartbeatIntervalMs: 30000,
    reconnectAfterMs: (tries: number) => Math.min(tries * 1000, 30000),
  }
});

console.log('✅ Supabase Auth cliente configurado correctamente');

