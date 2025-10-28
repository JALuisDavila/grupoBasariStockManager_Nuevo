import { Router } from 'express';
import {
  getPendingRequests_Controller,
  approveUser,
  rejectUser,
  updateUserController
} from '../controllers/admin.controller.js';
import { getActiveUsers } from '../services/user.service.js';
import { verifyAdminRole } from '../middlewares/auth.middleware.js';

// ==========================================
// RUTAS DE ADMIN (Protegidas)
// ==========================================

const router = Router();

// Ruta de prueba para admin
router.get('/test', (req, res) => {
  res.json({ message: 'Ruta de admin funciona' });
});

// GET /api/admin/pending-requests - Obtener solicitudes pendientes
router.get('/pending-requests', verifyAdminRole, getPendingRequests_Controller);

// POST /api/admin/approve-user - Aprobar usuario
router.post('/approve-user', verifyAdminRole, approveUser);

// POST /api/admin/reject-user - Rechazar usuario
router.post('/reject-user', verifyAdminRole, rejectUser);

// PATCH /api/admin/update-user - Actualizar usuario existente
router.patch('/update-user', verifyAdminRole, updateUserController);

// GET /api/admin/confirmed-users - Obtener usuarios confirmados
router.get('/confirmed-users', async (req, res) => {
  try {
    console.log('🔍 [DEBUG] Ruta confirmed-users llamada');
    const result = await getActiveUsers();
    res.status(200).json(result);
  } catch (error) {
    console.log('❌ [DEBUG] Error en confirmed-users:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
});

export default router;
