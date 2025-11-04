import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseColombiaUrl = process.env.SUPABASE_COLOMBIA_URL;
const supabaseColombiaKey = process.env.SUPABASE_COLOMBIA_SERVICE_ROLE_KEY;

if (!supabaseColombiaUrl || !supabaseColombiaKey) {
  throw new Error('❌ Faltan credenciales de Supabase Colombia en .env');
}

export const supabaseColombia = createClient(supabaseColombiaUrl, supabaseColombiaKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

console.log('✅ Supabase Colombia conectado correctamente');