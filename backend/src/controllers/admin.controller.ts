import { Request, Response } from 'express';
import { getPendingRequests, approveSolicitud, rejectSolicitud } from '../services/auth.service.js';
import { createAcceptedUser, getActiveUsers } from '../services/user.service.js';
import type { CreateUsuarioAceptadoData, UserRole, UserCountry } from '../types/index.js';

// ==========================================
// CONTROLADORES DE ADMIN
// Maneja requests HTTP para acciones administrativas
// ==========================================

/**
 * GET /api/admin/pending-requests
 * Obtener todas las solicitudes pendientes de aprobación
 */
export async function getPendingRequests_Controller(req: Request, res: Response): Promise<void> {
  try {
    const result = await getPendingRequests();
    
    if (result.success) {
      res.status(200).json(result);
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
 * POST /api/admin/approve-user
 * Aprobar una solicitud y crear usuario en usuarios_aceptados
 * 
 * Body esperado:
 * {
 *   solicitud_id: string,
 *   nombre_completo: string,
 *   rol: 'admin' | 'manager' | 'empleado',
 *   pais: 'mexico' | 'colombia',
 *   password: string,
 *   adminEmail: string  // Para verificar permisos
 * }
 */
export async function approveUser(req: Request, res: Response): Promise<void> {
  try {
    const { 
      solicitud_id, 
      nombre_completo, 
      rol, 
      pais, 
      password,
      adminEmail 
    } = req.body;

    // 1. Validar campos requeridos
    if (!solicitud_id || !nombre_completo || !rol || !pais || !password) {
      res.status(400).json({
        success: false,
        message: 'Faltan campos requeridos: solicitud_id, nombre_completo, rol, pais, password'
      });
      return;
    }

    // 2. Validar rol
    const rolesValidos: UserRole[] = ['admin', 'manager', 'empleado'];
    if (!rolesValidos.includes(rol)) {
      res.status(400).json({
        success: false,
        message: 'Rol inválido. Debe ser: admin, manager o empleado'
      });
      return;
    }

    // 3. Validar país
    const paisesValidos: UserCountry[] = ['mexico', 'colombia'];
    if (!paisesValidos.includes(pais)) {
      res.status(400).json({
        success: false,
        message: 'País inválido. Debe ser: mexico o colombia'
      });
      return;
    }

    // 4. Validar contraseña (mínimo 8 caracteres)
    if (password.length < 8) {
      res.status(400).json({
        success: false,
        message: 'La contraseña debe tener al menos 8 caracteres'
      });
      return;
    }

    // 5. Obtener el ID del admin desde el request (agregado por middleware)
    const adminEmailFromReq = (req as any).userEmail || adminEmail;

    if (!adminEmailFromReq) {
      res.status(401).json({
        success: false,
        message: 'No se pudo identificar al administrador'
      });
      return;
    }

    // 6. Buscar el ID del admin en usuarios_aceptados
    const { supabase } = await import('../config/supabase.js');
    const { data: adminUser } = await supabase
      .from('usuarios_aceptados')
      .select('id')
      .eq('email', adminEmailFromReq)
      .single();

    if (!adminUser) {
      res.status(403).json({
        success: false,
        message: 'Administrador no encontrado'
      });
      return;
    }

    // 7. Crear usuario aceptado
    const userData: CreateUsuarioAceptadoData = {
      solicitud_id,
      nombre_completo,
      rol,
      pais,
      password
    };

    const result = await createAcceptedUser(adminUser.id, userData);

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
 * POST /api/admin/reject-user
 * Rechazar una solicitud de acceso
 * 
 * Body esperado:
 * {
 *   solicitud_id: string,
 *   reason: string (opcional)
 * }
 */
export async function rejectUser(req: Request, res: Response): Promise<void> {
  try {
    const { solicitud_id, reason } = req.body;

    // 1. Validar campo requerido
    if (!solicitud_id) {
      res.status(400).json({
        success: false,
        message: 'solicitud_id es requerido'
      });
      return;
    }

    // 2. Rechazar solicitud
    const result = await rejectSolicitud(solicitud_id, reason || 'No especificado');

    if (result.success) {
      res.status(200).json(result);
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

