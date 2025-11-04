import { Router } from 'express';
import { FinanzasController } from '../controllers/finanzas.controller.js';
import { validateWritePermission } from '../middlewares/permissions.middleware.js';
import { verifyAuth } from '../middlewares/auth.middleware.js';
import { uploadPricesFile } from '../middlewares/upload.middleware.js';

const router = Router();

// ==========================================
// MIDDLEWARE DE AUTENTICACIÓN
// ==========================================
//router.use(verifyClerkToken);
// ==========================================
// RUTAS DE FINANZAS
// ==========================================

// POST /api/finanzas/precios
// Crear nuevo precio (permite escritura si tiene acceso_finanzas)
router.post('/precios', verifyAuth, validateWritePermission, FinanzasController.crearPrecio);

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
// Actualizar un precio existente (permite escritura si tiene acceso_finanzas)
router.put('/precios/:idHistorial', verifyAuth, validateWritePermission, FinanzasController.actualizarPrecio);

// DELETE /api/finanzas/precios/:idHistorial
// Eliminar un precio (permite escritura si tiene acceso_finanzas)
router.delete('/precios/:idHistorial', verifyAuth, validateWritePermission, FinanzasController.eliminarPrecio);

// GET /api/finanzas/plantilla-importacion
// Descargar plantilla Excel para importación
router.get('/plantilla-importacion', FinanzasController.descargarPlantilla);

// POST /api/finanzas/validar-importacion
// Validar archivo de importación (vista previa)
router.post('/validar-importacion', uploadPricesFile, FinanzasController.validarImportacion);

// POST /api/finanzas/importar-precios
// Importar precios masivamente desde Excel (requiere acceso_finanzas - TRANSACCIONAL)
router.post('/importar-precios', verifyAuth, validateWritePermission, uploadPricesFile, FinanzasController.importarPreciosMasivo);

export default router;