// ==========================================
// CONFIGURACIÓN DE SUPABASE AUTH
// Cliente para autenticación de usuarios
// ==========================================

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

// Leer variables de entorno para Supabase Auth
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY; // Service role para operaciones admin

// Validar que existan las credenciales
if (!supabaseUrl || !supabaseServiceRoleKey) {
  throw new Error('❌ Faltan credenciales de Supabase Auth en .env (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)');
}

// Crear y exportar el cliente de Supabase Auth con service role
// Este cliente se usa para operaciones de autenticación admin (signUp, deleteUser, etc.)
export const supabaseAuth = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false, // No persistir sesión en el backend
    detectSessionInUrl: false
  }
});

console.log('✅ Supabase Auth conectado correctamente');

