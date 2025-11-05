import { Router } from 'express';
import { downloadStockReportController, downloadIndividualReportController } from '../controllers/reports.controller.js';

// ==========================================
// RUTAS DE REPORTES
// ==========================================

const router = Router();

// GET /api/reports/stock - Descargar reporte de stock general
router.get('/stock', downloadStockReportController);

// GET /api/reports/individual - Descargar reporte de inventario individual por ubicación
router.get('/individual', downloadIndividualReportController);

export default router;

