import { Request, Response, NextFunction } from 'express';
import { clerk } from '../config/clerk.js';
import { supabase } from '../config/supabase.js';

// ==========================================
// MIDDLEWARE DE AUTENTICACIÓN
// Verifica tokens de Clerk en rutas protegidas
// SI NO HAY TOKEN O ES INVÁLIDO → Detiene y retorna error
// ==========================================

/**
 * Verifica que el request tenga un token válido de Clerk
 * Uso futuro: Para proteger rutas privadas (dashboard, etc)
 */
export async function verifyClerkToken(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Obtener token del header Authorization
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        message: 'Token de autenticación no proporcionado'
      });
      return;
    }

    // Extraer el token
    const token = authHeader.split(' ')[1];

    // Verificar token con Clerk
    const session = await clerk.sessions.verifySession(token, token);

    if (!session) {
      res.status(401).json({
        success: false,
        message: 'Token inválido o expirado'
      });
      return;
    }

    // Token válido - agregar userId al request para uso posterior
    (req as any).userId = session.userId;

    // Continuar con la siguiente función
    next();

  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Error al verificar token',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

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
    // Por ahora solo dejamos el esqueleto
    // const { data } = await supabase
    //   .from('solicitudes_acceso')
    //   .select('status')
    //   .eq('id_clerk_user', userId)
    //   .single();
    // 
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
    // Obtener email del header personalizado (para GET requests)
    // o del body (para POST requests)
    const userEmail = req.headers['x-user-email'] || req.body?.adminEmail;

    if (!userEmail) {
      res.status(401).json({
        success: false,
        message: 'Email de usuario no proporcionado'
      });
      return;
    }

    // Verificar en usuarios_aceptados si tiene rol admin
    const { data: usuario, error } = await supabase
      .from('usuarios_aceptados')
      .select('rol, is_active')
      .eq('email', userEmail)
      .single();

    if (error || !usuario) {
      res.status(403).json({
        success: false,
        message: 'Usuario no encontrado o no tiene permisos'
      });
      return;
    }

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

    if (!usuario.is_active) {
      res.status(403).json({
        success: false,
        message: 'Usuario inactivo'
      });
      return;
    }

    // Usuario es admin y está activo
    (req as any).userEmail = userEmail;
    next();

  } catch (error) {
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