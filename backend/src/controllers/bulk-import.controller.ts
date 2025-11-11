// ==========================================
// CONTROLLER: IMPORTACIÓN MASIVA
// ==========================================

import type { Request, Response } from 'express';
import { generarPlantillaExcel, validarArchivoExcel, procesarImportacionMasiva } from '../services/bulk-import.service.js';

// ==========================================
// GET /api/bulk-import/template
// Descargar plantilla Excel
// ==========================================
export async function descargarPlantilla(req: Request, res: Response): Promise<void> {
  try {
    console.log('📥 Generando plantilla Excel para importación masiva...');

    const buffer = await generarPlantillaExcel();

    // Configurar headers para descarga
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=Plantilla_Importacion_Ingresos_${Date.now()}.xlsx`);
    res.setHeader('Content-Length', buffer.length);

    res.send(buffer);
    console.log('✅ Plantilla generada y enviada');

  } catch (error) {
    console.error('❌ Error al generar plantilla:', error);
    res.status(500).json({
      success: false,
      message: 'Error al generar la plantilla',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// POST /api/bulk-import/validate
// Validar archivo Excel subido
// ==========================================
export async function validarArchivo(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    
    console.log('🔍 Validando archivo Excel...');

    // Verificar que se subió un archivo
    if (!req.file) {
      res.status(400).json({
        success: false,
        message: 'No se recibió ningún archivo'
      });
      return;
    }

    console.log(`📄 Archivo recibido: ${req.file.originalname} (${req.file.size} bytes)`);

    // Validar el archivo
    const resultado = await validarArchivoExcel(userPais, req.file.buffer);

    res.status(200).json(resultado);

  } catch (error) {
    console.error('❌ Error al validar archivo:', error);
    res.status(500).json({
      success: false,
      message: 'Error al validar el archivo',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// POST /api/bulk-import/process
// Procesar importación masiva
// ==========================================
export async function procesarImportacion(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const userId = req.headers['x-user-id'] as string;
    
    console.log('⚡ Procesando importación masiva...');

    if (!userId) {
      res.status(401).json({
        success: false,
        message: 'Usuario no autenticado'
      });
      return;
    }

    const { items, tipo_movimiento } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({
        success: false,
        message: 'No se recibieron items para importar'
      });
      return;
    }

    if (!tipo_movimiento) {
      res.status(400).json({
        success: false,
        message: 'El tipo de movimiento es requerido'
      });
      return;
    }

    console.log(`📊 Procesando ${items.length} items para ${userPais}...`);

    // Procesar la importación
    const resultado = await procesarImportacionMasiva(
      userPais,
      items,
      tipo_movimiento,
      userId
    );

    if (resultado.success) {
      console.log(`✅ Importación exitosa: ${resultado.data?.movimientos_creados || 0} movimientos creados`);
    } else {
      console.error(`❌ Error en importación: ${resultado.message}`);
    }

    res.status(resultado.success ? 200 : 400).json(resultado);

  } catch (error) {
    console.error('❌ Error al procesar importación:', error);
    res.status(500).json({
      success: false,
      message: 'Error al procesar la importación',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

