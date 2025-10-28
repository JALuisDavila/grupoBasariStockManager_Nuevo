import { Request, Response } from 'express';
import { authenticateUser, createAcceptedUser, updateSessionStatus, getActiveUsers, updateUserProfile } from '../services/user.service.js';
import { uploadAvatar, deleteAvatar } from '../services/storage.service.js';
import type { LoginRequestBody, CreateUsuarioAceptadoData, UpdateSessionData } from '../types/index.js';

// ==========================================
// CONTROLADOR DE USUARIOS
// Maneja login, sesiones y operaciones de admin
// ==========================================

/**
 * POST /api/user/login
 * Autenticar usuario
 */
export async function login(req: Request, res: Response): Promise<void> {
  try {
    console.log('🚀 [DEBUG CONTROLLER] Login request recibida');
    console.log('📧 [DEBUG CONTROLLER] Body:', req.body);
    
    const { email, password }: LoginRequestBody = req.body;

    // Validar campos requeridos
    if (!email || !password) {
      console.log('❌ [DEBUG CONTROLLER] Campos faltantes');
      res.status(400).json({
        success: false,
        message: 'Email y contraseña son requeridos'
      });
      return;
    }

    // Validar formato de email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      console.log('❌ [DEBUG CONTROLLER] Email inválido:', email);
      res.status(400).json({
        success: false,
        message: 'Formato de email inválido'
      });
      return;
    }

    console.log('✅ [DEBUG CONTROLLER] Validaciones pasadas, llamando servicio...');

    // Autenticar usuario
    const result = await authenticateUser({ email, password });

    console.log('📋 [DEBUG CONTROLLER] Resultado del servicio:', result);

    if (result.success) {
      console.log('✅ [DEBUG CONTROLLER] Login exitoso');
      res.status(200).json(result);
    } else {
      console.log('❌ [DEBUG CONTROLLER] Login fallido:', result.message);
      res.status(401).json(result);
    }

  } catch (error) {
    console.log('💥 [DEBUG CONTROLLER] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * POST /api/admin/approve-user
 * Aprobar solicitud y crear usuario (solo admins)
 */
export async function approveUser(req: Request, res: Response): Promise<void> {
  try {
    const adminId = (req as any).userId; // Viene del middleware de auth
    const userData: CreateUsuarioAceptadoData = req.body;

    // Validar campos requeridos
    if (!userData.solicitud_id || !userData.nombre_completo || !userData.rol || !userData.pais || !userData.password) {
      res.status(400).json({
        success: false,
        message: 'Todos los campos son requeridos: solicitud_id, nombre_completo, rol, pais, password'
      });
      return;
    }

    // Validar rol
    const validRoles = ['admin', 'manager', 'empleado'];
    if (!validRoles.includes(userData.rol)) {
      res.status(400).json({
        success: false,
        message: 'Rol inválido. Debe ser: admin, manager, empleado'
      });
      return;
    }

    // Validar país
    const validCountries = ['mexico', 'colombia'];
    if (!validCountries.includes(userData.pais)) {
      res.status(400).json({
        success: false,
        message: 'País inválido. Debe ser: mexico, colombia'
      });
      return;
    }

    // Validar contraseña
    if (userData.password.length < 8) {
      res.status(400).json({
        success: false,
        message: 'La contraseña debe tener al menos 8 caracteres'
      });
      return;
    }

    // Crear usuario aceptado
    const result = await createAcceptedUser(adminId, userData);

    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * PUT /api/user/update-session
 * Actualizar estado de sesión
 */
export async function updateSession(req: Request, res: Response): Promise<void> {
  try {
    console.log('🔍 [DEBUG updateSession] Request recibida');
    console.log('🔍 [DEBUG updateSession] Headers:', req.headers);
    console.log('🔍 [DEBUG updateSession] Body:', req.body);
    
    const userId = req.headers['x-user-id'] || req.body?.userId || (req as any).userId;
    const sessionData: UpdateSessionData = req.body;

    console.log('🔍 [DEBUG updateSession] userId extraído:', userId);

    if (!userId) {
      console.log('❌ [DEBUG updateSession] No userId');
      res.status(401).json({
        success: false,
        message: 'Usuario no autenticado'
      });
      return;
    }

    const result = await updateSessionStatus(userId as string, sessionData);
    res.status(200).json(result);

  } catch (error) {
    console.error('❌ [DEBUG updateSession] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * GET /api/admin/active-users
 * Obtener usuarios activos (solo admins)
 */
export async function getActiveUsersList(req: Request, res: Response): Promise<void> {
  try {
    const result = await getActiveUsers();
    res.status(200).json(result);

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * PUT /api/user/profile
 * Actualizar perfil del usuario (nombre, avatar_url)
 */
export async function updateProfile(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.headers['x-user-id'] || req.body?.userId || (req as any).userId;
    const { nombre_completo, avatar_url } = req.body;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: 'Usuario no autenticado'
      });
      return;
    }

    const result = await updateUserProfile(userId as string, {
      nombre_completo,
      avatar_url
    });

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }

  } catch (error) {
    console.error('❌ [DEBUG updateProfile] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * POST /api/user/upload-avatar
 * Subir imagen de perfil
 */
export async function uploadAvatarEndpoint(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.headers['x-user-id'] || (req as any).userId;
    const file = (req as any).file; // Viene de multer

    if (!userId) {
      res.status(401).json({
        success: false,
        message: 'Usuario no autenticado'
      });
      return;
    }

    if (!file) {
      res.status(400).json({
        success: false,
        message: 'No se subió ningún archivo'
      });
      return;
    }

    // Subir imagen a Supabase Storage
    const uploadResult = await uploadAvatar(file.buffer, file.originalname, userId);

    if (!uploadResult.success) {
      res.status(400).json({
        success: false,
        message: 'Error al subir imagen',
        error: uploadResult.error
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Imagen subida exitosamente',
      data: {
        url: uploadResult.url
      }
    });

  } catch (error) {
    console.error('❌ [DEBUG uploadAvatarEndpoint] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}
