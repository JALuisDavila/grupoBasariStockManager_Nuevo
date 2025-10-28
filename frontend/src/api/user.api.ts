import { apiClient } from './client';

// ==========================================
// API DE USUARIOS
// ==========================================

export interface UpdateProfileData {
  nombre_completo?: string;
  avatar_url?: string;
}

export interface UploadAvatarResponse {
  success: boolean;
  message: string;
  data?: {
    url: string;
  };
  error?: string;
}

export interface UpdateProfileResponse {
  success: boolean;
  message: string;
  data?: any;
  error?: string;
}

/**
 * Actualizar perfil del usuario
 */
export async function updateProfile(data: UpdateProfileData, userId: string): Promise<UpdateProfileResponse> {
  try {
    const response = await apiClient.put('/user/profile', data, {
      headers: {
        'x-user-id': userId
      }
    });
    return response;
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || 'Error al actualizar perfil',
      error: error?.error
    };
  }
}

/**
 * Subir imagen de perfil
 */
export async function uploadAvatar(file: File, userId: string): Promise<UploadAvatarResponse> {
  try {
    const formData = new FormData();
    formData.append('avatar', file);

    const response = await fetch(`${import.meta.env.VITE_API_URL}/user/upload-avatar`, {
      method: 'POST',
      headers: {
        'x-user-id': userId
      },
      body: formData
    });

    const data = await response.json();
    return data;
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || 'Error al subir imagen',
      error: error?.error
    };
  }
}

