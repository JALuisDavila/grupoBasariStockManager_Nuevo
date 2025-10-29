import { Router } from 'express';
import { FinanzasController } from '../controllers/finanzas.controller.js';
// import { verifyClerkToken } from '../middlewares/auth.middleware.js';

const router = Router();

// ==========================================
// MIDDLEWARE DE AUTENTICACIÓN
// ==========================================
//router.use(verifyClerkToken);
// ==========================================
// RUTAS DE FINANZAS
// ==========================================

// POST /api/finanzas/precios
// Crear nuevo precio
router.post('/precios', FinanzasController.crearPrecio);

// GET /api/finanzas/historial/:idProducto
// Obtener historial de precios de un producto
router.get('/historial/:idProducto', FinanzasController.obtenerHistorialPorProducto);

// GET /api/finanzas/estadisticas/:idProducto
// Obtener estadísticas de precio de un producto
router.get('/estadisticas/:idProducto', FinanzasController.obtenerEstadisticasPrecio);

// GET /api/finanzas/estadisticas-inventario
// Obtener estadísticas financieras generales del inventario
router.get('/estadisticas-inventario', FinanzasController.obtenerEstadisticasFinancieras);

// PUT /api/finanzas/precios/:idHistorial
// Actualizar un precio existente
router.put('/precios/:idHistorial', FinanzasController.actualizarPrecio);

// DELETE /api/finanzas/precios/:idHistorial
// Eliminar un precio
router.delete('/precios/:idHistorial', FinanzasController.eliminarPrecio);

export default router;