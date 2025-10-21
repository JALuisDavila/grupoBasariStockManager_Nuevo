import { Router } from 'express';
import { register, checkStatus } from '../controllers/auth.controller.js';

// ==========================================
// RUTAS DE AUTENTICACIÓN
// ==========================================

const router = Router();

// POST /api/auth/register - Registrar nueva solicitud
router.post('/register', register);

// POST /api/auth/check-status - Verificar estado de solicitud
router.post('/check-status', checkStatus);

export default router;