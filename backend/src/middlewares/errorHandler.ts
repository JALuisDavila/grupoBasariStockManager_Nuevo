import { Request, Response, NextFunction } from 'express';

// ==========================================
// MIDDLEWARE DE MANEJO DE ERRORES
// Captura errores y los formatea
// SI HAY ERROR → Detiene TODO y retorna mensaje
// ==========================================

/**
 * Middleware global de errores
 * Debe ir al FINAL de todas las rutas en server.ts
 */
export function errorHandler(
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  
  // Si el error ya fue manejado, continuar
  if (res.headersSent) {
    return next(error);
  }

  // Determinar código de estado (por defecto 500)
  const statusCode = res.statusCode !== 200 ? res.statusCode : 500;

  // Respuesta de error consistente
  res.status(statusCode).json({
    success: false,
    message: error.message || 'Error interno del servidor',
    error: process.env.NODE_ENV === 'development' ? error.stack : undefined
  });
}

/**
 * Middleware para rutas no encontradas
 */
export function notFoundHandler(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  res.status(404).json({
    success: false,
    message: `Ruta no encontrada: ${req.method} ${req.originalUrl}`
  });
}