import { Request, Response } from 'express';
import { generateStockReport } from '../services/reports.service.js';

// ==========================================
// CONTROLADOR DE REPORTES
// Maneja la generación y descarga de reportes
// ==========================================

/**
 * GET /api/reports/stock
 * Generar y descargar reporte de stock general en Excel
 */
export async function downloadStockReportController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    console.log('📊 [CONTROLLER] Petición de reporte de stock recibida');

    const result = await generateStockReport(userPais);

    if (!result.success || !result.data) {
      res.status(400).json({
        success: false,
        message: result.message,
        error: result.error
      });
      return;
    }

    // Configurar headers para descarga de Excel
    const fileName = `stock-general-${new Date().toISOString().split('T')[0]}.xlsx`;
    
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', result.data.length);

    // Enviar el archivo
    res.send(Buffer.from(result.data));

    console.log('✅ [CONTROLLER] Reporte enviado exitosamente');

  } catch (error) {
    console.error('❌ [CONTROLLER] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error al generar reporte de stock',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

