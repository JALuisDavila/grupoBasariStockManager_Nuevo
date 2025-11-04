// ==========================================
// ROUTES: MOVIMIENTOS DE INVENTARIO
// ==========================================
import { Router } from 'express';
import {
  getAllMovimientosController,
  getMovimientoByIdController,
  createMovimientoController,
  createMovimientosLoteController,
  updateMovimientoController,
  deleteMovimientoController,
  getEstadisticasMovimientosController
} from '../controllers/movements.controller.js';
import { validateWritePermission } from '../middlewares/permissions.middleware.js';
import { verifyAuth } from '../middlewares/auth.middleware.js';

const router = Router();

// ==========================================
// RUTAS PÚBLICAS (Sin autenticación por ahora)
// ==========================================

// GET /api/movements - Obtener todos los movimientos (con filtros)
router.get('/', getAllMovimientosController);

// GET /api/movements/stats - Obtener estadísticas
router.get('/stats', getEstadisticasMovimientosController);

// GET /api/movements/:id - Obtener movimiento por ID
router.get('/:id', getMovimientoByIdController);

// POST /api/movements - Crear un solo movimiento
router.post('/', verifyAuth, validateWritePermission, createMovimientoController);

// POST /api/movements/batch - Crear múltiples movimientos (lote)
router.post('/batch', verifyAuth, validateWritePermission, createMovimientosLoteController);

// PATCH /api/movements/:id - Actualizar movimiento (Aprobar/Rechazar)
router.patch('/:id', verifyAuth, validateWritePermission, updateMovimientoController);

// DELETE /api/movements/:id - Eliminar movimiento (solo pendientes)
router.delete('/:id', verifyAuth, validateWritePermission, deleteMovimientoController);

export default router;

