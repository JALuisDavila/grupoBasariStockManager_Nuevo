import { Request, Response } from 'express';
import { registerUser, checkUserStatus, getPendingRequests } from '../services/auth.service.js';
import type { RegisterRequestBody, CheckStatusRequestBody, AuthProvider } from '../types/index.js';

// ==========================================
// CONTROLADOR DE AUTENTICACIÓN
// Recibe HTTP requests, valida, llama servicios, retorna responses
// ==========================================

/**
 * POST /api/auth/register
 * Registrar nueva solicitud de acceso
 */
export async function register(req: Request, res: Response): Promise<void> {
  try {
    const { clerkUserId, nombreCompleto, email, provider }: RegisterRequestBody = req.body;

    // Validar campos requeridos
    if (!clerkUserId || !nombreCompleto || !email || !provider) {
      res.status(400).json({
        success: false,
        message: 'Faltan campos requeridos: clerkUserId, nombreCompleto, email, provider'
      });
      return;
    }

    // Validar longitud del nombre completo
    if (nombreCompleto.trim().length < 3) {
      res.status(400).json({
        success: false,
        message: 'El nombre completo debe tener al menos 3 caracteres'
      });
      return;
    }

    // Validar que el provider sea válido
    if (provider !== 'google' && provider !== 'microsoft') {
      res.status(400).json({
        success: false,
        message: 'Provider inválido. Debe ser "google" o "microsoft"'
      });
      return;
    }

    // Validar formato de email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      res.status(400).json({
        success: false,
        message: 'Formato de email inválido'
      });
      return;
    }

    // Llamar al servicio (sin contraseña)
    const result = await registerUser(clerkUserId, nombreCompleto, email, provider as AuthProvider);

    // Retornar respuesta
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
 * POST /api/auth/check-status
 * Verificar estado de solicitud de un usuario
 */
export async function checkStatus(req: Request, res: Response): Promise<void> {
  try {
    const { clerkUserId }: CheckStatusRequestBody = req.body;

    // Validar campo requerido
    if (!clerkUserId) {
      res.status(400).json({
        success: false,
        message: 'Campo requerido: clerkUserId'
      });
      return;
    }

    // Llamar al servicio
    const result = await checkUserStatus(clerkUserId);

    // Retornar respuesta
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
 * GET /api/admin/pending-requests
 * Obtener todas las solicitudes pendientes
 */
export async function getPendingRequestsController(req: Request, res: Response): Promise<void> {
  try {
    const result = await getPendingRequests();
    res.status(200).json(result);

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}