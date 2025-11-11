// ==========================================
// CONTROLLER: CONFIGURACIÓN DEL SISTEMA
// ==========================================

import { Request, Response } from 'express';
import {
  getConfigGlobal,
  updateConfigGlobal,
  getConfigUsuario,
  getOrCreateConfigUsuario,
  createConfigUsuario,
  updateConfigUsuario,
  deleteConfigUsuario,
  getConfigCompleta
} from '../services/config.service.js';
import type {
  UpdateConfigGlobalData,
  CreateConfigUsuarioData,
  UpdateConfigUsuarioData
} from '../types/index.js';

// ==========================================
// CONFIGURACIÓN GLOBAL
// ==========================================

/**
 * GET /api/config/global
 * Obtener configuración global del país actual
 */
export async function getConfigGlobalController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';

    const config = await getConfigGlobal(userPais);

    res.status(200).json({
      success: true,
      message: 'Configuración global obtenida exitosamente',
      data: config
    });
  } catch (error) {
    console.error('Error en getConfigGlobalController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener configuración global',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * PATCH /api/config/global
 * Actualizar configuración global (solo admins)
 */
export async function updateConfigGlobalController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const updates: UpdateConfigGlobalData = req.body;

    // Validar que haya al menos un campo para actualizar
    if (Object.keys(updates).length === 0) {
      res.status(400).json({
        success: false,
        message: 'Debe proporcionar al menos un campo para actualizar'
      });
      return;
    }

    const configActualizada = await updateConfigGlobal(userPais, updates);

    res.status(200).json({
      success: true,
      message: 'Configuración global actualizada exitosamente',
      data: configActualizada
    });
  } catch (error) {
    console.error('Error en updateConfigGlobalController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al actualizar configuración global',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// CONFIGURACIÓN DE USUARIO
// ==========================================

/**
 * GET /api/config/usuario/:idUsuario
 * Obtener configuración de un usuario específico
 * Si no existe, retorna null
 */
export async function getConfigUsuarioController(req: Request, res: Response): Promise<void> {
  try {
    const { idUsuario } = req.params;

    if (!idUsuario) {
      res.status(400).json({
        success: false,
        message: 'ID de usuario es requerido'
      });
      return;
    }

    const config = await getConfigUsuario(idUsuario);

    res.status(200).json({
      success: true,
      message: config ? 'Configuración de usuario obtenida' : 'Usuario no tiene configuración',
      data: config
    });
  } catch (error) {
    console.error('Error en getConfigUsuarioController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener configuración de usuario',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * GET /api/config/usuario/:idUsuario/or-create
 * Obtener o crear configuración de usuario
 * Si no existe, la crea con valores por defecto
 */
export async function getOrCreateConfigUsuarioController(req: Request, res: Response): Promise<void> {
  try {
    const { idUsuario } = req.params;

    if (!idUsuario) {
      res.status(400).json({
        success: false,
        message: 'ID de usuario es requerido'
      });
      return;
    }

    const config = await getOrCreateConfigUsuario(idUsuario);

    res.status(200).json({
      success: true,
      message: 'Configuración de usuario obtenida o creada',
      data: config
    });
  } catch (error) {
    console.error('Error en getOrCreateConfigUsuarioController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener o crear configuración de usuario',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * POST /api/config/usuario
 * Crear configuración para un usuario
 */
export async function createConfigUsuarioController(req: Request, res: Response): Promise<void> {
  try {
    const data: CreateConfigUsuarioData = req.body;

    if (!data.id_usuario) {
      res.status(400).json({
        success: false,
        message: 'ID de usuario es requerido'
      });
      return;
    }

    const nuevaConfig = await createConfigUsuario(data);

    res.status(201).json({
      success: true,
      message: 'Configuración de usuario creada exitosamente',
      data: nuevaConfig
    });
  } catch (error) {
    console.error('Error en createConfigUsuarioController:', error);
    
    // Si el error es que ya existe, devolver 409 Conflict
    if (error instanceof Error && error.message.includes('Ya existe')) {
      res.status(409).json({
        success: false,
        message: 'El usuario ya tiene configuración',
        error: error.message
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: 'Error al crear configuración de usuario',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * PATCH /api/config/usuario/:idUsuario
 * Actualizar configuración de usuario
 */
export async function updateConfigUsuarioController(req: Request, res: Response): Promise<void> {
  try {
    const { idUsuario } = req.params;
    const updates: UpdateConfigUsuarioData = req.body;

    if (!idUsuario) {
      res.status(400).json({
        success: false,
        message: 'ID de usuario es requerido'
      });
      return;
    }

    // Validar que haya al menos un campo para actualizar
    if (Object.keys(updates).length === 0) {
      res.status(400).json({
        success: false,
        message: 'Debe proporcionar al menos un campo para actualizar'
      });
      return;
    }

    const configActualizada = await updateConfigUsuario(idUsuario, updates);

    res.status(200).json({
      success: true,
      message: 'Configuración de usuario actualizada exitosamente',
      data: configActualizada
    });
  } catch (error) {
    console.error('Error en updateConfigUsuarioController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al actualizar configuración de usuario',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * DELETE /api/config/usuario/:idUsuario
 * Eliminar configuración de usuario
 * Normalmente no se usa, ya que CASCADE lo hace automáticamente
 */
export async function deleteConfigUsuarioController(req: Request, res: Response): Promise<void> {
  try {
    const { idUsuario } = req.params;

    if (!idUsuario) {
      res.status(400).json({
        success: false,
        message: 'ID de usuario es requerido'
      });
      return;
    }

    await deleteConfigUsuario(idUsuario);

    res.status(200).json({
      success: true,
      message: 'Configuración de usuario eliminada exitosamente'
    });
  } catch (error) {
    console.error('Error en deleteConfigUsuarioController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al eliminar configuración de usuario',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// CONFIGURACIÓN COMPLETA
// ==========================================

/**
 * GET /api/config/completa/:idUsuario
 * Obtener configuración completa (global + usuario)
 * Útil para cargar configuración al iniciar sesión
 */
export async function getConfigCompletaController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const { idUsuario } = req.params;

    if (!idUsuario) {
      res.status(400).json({
        success: false,
        message: 'ID de usuario es requerido'
      });
      return;
    }

    const config = await getConfigCompleta(userPais, idUsuario);

    res.status(200).json({
      success: true,
      message: 'Configuración completa obtenida exitosamente',
      data: config
    });
  } catch (error) {
    console.error('Error en getConfigCompletaController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener configuración completa',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

