import { Request, Response, NextFunction } from 'express';
import { supabase } from '../config/supabase.js';

// ==========================================
// MIDDLEWARE DE AUTENTICACIÓN
// Verifica autenticación usando nuestro sistema con Supabase Auth
// ==========================================

/**
 * Verifica que el usuario tenga status 'approved' en Supabase
 * Uso futuro: Para asegurar que solo usuarios aprobados accedan
 */
export async function verifyApprovedUser(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = (req as any).userId;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: 'Usuario no autenticado'
      });
      return;
    }

    // Aquí verificarías en Supabase si el usuario está aprobado
    // Verificación de acceso (si es necesario en el futuro)
    // if (data?.status !== 'approved') {
    //   res.status(403).json({
    //     success: false,
    //     message: 'Acceso denegado. Tu solicitud aún no ha sido aprobada.'
    //   });
    //   return;
    // }

    next();

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al verificar estado del usuario',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * Verifica que el usuario autenticado tenga rol de admin
 * DEBE usarse después de que el usuario haya hecho login
 */
export async function verifyAdminRole(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Obtener userId o email del header
    const userId = req.headers['x-user-id'] as string;
    const userEmail = req.headers['x-user-email'] as string || req.body?.adminEmail;

    if (!userId && !userEmail) {
      res.status(401).json({
        success: false,
        message: 'Usuario no autenticado. Se requiere x-user-id o x-user-email en headers.'
      });
      return;
    }

    let adminUserId = userId;
    let adminEmail = userEmail;

    // Si solo tenemos email, obtener userId desde auth.users
    if (!adminUserId && adminEmail) {
      const { supabaseAuth } = await import('../config/supabase-auth.js');
      const { data: authUsers } = await supabaseAuth.auth.admin.listUsers();
      const authUser = authUsers.users.find(u => u.email === adminEmail);
      
      if (!authUser) {
        res.status(403).json({
          success: false,
          message: 'Usuario no encontrado en Supabase Auth'
        });
        return;
      }
      
      adminUserId = authUser.id;
      adminEmail = authUser.email || adminEmail;
    }

    // Si solo tenemos userId, obtener email desde auth.users
    if (adminUserId && !adminEmail) {
      const { supabaseAuth } = await import('../config/supabase-auth.js');
      const { data: authUser } = await supabaseAuth.auth.admin.getUserById(adminUserId);
      
      if (authUser?.user) {
        adminEmail = authUser.user.email || '';
      }
    }

    // Verificar en perfiles si tiene rol admin
    console.log('🔍 [VERIFY ADMIN] Buscando perfil con userId:', adminUserId);
    
    const { data: usuario, error } = await supabase
      .from('perfiles')
      .select('rol')
      .eq('id', adminUserId)
      .single();

    if (error || !usuario) {
      console.error('❌ [VERIFY ADMIN] Error al buscar perfil:', error);
      console.error('❌ [VERIFY ADMIN] userId buscado:', adminUserId);
      console.error('❌ [VERIFY ADMIN] email:', adminEmail);
      
      // Verificar si el usuario existe en auth.users pero no en perfiles
      if (adminUserId) {
        const { data: perfilesExistentes } = await supabase
          .from('perfiles')
          .select('id, nombre_completo, rol')
          .limit(5);
        console.log('📋 [VERIFY ADMIN] Primeros perfiles en BD:', perfilesExistentes);
      }
      
      res.status(403).json({
        success: false,
        message: 'Usuario no encontrado o no tiene permisos. Verifica que el usuario tenga un perfil creado en perfiles.'
      });
      return;
    }
    
    console.log('✅ [VERIFY ADMIN] Perfil encontrado:', { id: adminUserId, rol: usuario.rol });

    // Verificar rol de admin (admin_global o admin_regional)
    const userRole = usuario.rol?.toLowerCase().trim();
    
    const rolesAdmin = ['admin_global', 'admin_regional'];
    
    if (!rolesAdmin.includes(userRole)) {
      res.status(403).json({
        success: false,
        message: 'Acceso denegado. Se requiere rol de administrador global o regional.'
      });
      return;
    }

    // Usuario es admin y está activo - agregar datos al request
    (req as any).userEmail = adminEmail;
    (req as any).userId = adminUserId;
    next();

  } catch (error) {
    console.error('❌ [VERIFY ADMIN] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error al verificar permisos de administrador',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * Verifica que el usuario esté autenticado (para usar con nuestro sistema de login)
 * Obtiene el userId del header o del body
 */
export async function verifyAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Obtener userId del header o del body
    const userId = req.headers['x-user-id'] as string || req.body?.userId;

    console.log('🔐 [VERIFY AUTH] Headers recibidos:', {
      'x-user-id': req.headers['x-user-id'],
      'x-user-pais': req.headers['x-user-pais'],
      'content-type': req.headers['content-type']
    });
    console.log('🔐 [VERIFY AUTH] userId extraído:', userId);

    if (!userId) {
      console.log('❌ [VERIFY AUTH] No se encontró userId - retornando 401');
      res.status(401).json({
        success: false,
        message: 'Usuario no autenticado'
      });
      return;
    }

    // Agregar userId al request para uso posterior
    (req as any).userId = userId;
    console.log('✅ [VERIFY AUTH] Autenticación exitosa para userId:', userId);
    next();

  } catch (error) {
    console.error('❌ [VERIFY AUTH] Error al verificar autenticación:', error);
    res.status(500).json({
      success: false,
      message: 'Error al verificar autenticación',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}