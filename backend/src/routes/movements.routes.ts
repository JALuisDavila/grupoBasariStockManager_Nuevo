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
  getEstadisticasMovimientosController,
  getResumenPendientesController,
  aprobarTodosPendientesController,
  rechazarTodosPendientesController,
  aprobarPendientesPorTipoController,
  rechazarPendientesPorTipoController,
  aprobarPendientesPorEnvioController,
  rechazarPendientesPorEnvioController,
  autoAddItemController,
  autoAddSaleItemController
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

// GET /api/movements/pending-summary - Obtener resumen de pendientes
router.get('/pending-summary', getResumenPendientesController);

// GET /api/movements/:id - Obtener movimiento por ID
router.get('/:id', getMovimientoByIdController);

// POST /api/movements - Crear un solo movimiento
router.post('/', verifyAuth, validateWritePermission, createMovimientoController);

// POST /api/movements/batch - Crear múltiples movimientos (lote)
router.post('/batch', verifyAuth, validateWritePermission, createMovimientosLoteController);

// POST /api/movements/auto-add-item - Auto-agregar item para ingresos/devoluciones/retiros
router.post('/auto-add-item', verifyAuth, validateWritePermission, autoAddItemController);

// POST /api/movements/auto-add-sale-item - Auto-agregar item para ventas (con priorización)
router.post('/auto-add-sale-item', verifyAuth, validateWritePermission, autoAddSaleItemController);

// ==========================================
// RUTAS DE APROBACIÓN MASIVA
// ==========================================

// POST /api/movements/approve-all - Aprobar todos los pendientes
router.post('/approve-all', verifyAuth, validateWritePermission, aprobarTodosPendientesController);

// POST /api/movements/reject-all - Rechazar todos los pendientes
router.post('/reject-all', verifyAuth, validateWritePermission, rechazarTodosPendientesController);

// POST /api/movements/approve-by-type - Aprobar pendientes por tipo
router.post('/approve-by-type', verifyAuth, validateWritePermission, aprobarPendientesPorTipoController);

// POST /api/movements/reject-by-type - Rechazar pendientes por tipo
router.post('/reject-by-type', verifyAuth, validateWritePermission, rechazarPendientesPorTipoController);

// POST /api/movements/approve-by-envio - Aprobar pendientes por número de envío full
router.post('/approve-by-envio', verifyAuth, validateWritePermission, aprobarPendientesPorEnvioController);

// POST /api/movements/reject-by-envio - Rechazar pendientes por número de envío full
router.post('/reject-by-envio', verifyAuth, validateWritePermission, rechazarPendientesPorEnvioController);

// ==========================================
// RUTAS DE ACTUALIZACIÓN Y ELIMINACIÓN
// ==========================================

// PATCH /api/movements/:id - Actualizar movimiento (Aprobar/Rechazar)
router.patch('/:id', verifyAuth, validateWritePermission, updateMovimientoController);

// DELETE /api/movements/:id - Eliminar movimiento (solo pendientes)
router.delete('/:id', verifyAuth, validateWritePermission, deleteMovimientoController);

export default router;

