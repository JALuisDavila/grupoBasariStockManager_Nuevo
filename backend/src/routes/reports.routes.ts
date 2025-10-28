import { Router } from 'express';
import { downloadStockReportController } from '../controllers/reports.controller.js';

// ==========================================
// RUTAS DE REPORTES
// ==========================================

const router = Router();

// GET /api/reports/stock - Descargar reporte de stock general
router.get('/stock', downloadStockReportController);

export default router;

