import { Request, Response } from 'express';
import { registerUser, checkUserStatus, getPendingRequests } from '../services/auth.service.js';
import type { RegisterRequestBody, CheckStatusRequestBody } from '../types/index.js';

// ==========================================
// CONTROLADOR DE AUTENTICACIÓN
// Recibe HTTP requests, valida, llama servicios, retorna responses
// ==========================================

/**
 * POST /api/auth/register
 * Registrar nueva solicitud de acceso
 * NO crea usuario en Supabase Auth todavía, solo guarda la solicitud
 */
export async function register(req: Request, res: Response): Promise<void> {
  try {
    const { nombre, apellido, email, mensaje }: RegisterRequestBody = req.body;

    // Validar campos requeridos
    if (!nombre || !apellido || !email) {
      res.status(400).json({
        success: false,
        message: 'Faltan campos requeridos: nombre, apellido, email'
      });
      return;
    }

    // Validar longitud del nombre y apellido
    if (nombre.trim().length < 2) {
      res.status(400).json({
        success: false,
        message: 'El nombre debe tener al menos 2 caracteres'
      });
      return;
    }

    if (apellido.trim().length < 2) {
      res.status(400).json({
        success: false,
        message: 'El apellido debe tener al menos 2 caracteres'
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

    // Llamar al servicio (solo guarda solicitud, NO crea usuario en Supabase Auth)
    const result = await registerUser(nombre, apellido, email, mensaje);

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
 * Verificar estado de solicitud de un usuario por email
 */
export async function checkStatus(req: Request, res: Response): Promise<void> {
  try {
    const { email }: CheckStatusRequestBody = req.body;

    // Validar campo requerido
    if (!email) {
      res.status(400).json({
        success: false,
        message: 'Campo requerido: email'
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

    // Llamar al servicio
    const result = await checkUserStatus(email);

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