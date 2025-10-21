import { createClerkClient } from '@clerk/backend';
import dotenv from 'dotenv';

dotenv.config();

// Leer variable de entorno
const clerkSecretKey = process.env.CLERK_SECRET_KEY;

// Validar que exista la credencial
if (!clerkSecretKey) {
  throw new Error('❌ Falta CLERK_SECRET_KEY en .env');
}

// Exportar el cliente de Clerk configurado
export const clerk = createClerkClient({
  secretKey: clerkSecretKey
});

console.log('✅ Clerk conectado correctamente');