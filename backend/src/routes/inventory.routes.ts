import { Router } from 'express';
import {
  // Vistas de stock
  getStockGeneralController,
  getResumenUbicacionesController,
  getStockPorUbicacionController,
  getStockIndividualPorUbicacionController,
  getStockPorCajaController,
  getStockSueltoController,
  // Ajuste de stock
  ajustarStockController,
  // Búsqueda de stock
  buscarStockProductoController,
  buscarCajaController,
  // Top productos
  getTopProductosPorStockController,
  // Ubicaciones
  getAllUbicacionesController,
  createUbicacionController,
  updateUbicacionController,
  deleteUbicacionController,
  // Cajas
  getAllCajasController,
  getCajasConContenidoController,
  createCajaController,
  updateCajaController,
  deleteCajaController
} from '../controllers/inventory.controller.js';
import { validateWritePermission } from '../middlewares/permissions.middleware.js';
import { verifyAuth } from '../middlewares/auth.middleware.js';

const router = Router();

// ==========================================
// RUTAS DE VISTAS DE STOCK
// ==========================================

/**
 * GET /api/inventory/stock/general
 * Obtener stock general (consolidado por producto)
 */
router.get('/stock/general', getStockGeneralController);

/**
 * GET /api/inventory/stock/resumen-ubicaciones
 * Obtener resumen por ubicaciones (para Dashboard)
 */
router.get('/stock/resumen-ubicaciones', getResumenUbicacionesController);

/**
 * GET /api/inventory/stock/by-location
 * Obtener stock agrupado por ubicación
 */
router.get('/stock/by-location', getStockPorUbicacionController);

/**
 * GET /api/inventory/stock/individual-por-ubicacion
 * Obtener stock individual por ubicación (sin agrupar)
 * Query params: id_ubicacion (opcional)
 */
router.get('/stock/individual-por-ubicacion', getStockIndividualPorUbicacionController);

/**
 * GET /api/inventory/stock/by-box
 * Obtener stock agrupado por caja
 */
router.get('/stock/by-box', getStockPorCajaController);

/**
 * GET /api/inventory/stock/loose
 * Obtener stock suelto (sin caja)
 */
router.get('/stock/loose', getStockSueltoController);

// ==========================================
// BÚSQUEDA DE STOCK
// ==========================================

/**
 * GET /api/inventory/search/:sku
 * Buscar stock disponible de un producto con prioridad en Bodega Oficina
 * Busca por SKU o EAN
 */
router.get('/search/:sku', buscarStockProductoController);

/**
 * GET /api/inventory/search-box/:codigo
 * Buscar caja por código y listar productos dentro
 * Detecta si es caja mixta (múltiples productos)
 */
router.get('/search-box/:codigo', buscarCajaController);

/**
 * GET /api/inventory/top-stock
 * Obtener top 5 productos con stock más bajo y más alto
 * Para Dashboard
 */
router.get('/top-stock', getTopProductosPorStockController);

// ==========================================
// AJUSTE DE STOCK
// ==========================================

/**
 * POST /api/inventory/stock/adjust
 * Ajustar stock (entrada, salida, ajuste manual)
 * 
 * Body: {
 *   id_producto: number,
 *   id_ubicacion: number,
 *   id_caja?: number | null,
 *   tipo_movimiento: 'entrada' | 'salida' | 'ajuste',
 *   cantidad: number,
 *   tipo_stock?: 'general' | 'reserva' | 'damaged',
 *   motivo: string
 * }
 */
router.post('/stock/adjust', verifyAuth, validateWritePermission, ajustarStockController);

// ==========================================
// GESTIÓN DE UBICACIONES
// ==========================================

/**
 * GET /api/inventory/locations
 * Obtener todas las ubicaciones
 */
router.get('/locations', getAllUbicacionesController);

/**
 * POST /api/inventory/locations
 * Crear nueva ubicación
 * 
 * Body: {
 *   nombre: string,
 *   descripcion?: string,
 *   tipo?: 'bodega' | 'estanteria' | 'otro',
 *   activa?: boolean
 * }
 */
router.post('/locations', verifyAuth, validateWritePermission, createUbicacionController);

/**
 * PUT /api/inventory/locations/:id
 * Actualizar ubicación
 */
router.put('/locations/:id', verifyAuth, validateWritePermission, updateUbicacionController);

/**
 * DELETE /api/inventory/locations/:id
 * Eliminar ubicación (solo si no tiene stock)
 */
router.delete('/locations/:id', verifyAuth, validateWritePermission, deleteUbicacionController);

// ==========================================
// GESTIÓN DE CAJAS
// ==========================================

/**
 * GET /api/inventory/boxes
 * Obtener todas las cajas
 */
router.get('/boxes', getAllCajasController);

/**
 * GET /api/inventory/boxes-with-content
 * Obtener todas las cajas con su contenido (productos dentro)
 * Incluye detección de cajas mixeadas (2+ productos)
 */
router.get('/boxes-with-content', getCajasConContenidoController);

/**
 * POST /api/inventory/boxes
 * Crear nueva caja
 * 
 * Body: {
 *   codigo_caja: string,
 *   id_ubicacion: number,
 *   estatus?: 'activa' | 'cerrada' | 'inactiva'
 * }
 */
router.post('/boxes', verifyAuth, validateWritePermission, createCajaController);

/**
 * PUT /api/inventory/boxes/:id
 * Actualizar caja
 */
router.put('/boxes/:id', verifyAuth, validateWritePermission, updateCajaController);

/**
 * DELETE /api/inventory/boxes/:id
 * Eliminar caja (solo si no tiene stock)
 */
router.delete('/boxes/:id', verifyAuth, validateWritePermission, deleteCajaController);

export default router;

