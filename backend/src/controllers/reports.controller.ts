import { Request, Response } from 'express';
import { generateStockReport, generateIndividualReport, generateMovementsReport, generateStockRawDumpReport } from '../services/reports.service.js';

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
        error: !result.success ? result.error : undefined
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

/**
 * GET /api/reports/stock/raw
 * Generar y descargar un respaldo RAW de la tabla de stock (todas las filas)
 * Útil como respaldo previo a operaciones masivas (ej. reset de stock en Colombia)
 */
export async function downloadStockRawReportController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = (req.headers['x-user-pais'] as string) || 'mexico';
    console.log('📊 [CONTROLLER] Petición de reporte RAW de stock recibida', { pais: userPais });

    const result = await generateStockRawDumpReport(userPais);

    if (!result.success || !result.data) {
      const errorDetail = 'error' in result ? result.error : undefined;
      res.status(400).json({
        success: false,
        message: result.message,
        error: errorDetail
      });
      return;
    }

    const fecha = new Date().toISOString().split('T')[0];
    const fileName = `stock-raw-${userPais}-${fecha}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', result.data.length);

    res.send(Buffer.from(result.data));

    console.log('✅ [CONTROLLER] Reporte RAW de stock enviado exitosamente');
  } catch (error) {
    console.error('❌ [CONTROLLER] Error al generar reporte RAW de stock:', error);
    res.status(500).json({
      success: false,
      message: 'Error al generar reporte RAW de stock',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * GET /api/reports/individual
 * Generar y descargar reporte de inventario individual por ubicación en Excel
 */
export async function downloadIndividualReportController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const ubicacion = req.query.ubicacion as string;
    const tipo = (req.query.tipo as string) || 'todos';
    const cantidadMin = req.query.cantidadMin ? Number(req.query.cantidadMin) : undefined;
    const cantidadMax = req.query.cantidadMax ? Number(req.query.cantidadMax) : undefined;

    console.log('📊 [CONTROLLER] Petición de reporte individual recibida');
    console.log(`  - Ubicación: ${ubicacion}`);
    console.log(`  - Tipo: ${tipo}`);
    console.log(`  - Rango: ${cantidadMin || '-'} a ${cantidadMax || '-'}`);

    if (!ubicacion) {
      res.status(400).json({
        success: false,
        message: 'Se requiere el parámetro ubicacion'
      });
      return;
    }

    const result = await generateIndividualReport(
      userPais,
      Number(ubicacion),
      tipo as 'todos' | 'sueltos' | 'cajas',
      cantidadMin,
      cantidadMax
    );

    if (!result.success || !result.data) {
      res.status(400).json({
        success: false,
        message: result.message,
        error: !result.success ? result.error : undefined
      });
      return;
    }

    // Configurar headers para descarga de Excel
    const fechaReporte = new Date().toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-');
    const nombreUbicacion = (result as any).nombreUbicacion || 'ubicacion';
    const paisNombre = (result as any).paisCapitalizado || 'Mexico';
    const fileName = `Stock Inventario Individual por ${nombreUbicacion} Grupo Basari ${paisNombre}, ${fechaReporte}.xlsx`;
    
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', result.data.length);

    // Enviar el archivo
    res.send(Buffer.from(result.data));

    console.log('✅ [CONTROLLER] Reporte individual enviado exitosamente');

  } catch (error) {
    console.error('❌ [CONTROLLER] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error al generar reporte de inventario individual',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * GET /api/reports/movements
 * Generar y descargar reporte completo de movimientos en Excel
 */
export async function downloadMovementsReportController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const fechaInicio = req.query.fechaInicio as string | undefined;
    const fechaFin = req.query.fechaFin as string | undefined;
    const numeroEnvioFull = req.query.numeroEnvioFull as string | undefined;
    const excluirExternos = req.query.excluirExternos === 'true';
    const excluirInternos = req.query.excluirInternos === 'true';
    const excluirAjustes = req.query.excluirAjustes === 'true';

    console.log('📊 [CONTROLLER] Petición de reporte de movimientos recibida');
    console.log(`  - País: ${userPais}`);
    console.log(`  - Rango: ${fechaInicio || 'Sin inicio'} a ${fechaFin || 'Sin fin'}`);
    console.log(`  - Envío Full: ${numeroEnvioFull || 'Todos'}`);
    console.log(`  - Excluir externos: ${excluirExternos}`);
    console.log(`  - Excluir internos: ${excluirInternos}`);
    console.log(`  - Excluir ajustes: ${excluirAjustes}`);

    const result = await generateMovementsReport(
      userPais, 
      fechaInicio, 
      fechaFin,
      numeroEnvioFull,
      !excluirExternos, // incluirExternos
      !excluirInternos, // incluirInternos
      !excluirAjustes    // incluirAjustes
    );

    if (!result.success || !result.data) {
      res.status(400).json({
        success: false,
        message: result.message,
        error: !result.success ? result.error : undefined
      });
      return;
    }

    // Configurar headers para descarga de Excel
    const { buffer, filename } = result.data;
    
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);

    // Enviar el archivo
    res.send(Buffer.from(buffer));

    console.log('✅ [CONTROLLER] Reporte de movimientos enviado exitosamente');

  } catch (error) {
    console.error('❌ [CONTROLLER] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error al generar reporte de movimientos',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

