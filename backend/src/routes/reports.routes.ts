import { Router } from 'express';
import { downloadStockReportController, downloadIndividualReportController, downloadMovementsReportController, downloadStockRawReportController } from '../controllers/reports.controller.js';

// ==========================================
// RUTAS DE REPORTES
// ==========================================

const router = Router();

// GET /api/reports/stock - Descargar reporte de stock general
router.get('/stock', downloadStockReportController);

// GET /api/reports/stock/raw - Descargar respaldo RAW completo de la tabla stock
router.get('/stock/raw', downloadStockRawReportController);

// GET /api/reports/individual - Descargar reporte de inventario individual por ubicación
router.get('/individual', downloadIndividualReportController);

// GET /api/reports/movements - Descargar reporte completo de movimientos
router.get('/movements', downloadMovementsReportController);

export default router;

