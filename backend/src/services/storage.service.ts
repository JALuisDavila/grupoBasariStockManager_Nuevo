import { supabase } from '../config/supabase.js';

// ==========================================
// SERVICIO DE ALMACENAMIENTO
// Maneja la subida y gestión de archivos en Supabase Storage
// ==========================================

/**
 * Subir imagen de perfil del usuario
 * @param fileBuffer - Buffer de la imagen
 * @param fileName - Nombre del archivo
 * @param userId - ID del usuario
 * @returns URL pública de la imagen subida
 */
export async function uploadAvatar(
  fileBuffer: Buffer,
  fileName: string,
  userId: string
): Promise<{ success: boolean; url?: string; error?: string }> {
  try {
    console.log('🔍 [DEBUG uploadAvatar] Iniciando subida...');
    console.log('🔍 [DEBUG uploadAvatar] fileName:', fileName);
    console.log('🔍 [DEBUG uploadAvatar] userId:', userId);

    // Generar nombre único para el archivo
    const fileExtension = fileName.split('.').pop();
    const uniqueFileName = `avatar_${userId}_${Date.now()}.${fileExtension}`;
    const filePath = `avatars/${uniqueFileName}`;

    console.log('🔍 [DEBUG uploadAvatar] filePath:', filePath);

    // Subir archivo a Supabase Storage (bucket: user-avatars)
    const { data, error } = await supabase.storage
      .from('user-avatars')
      .upload(filePath, fileBuffer, {
        contentType: 'image/jpeg',
        upsert: false // No sobrescribir si existe
      });

    if (error) {
      console.error('❌ [DEBUG uploadAvatar] Error:', error);
      return {
        success: false,
        error: error.message
      };
    }

    console.log('✅ [DEBUG uploadAvatar] Archivo subido:', data);

    // Obtener URL pública del archivo
    const { data: urlData } = supabase.storage
      .from('user-avatars')
      .getPublicUrl(filePath);

    const publicUrl = urlData.publicUrl;

    console.log('✅ [DEBUG uploadAvatar] URL pública:', publicUrl);

    return {
      success: true,
      url: publicUrl
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    console.error('❌ [DEBUG uploadAvatar] Error catch:', error);
    return {
      success: false,
      error: errorMessage
    };
  }
}

/**
 * Eliminar avatar anterior del usuario
 * @param currentAvatarUrl - URL actual del avatar
 * @returns true si se eliminó correctamente
 */
export async function deleteAvatar(currentAvatarUrl: string): Promise<boolean> {
  try {
    if (!currentAvatarUrl || !currentAvatarUrl.includes('user-avatars')) {
      return true; // No hay avatar para eliminar o no está en el bucket correcto
    }

    // Extraer el path del archivo de la URL
    const urlParts = currentAvatarUrl.split('/');
    const filePath = urlParts.slice(urlParts.indexOf('user-avatars') + 1).join('/');

    console.log('🔍 [DEBUG deleteAvatar] filePath:', filePath);

    const { error } = await supabase.storage
      .from('user-avatars')
      .remove([filePath]);

    if (error) {
      console.error('❌ [DEBUG deleteAvatar] Error:', error);
      return false;
    }

    console.log('✅ [DEBUG deleteAvatar] Archivo eliminado');
    return true;

  } catch (error) {
    console.error('❌ [DEBUG deleteAvatar] Error catch:', error);
    return false;
  }
}

