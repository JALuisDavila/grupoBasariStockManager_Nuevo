import { Router } from 'express';
import {
  // Vistas de stock
  getStockGeneralController,
  getStockPorUbicacionController,
  getStockPorCajaController,
  getStockSueltoController,
  // Ajuste de stock
  ajustarStockController,
  // Búsqueda de stock
  buscarStockProductoController,
  buscarCajaController,
  // Ubicaciones
  getAllUbicacionesController,
  createUbicacionController,
  updateUbicacionController,
  deleteUbicacionController,
  // Cajas
  getAllCajasController,
  createCajaController,
  updateCajaController,
  deleteCajaController
} from '../controllers/inventory.controller.js';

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
 * GET /api/inventory/stock/by-location
 * Obtener stock agrupado por ubicación
 */
router.get('/stock/by-location', getStockPorUbicacionController);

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
router.post('/stock/adjust', ajustarStockController);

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
router.post('/locations', createUbicacionController);

/**
 * PUT /api/inventory/locations/:id
 * Actualizar ubicación
 */
router.put('/locations/:id', updateUbicacionController);

/**
 * DELETE /api/inventory/locations/:id
 * Eliminar ubicación (solo si no tiene stock)
 */
router.delete('/locations/:id', deleteUbicacionController);

// ==========================================
// GESTIÓN DE CAJAS
// ==========================================

/**
 * GET /api/inventory/boxes
 * Obtener todas las cajas
 */
router.get('/boxes', getAllCajasController);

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
router.post('/boxes', createCajaController);

/**
 * PUT /api/inventory/boxes/:id
 * Actualizar caja
 */
router.put('/boxes/:id', updateCajaController);

/**
 * DELETE /api/inventory/boxes/:id
 * Eliminar caja (solo si no tiene stock)
 */
router.delete('/boxes/:id', deleteCajaController);

export default router;

