import { Request, Response, NextFunction } from 'express';
import { supabase } from '../config/supabase.js';
import { normalizarPais } from '../utils/db-selector.js';

// ==========================================
// MIDDLEWARE DE PERMISOS MULTI-BD
// Valida que el usuario solo pueda ESCRIBIR en su país de origen
// ==========================================

/**
 * Validar permisos de ESCRITURA
 * - Usuario solo puede escribir (POST, PUT, DELETE) en su país
 * - Puede leer (GET) en cualquier país
 */
export async function validateWritePermission(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Si es GET, permitir (solo lectura)
    if (req.method === 'GET') {
      next();
      return;
    }

    // Obtener email del usuario autenticado
    const userEmail = req.headers['x-user-email'] as string;
    const userId = req.headers['x-user-id'] as string;

    if (!userEmail && !userId) {
      res.status(401).json({
        success: false,
        message: 'Usuario no autenticado'
      });
      return;
    }

    // Obtener país objetivo (BD que se intenta modificar)
    const paisObjetivo = normalizarPais(req.headers['x-user-pais'] as string || 'mexico');

    // Buscar perfil en México (BD centralizada)
    // NOTA: La tabla perfiles NO tiene campo 'email' ni 'pais'
    // Si tenemos userId, buscar directamente. Si solo tenemos email, necesitamos obtener userId desde auth.users
    let perfilId = userId;
    
    // Si no tenemos userId pero tenemos email, obtenerlo desde auth.users
    if (!perfilId && userEmail) {
      const { supabaseAuth } = await import('../config/supabase-auth.js');
      const { data: authUsers } = await supabaseAuth.auth.admin.listUsers();
      const authUser = authUsers.users.find(u => u.email === userEmail);
      if (authUser) {
        perfilId = authUser.id;
      }
    }

    if (!perfilId) {
      res.status(403).json({
        success: false,
        message: 'Usuario no encontrado'
      });
      return;
    }

    const { data: usuario, error } = await supabase
      .from('perfiles')
      .select('id, rol, pais, acceso_finanzas')
      .eq('id', perfilId)
      .single();

    if (error || !usuario) {
      res.status(403).json({
        success: false,
        message: 'Usuario no encontrado'
      });
      return;
    }

    // Obtener país del usuario desde perfiles y normalizarlo
    const paisUsuarioRaw = usuario.pais || 'mexico';
    const paisUsuario = normalizarPais(paisUsuarioRaw);

    // Log de depuración
    console.log('🔍 [PERMISSIONS] Validación de permisos:', {
      userId: perfilId,
      paisUsuarioRaw,
      paisUsuario,
      paisObjetivo,
      rol: usuario.rol,
      acceso_finanzas: usuario.acceso_finanzas
    });

    // EXCEPCIÓN 1: admin_global tiene acceso total a ambas BDs
    if (usuario.rol === 'admin_global') {
      console.log(`👑 [PERMISSIONS] Admin global: acceso total permitido en ${paisObjetivo}`);
      next();
      return;
    }

    // VALIDACIÓN: Solo puede escribir en su país de origen
    // IMPORTANTE: Normalizar ambos países antes de comparar
    if (paisUsuario !== paisObjetivo) {
      // EXCEPCIÓN 2: Finanzas puede escribir en ambas BDs si tiene acceso
      const esRutaFinanzas = req.path.includes('/finanzas');
      
      if (esRutaFinanzas && usuario.acceso_finanzas) {
        if (process.env.NODE_ENV === 'development') {
          console.log(`💰 [PERMISSIONS] Usuario con acceso a finanzas: permitido en ${paisObjetivo}`);
        }
        next();
        return;
      }

      // BLOQUEAR: Usuario intenta escribir en país ajeno
      if (process.env.NODE_ENV === 'development') {
        console.log(`🚫 [PERMISSIONS] BLOQUEADO: Usuario de ${paisUsuario} intenta escribir en ${paisObjetivo}`);
      }
      res.status(403).json({
        success: false,
        message: `Solo tienes permisos de LECTURA en la BD de ${paisObjetivo}. No puedes crear, editar o eliminar.`,
        error: 'WRITE_PERMISSION_DENIED'
      });
      return;
    }

    // Permitir: Usuario opera en su país
    if (process.env.NODE_ENV === 'development') {
      console.log(`✅ [PERMISSIONS] Usuario de ${paisUsuario} operando en ${paisObjetivo}: PERMITIDO`);
    }
    next();

  } catch (error) {
    console.error('Error en validateWritePermission:', error);
    res.status(500).json({
      success: false,
      message: 'Error al validar permisos',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

