import { apiClient } from './client';
import { getBaseApiUrl } from '../utils/apiConfig';
import type { AuthenticatedUser } from '../types/auth';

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
  data?: AuthenticatedUser;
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
    return response as unknown as UpdateProfileResponse;
  } catch (error) {
    const err = error as Error & { error?: string };
    return {
      success: false,
      message: err?.message || 'Error al actualizar perfil',
      error: err?.error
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

    const baseUrl = getBaseApiUrl();
    const response = await fetch(`${baseUrl}/api/user/upload-avatar`, {
      method: 'POST',
      headers: {
        'x-user-id': userId
      },
      body: formData
    });

    const data = await response.json();
    return data;
  } catch (error) {
    const err = error as Error & { error?: string };
    return {
      success: false,
      message: err?.message || 'Error al subir imagen',
      error: err?.error
    };
  }
}

