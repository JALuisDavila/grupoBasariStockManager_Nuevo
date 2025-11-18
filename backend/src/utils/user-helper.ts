// ==========================================
// HELPERS PARA OBTENER DATOS DE USUARIOS
// Como email y provider están en auth.users, necesitamos funciones helper
// ==========================================

import { supabaseAuth } from '../config/supabase-auth.js';
import { supabase } from '../config/supabase.js';
import type { AuthProvider } from '../types/index.js';

/**
 * Obtener email de un usuario desde auth.users
 */
export async function getUserEmailFromAuth(userId: string): Promise<string | null> {
  try {
    const { data, error } = await supabaseAuth.auth.admin.getUserById(userId);
    if (error || !data.user) {
      return null;
    }
    return data.user.email || null;
  } catch (error) {
    console.error('Error al obtener email desde auth.users:', error);
    return null;
  }
}

/**
 * Obtener provider de un usuario desde auth.users o solicitudes_acceso
 */
export async function getUserProvider(userId: string, email?: string): Promise<AuthProvider> {
  try {
    // Intentar desde auth.users metadata
    const { data: authData } = await supabaseAuth.auth.admin.getUserById(userId);
    if (authData?.user?.user_metadata?.provider) {
      return authData.user.user_metadata.provider as AuthProvider;
    }

    // Si no está en metadata, intentar desde solicitudes_acceso
    if (email) {
      const { data: solicitud } = await supabase
        .from('solicitudes_acceso')
        .select('provider')
        .eq('email', email)
        .single();
      
      if (solicitud?.provider) {
        return solicitud.provider as AuthProvider;
      }
    }

    // Default
    return 'google';
  } catch (error) {
    console.error('Error al obtener provider:', error);
    return 'google';
  }
}

/**
 * Obtener email y nombre_completo de múltiples usuarios
 * Retorna un Map con userId -> { email, nombre_completo }
 */
export async function getUsersDataMap(userIds: string[]): Promise<Map<string, { email: string; nombre_completo: string | null }>> {
  const usersMap = new Map<string, { email: string; nombre_completo: string | null }>();

  if (userIds.length === 0) {
    return usersMap;
  }

  try {
    // 1. Obtener perfiles (tienen nombre_completo)
    const { data: perfiles } = await supabase
      .from('perfiles')
      .select('id, nombre_completo')
      .in('id', userIds);

    // 2. Obtener emails desde auth.users (en paralelo)
    const emailPromises = userIds.map(async (userId) => {
      const email = await getUserEmailFromAuth(userId);
      return { userId, email };
    });

    const emails = await Promise.all(emailPromises);

    // 3. Combinar datos
    const perfilesMap = new Map((perfiles || []).map((p: any) => [p.id, p]));

    emails.forEach(({ userId, email }) => {
      const perfil = perfilesMap.get(userId);
      usersMap.set(userId, {
        email: email || 'email@desconocido.com',
        nombre_completo: perfil?.nombre_completo || null
      });
    });

    return usersMap;
  } catch (error) {
    console.error('Error al obtener datos de usuarios:', error);
    return usersMap;
  }
}

