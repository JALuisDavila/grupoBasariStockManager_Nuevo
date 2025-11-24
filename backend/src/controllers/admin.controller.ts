import { Request, Response } from 'express';
import { getPendingRequests, rejectSolicitud } from '../services/auth.service.js';
import { createAcceptedUser, getActiveUsers, updateUser } from '../services/user.service.js';
import { getSupabaseClient, normalizarPais } from '../utils/db-selector.js';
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
 * Aprobar una solicitud y crear perfil en perfiles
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
    const rolesValidos: UserRole[] = ['admin_global', 'admin_regional', 'gestor_inventario', 'aprobador', 'gestor_catalogo', 'consultor', 'usuario_externo'];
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
    const adminUserId = req.headers['x-user-id'] as string;

    if (!adminUserId && !adminEmailFromReq) {
      res.status(401).json({
        success: false,
        message: 'No se pudo identificar al administrador'
      });
      return;
    }

    // 6. Buscar el admin en perfiles para obtener su rol
    const { supabase } = await import('../config/supabase.js');
    const { supabaseAuth } = await import('../config/supabase-auth.js');
    
    let adminUser;
    
    if (adminUserId) {
      // Si tenemos userId directamente, buscar por id
      const { data, error } = await supabase
        .from('perfiles')
        .select('id, rol, pais')
        .eq('id', adminUserId)
        .single();
      
      if (error || !data) {
        res.status(403).json({
          success: false,
          message: 'Administrador no encontrado'
        });
        return;
      }
      adminUser = data;
    } else if (adminEmailFromReq) {
      // Si solo tenemos email, obtener userId desde auth.users primero
      const { data: authUsers } = await supabaseAuth.auth.admin.listUsers();
      const authUser = authUsers.users.find(u => u.email === adminEmailFromReq);
      
      if (!authUser) {
        res.status(403).json({
          success: false,
          message: 'Administrador no encontrado en Supabase Auth'
        });
        return;
      }
      
      const { data, error } = await supabase
        .from('perfiles')
        .select('id, rol, pais')
        .eq('id', authUser.id)
        .single();
      
      if (error || !data) {
        res.status(403).json({
          success: false,
          message: 'Administrador no encontrado en perfiles'
        });
        return;
      }
      adminUser = data;
    } else {
      res.status(403).json({
        success: false,
        message: 'Administrador no encontrado'
      });
      return;
    }

    // 7. Verificar restricciones de admin_regional
    const isAdminRegional = adminUser.rol === 'admin_regional';
    const paisAdmin = adminUser.pais || 'mexico';
    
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
    const { user_id, rol, acceso_finanzas, adminEmail } = req.body; // Removido: pais (perfiles no tiene ese campo)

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

    // Obtener userId desde auth.users si solo tenemos email
    let adminUserIdFinal = req.headers['x-user-id'] as string;
    
    if (!adminUserIdFinal && adminEmailFromReq) {
      const { supabaseAuth } = await import('../config/supabase-auth.js');
      const { data: authUsers } = await supabaseAuth.auth.admin.listUsers();
      const authUser = authUsers.users.find(u => u.email === adminEmailFromReq);
      if (authUser) {
        adminUserIdFinal = authUser.id;
      }
    }
    
    if (!adminUserIdFinal) {
      res.status(403).json({
        success: false,
        message: 'Administrador no encontrado'
      });
      return;
    }
    
    const { data: adminUser } = await supabase
      .from('perfiles')
      .select('id, rol, pais')
      .eq('id', adminUserIdFinal)
      .single();

    if (!adminUser) {
      res.status(403).json({
        success: false,
        message: 'Administrador no encontrado'
      });
      return;
    }

    const { data: targetUser } = await supabase
      .from('perfiles')
      .select('id, rol')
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
    const paisAdmin = adminUser.pais || 'mexico';

    if (rol !== undefined) {
      const rolesValidos: UserRole[] = ['admin_global', 'admin_regional', 'gestor_inventario', 'aprobador', 'gestor_catalogo', 'consultor', 'usuario_externo'];
      if (!rolesValidos.includes(rol as UserRole)) {
        res.status(400).json({
          success: false,
          message: 'Rol inválido'
        });
        return;
      }
    }

    // NOTA: Por ahora no se puede actualizar país porque perfiles no tiene ese campo
    // if (pais !== undefined) { ... }

    const updateData: any = {};
    if (rol !== undefined) updateData.rol = rol;
    // if (pais !== undefined) updateData.pais = pais; // Deshabilitado: perfiles no tiene campo pais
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

/**
 * POST /api/admin/reset-stock-colombia
 * Resetear TODA la tabla de stock de COLOMBIA a cantidad = 0 (general, reserva, damaged)
 * Súper operación administrativa, protegida por verifyAdminRole
 */
export async function resetStockColombiaController(req: Request, res: Response): Promise<void> {
  try {
    const adminUserId = req.headers['x-user-id'] as string | undefined;
    const adminEmail = (req as any).userEmail as string | undefined;

    console.log('⚠️ [ADMIN] Solicitud de RESET TOTAL de stock en COLOMBIA', {
      adminUserId,
      adminEmail
    });

    // Forzar país COLOMBIA, ignorando headers de país para máxima seguridad
    const paisObjetivo = normalizarPais('colombia');
    const db = getSupabaseClient(paisObjetivo);

    // Ejecutar un único UPDATE atómico: todas las filas de stock → cantidad = 0
    const { error } = await db
      .from('stock')
      .update({
        cantidad: 0,
        updated_at: new Date().toISOString()
      });

    if (error) {
      console.error('❌ [ADMIN] Error al resetear stock de COLOMBIA:', error);
      res.status(500).json({
        success: false,
        message: 'Error al resetear el stock de COLOMBIA',
        error: error.message || 'ERROR_RESET_STOCK'
      });
      return;
    }

    console.log('✅ [ADMIN] RESET TOTAL de stock en COLOMBIA completado correctamente');

    res.status(200).json({
      success: true,
      message: 'Todo el stock de COLOMBIA fue puesto en 0 correctamente (general, reserva, damaged).'
    });
  } catch (error) {
    console.error('❌ [ADMIN] Error inesperado en resetStockColombiaController:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno al resetear el stock de COLOMBIA',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

