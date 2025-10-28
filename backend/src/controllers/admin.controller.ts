import { Request, Response } from 'express';
import { getPendingRequests, approveSolicitud, rejectSolicitud } from '../services/auth.service.js';
import { createAcceptedUser, getActiveUsers, updateUser } from '../services/user.service.js';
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
 *   acceso_finanzas?: boolean,  // Permiso para acceder al módulo de Finanzas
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
      acceso_finanzas,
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
    const rolesValidos: UserRole[] = ['admin_global', 'admin_regional', 'gestor_inventario', 'configurador_catalogo', 'aprobador_movimientos', 'analista_reporte', 'visualizador_externo'];
    if (!rolesValidos.includes(rol as UserRole)) {
      res.status(400).json({
        success: false,
        message: 'Rol inválido'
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

    // 6. Buscar el admin en usuarios_aceptados para obtener su rol y país
    const { supabase } = await import('../config/supabase.js');
    const { data: adminUser } = await supabase
      .from('usuarios_aceptados')
      .select('id, rol, pais')
      .eq('email', adminEmailFromReq)
      .single();

    if (!adminUser) {
      res.status(403).json({
        success: false,
        message: 'Administrador no encontrado'
      });
      return;
    }

    // 7. Verificar restricciones de admin_regional
    const isAdminRegional = adminUser.rol === 'admin_regional';
    
    if (isAdminRegional) {
      // Admin regional solo puede aprobar usuarios de su misma región
      if (pais !== adminUser.pais) {
        res.status(403).json({
          success: false,
          message: `No tienes permisos para aprobar usuarios de ${pais}. Solo puedes aprobar usuarios de ${adminUser.pais}.`
        });
        return;
      }
    }
    // admin_global no tiene restricciones (puede aprobar usuarios de cualquier país)

    // 8. Crear usuario aceptado
    const userData: CreateUsuarioAceptadoData = {
      solicitud_id,
      nombre_completo,
      rol,
      pais,
      password,
      acceso_finanzas: acceso_finanzas || false // Incluir el campo acceso_finanzas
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

/**
 * PATCH /api/admin/update-user
 * Actualizar datos de un usuario existente
 */
export async function updateUserController(req: Request, res: Response): Promise<void> {
  try {
    const { user_id, rol, pais, acceso_finanzas, adminEmail } = req.body;

    if (!user_id) {
      res.status(400).json({
        success: false,
        message: 'user_id es requerido'
      });
      return;
    }

    const { supabase } = await import('../config/supabase.js');
    const adminEmailFromReq = (req as any).userEmail || adminEmail;

    if (!adminEmailFromReq) {
      res.status(401).json({
        success: false,
        message: 'No se pudo identificar al administrador'
      });
      return;
    }

    const { data: adminUser } = await supabase
      .from('usuarios_aceptados')
      .select('id, rol, pais')
      .eq('email', adminEmailFromReq)
      .single();

    if (!adminUser) {
      res.status(403).json({
        success: false,
        message: 'Administrador no encontrado'
      });
      return;
    }

    const { data: targetUser } = await supabase
      .from('usuarios_aceptados')
      .select('id, rol, pais')
      .eq('id', user_id)
      .single();

    if (!targetUser) {
      res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
      return;
    }

    // Verificar restricciones de admin_regional
    const isAdminRegional = adminUser.rol === 'admin_regional';
    
    if (isAdminRegional) {
      // Admin regional solo puede editar usuarios de su misma región
      if (targetUser.pais !== adminUser.pais) {
        res.status(403).json({
          success: false,
          message: `No tienes permisos para editar usuarios de ${targetUser.pais}. Solo puedes editar usuarios de ${adminUser.pais}.`
        });
        return;
      }
      
      // Admin regional no puede cambiar el país del usuario
      if (pais !== undefined && pais !== targetUser.pais) {
        res.status(403).json({
          success: false,
          message: `No puedes cambiar la región del usuario a ${pais}. Solo puedes editar usuarios de ${adminUser.pais}.`
        });
        return;
      }
    }

    if (rol !== undefined) {
      const rolesValidos: UserRole[] = ['admin_global', 'admin_regional', 'gestor_inventario', 'configurador_catalogo', 'aprobador_movimientos', 'analista_reporte', 'visualizador_externo'];
      if (!rolesValidos.includes(rol as UserRole)) {
        res.status(400).json({
          success: false,
          message: 'Rol inválido'
        });
        return;
      }
    }

    if (pais !== undefined) {
      const paisesValidos: UserCountry[] = ['mexico', 'colombia'];
      if (!paisesValidos.includes(pais)) {
        res.status(400).json({
          success: false,
          message: 'País inválido'
        });
        return;
      }
    }

    const updateData: any = {};
    if (rol !== undefined) updateData.rol = rol;
    if (pais !== undefined) updateData.pais = pais;
    if (acceso_finanzas !== undefined) updateData.acceso_finanzas = acceso_finanzas;

    const result = await updateUser(user_id, updateData);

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

