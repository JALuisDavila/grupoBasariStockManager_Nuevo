import { Router } from 'express';
import {
  getPendingRequests_Controller,
  approveUser,
  rejectUser,
  updateUserController,
  resetStockColombiaController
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

// POST /api/admin/reset-stock-colombia - Resetear TODO el stock de COLOMBIA a 0
router.post('/reset-stock-colombia', verifyAdminRole, resetStockColombiaController);

// GET /api/admin/confirmed-users - Obtener usuarios confirmados
router.get('/confirmed-users', verifyAdminRole, async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] as string;
    const userEmail = (req as any).userEmail as string;
    
    if (!userId && !userEmail) {
      res.status(401).json({
        success: false,
        message: 'Usuario no autenticado'
      });
      return;
    }

    const result = await getActiveUsers();
    
    if (!result.success || !result.data) {
      res.status(200).json(result);
      return;
    }

    // Obtener datos del usuario actual para verificar rol y país
    const usuarioActual = result.data.find((user: any) => user.id === userId);
    
    if (!usuarioActual) {
      res.status(403).json({
        success: false,
        message: 'Usuario no encontrado'
      });
      return;
    }

    // Si es admin_global → devolver TODOS los usuarios
    if (usuarioActual.rol === 'admin_global') {
      res.status(200).json(result);
      return;
    }

    // Si es admin_regional → filtrar solo usuarios de SU país
    if (usuarioActual.rol === 'admin_regional') {
      const usuariosFiltrados = result.data.filter((user: any) => 
        user.pais?.toLowerCase() === usuarioActual.pais?.toLowerCase()
      );
      
      res.status(200).json({
        success: true,
        data: usuariosFiltrados
      });
      return;
    }

    // Para otros roles, no mostrar usuarios
    res.status(200).json({
      success: true,
      data: []
    });

  } catch (error) {
    console.error('Error en confirmed-users:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
});

export default router;
