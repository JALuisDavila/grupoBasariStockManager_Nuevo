import { Request, Response } from 'express';
import { FinanzasService } from '../services/finanzas.service.js';
import ExcelJS from 'exceljs';
import {
  CreatedHistorialPrecioResponse,
  UpdatedHistorialPrecioResponse,
  HistorialPreciosFiltros
} from '../types/index.js';

export class FinanzasController {
  // ==========================================
  // CREAR NUEVO PRECIO
  // ==========================================
  static async crearPrecio(req: Request, res: Response): Promise<void> {
    try {
      const userPais = req.headers['x-user-pais'] as string || 'mexico';
      const { id_producto, precio, observaciones, id_usuario } = req.body;
      
      // Validar datos requeridos
      if (!id_producto || !precio || !id_usuario) {
        res.status(400).json({ 
          success: false, 
          message: 'id_producto, precio e id_usuario son requeridos' 
        });
        return;
      }

      const precioData = {
        id_producto,
        precio,
        observaciones,
        id_usuario
      };

      const nuevoPrecio = await FinanzasService.crearPrecio(userPais, precioData);
      
      res.status(201).json({ 
        success: true, 
        message: 'Precio registrado exitosamente', 
        data: nuevoPrecio 
      });
    } catch (error: any) {
      res.status(500).json({ 
        success: false, 
        message: error.message 
      });
    }
  }

  // ==========================================
  // OBTENER HISTORIAL POR PRODUCTO
  // ==========================================
  static async obtenerHistorialPorProducto(req: Request, res: Response): Promise<void> {
    try {
      const userPais = req.headers['x-user-pais'] as string || 'mexico';
      const { idProducto } = req.params;
      const filtros: HistorialPreciosFiltros = req.query;

      const historial = await FinanzasService.obtenerHistorialPorProducto(
        userPais,
        parseInt(idProducto), 
        filtros
      );

      res.status(200).json({ 
        success: true, 
        data: historial 
      });
    } catch (error: any) {
      res.status(500).json({ 
        success: false, 
        message: error.message 
      });
    }
  }

  // ==========================================
  // OBTENER ESTADÍSTICAS DE PRECIO
  // ==========================================
  static async obtenerEstadisticasPrecio(req: Request, res: Response): Promise<void> {
    try {
      const userPais = req.headers['x-user-pais'] as string || 'mexico';
      const { idProducto } = req.params;

      const estadisticas = await FinanzasService.obtenerEstadisticasPrecio(
        userPais,
        parseInt(idProducto)
      );

      // Retornar 200 OK incluso si no hay estadísticas (evita 404)
      res.status(200).json({ 
        success: estadisticas !== null,
        message: estadisticas ? 'Estadísticas obtenidas exitosamente' : 'No se encontraron estadísticas para este producto',
        data: estadisticas 
      });
    } catch (error: any) {
      console.error(`❌ [FINANZAS-CONTROLLER] Error al obtener estadísticas de precio:`, error);
      // Retornar 200 OK con success: false en lugar de 500
      res.status(200).json({ 
        success: false, 
        message: 'No se encontraron estadísticas para este producto',
        data: null
      });
    }
  }

  // ==========================================
  // ACTUALIZAR PRECIO
  // ==========================================
  static async actualizarPrecio(req: Request, res: Response): Promise<void> {
    try {
      const userPais = req.headers['x-user-pais'] as string || 'mexico';
      const { idHistorial } = req.params;
      const data: UpdatedHistorialPrecioResponse = req.body;

      const precioActualizado = await FinanzasService.actualizarPrecio(
        userPais,
        parseInt(idHistorial), 
        data
      );

      res.status(200).json({ 
        success: true, 
        message: 'Precio actualizado exitosamente', 
        data: precioActualizado 
      });
    } catch (error: any) {
      res.status(500).json({ 
        success: false, 
        message: error.message 
      });
    }
  }

  // ==========================================
  // ELIMINAR PRECIO
  // ==========================================
  static async eliminarPrecio(req: Request, res: Response): Promise<void> {
    try {
      const userPais = req.headers['x-user-pais'] as string || 'mexico';
      const { idHistorial } = req.params;

      await FinanzasService.eliminarPrecio(userPais, parseInt(idHistorial));

      res.status(200).json({ 
        success: true, 
        message: 'Precio eliminado exitosamente' 
      });
    } catch (error: any) {
      res.status(500).json({ 
        success: false, 
        message: error.message 
      });
    }
  }

  // ==========================================
  // OBTENER ESTADÍSTICAS FINANCIERAS DEL INVENTARIO
  // ==========================================
  static async obtenerEstadisticasFinancieras(req: Request, res: Response): Promise<void> {
    try {
      const userPais = req.headers['x-user-pais'] as string || 'mexico';
      console.log(`📊 [FINANZAS-CONTROLLER] Obteniendo estadísticas para: ${userPais}`);
      
      const estadisticas = await FinanzasService.obtenerEstadisticasFinancieras(userPais);

      // El servicio siempre retorna datos (nunca lanza error), así que siempre responder con 200 OK
      res.status(200).json({ 
        success: true,
        message: 'Estadísticas financieras obtenidas exitosamente',
        data: estadisticas
      });
    } catch (error: any) {
      // Este catch es solo por si acaso hay algún error inesperado
      console.error(`❌ [FINANZAS-CONTROLLER] Error inesperado al obtener estadísticas:`, error);
      console.error(`❌ [FINANZAS-CONTROLLER] Error code:`, error?.code);
      console.error(`❌ [FINANZAS-CONTROLLER] Error message:`, error?.message);
      console.error(`❌ [FINANZAS-CONTROLLER] Error stack:`, error?.stack);
      console.error(`❌ [FINANZAS-CONTROLLER] Error completo:`, JSON.stringify(error, null, 2));
      
      // SIEMPRE retornar 200 OK con valores por defecto, nunca 500
      console.warn(`⚠️ [FINANZAS-CONTROLLER] Error capturado, retornando valores por defecto`);
      res.status(200).json({ 
        success: true,
        message: 'Estadísticas financieras no disponibles (error inesperado)',
        data: {
          valor_total_inventario: 0,
          total_productos_con_precio: 0,
          total_productos_sin_precio: 0,
          promedio_precio_productos: 0,
          total_piezas_inventario: 0,
          valor_promedio_por_pieza: 0,
          productos_alto_valor: 0
        }
      });
    }
  }

  // ==========================================
  // DESCARGAR PLANTILLA EXCEL
  // ==========================================
  static async descargarPlantilla(req: Request, res: Response): Promise<void> {
    try {
      console.log('📥 [PLANTILLA] Generando plantilla Excel...');

      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Precios');

      // Configurar columnas
      worksheet.columns = [
        { header: 'sku', key: 'sku', width: 20 },
        { header: 'precio', key: 'precio', width: 15 },
        { header: 'observaciones', key: 'observaciones', width: 40 },
        { header: 'fecha_registro', key: 'fecha_registro', width: 25 },
        { header: 'accion', key: 'accion', width: 20 }
      ];

      // Estilo del header
      const headerRow = worksheet.getRow(1);
      headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      headerRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF3B82F6' }
      };
      headerRow.alignment = { vertical: 'middle', horizontal: 'center' };

      // Agregar datos de ejemplo
      const row1 = worksheet.addRow({
        sku: 'S-O_00123',
        precio: 499.99,
        observaciones: 'Ajuste por proveedor',
        fecha_registro: '2025-10-01 15:00:00',
        accion: 'actualizacion'
      });
      // Forzar formato de texto para fecha (columna 4 = fecha_registro)
      row1.getCell(4).numFmt = '@';

      const row2 = worksheet.addRow({
        sku: 'S-O_00124',
        precio: 449.00,
        observaciones: 'Nuevo precio campaña',
        fecha_registro: '',
        accion: 'registro'
      });

      const row3 = worksheet.addRow({
        sku: 'S-O_00125',
        precio: 699.50,
        observaciones: 'Corregido precio anterior',
        fecha_registro: '2025-09-28 10:30:00',
        accion: 'correccion'
      });
      // Forzar formato de texto para fecha (columna 4 = fecha_registro)
      row3.getCell(4).numFmt = '@';

      // Agregar nota instructiva
      worksheet.addRow({});
      const noteRow = worksheet.addRow({
        sku: '📋 INSTRUCCIONES:',
        precio: '',
        observaciones: '',
        fecha_registro: '',
        accion: ''
      });
      noteRow.font = { bold: true, color: { argb: 'FF3B82F6' } };

      worksheet.addRow({
        sku: '1. SKU debe existir en la BD',
        precio: '',
        observaciones: '',
        fecha_registro: '',
        accion: ''
      });

      worksheet.addRow({
        sku: '2. Precio debe ser > 0',
        precio: '',
        observaciones: '',
        fecha_registro: '',
        accion: ''
      });

      worksheet.addRow({
        sku: '3. Fecha formato: YYYY-MM-DD HH:MM:SS (como TEXTO)',
        precio: '',
        observaciones: '',
        fecha_registro: '',
        accion: ''
      });

      worksheet.addRow({
        sku: '4. Si dejas fecha vacía, usará fecha actual',
        precio: '',
        observaciones: '',
        fecha_registro: '',
        accion: ''
      });

      worksheet.addRow({
        sku: '5. Acción: registro/actualizacion/correccion (opcional)',
        precio: '',
        observaciones: '',
        fecha_registro: '',
        accion: ''
      });

      worksheet.addRow({
        sku: '6. Borra estas instrucciones antes de importar',
        precio: '',
        observaciones: '',
        fecha_registro: '',
        accion: ''
      });

      // Generar buffer
      const buffer = await workbook.xlsx.writeBuffer();

      // Enviar archivo
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename="plantilla-importacion-precios.xlsx"');
      res.send(Buffer.from(buffer));

      console.log('✅ [PLANTILLA] Plantilla generada y enviada');

    } catch (error: any) {
      console.error('Error al generar plantilla:', error);
      res.status(500).json({
        success: false,
        message: 'Error al generar plantilla',
        error: error.message
      });
    }
  }

  // ==========================================
  // VALIDAR ARCHIVO DE IMPORTACIÓN (Vista Previa)
  // ==========================================
  static async validarImportacion(req: Request, res: Response): Promise<void> {
    try {
      const userPais = req.headers['x-user-pais'] as string || 'mexico';
      
      const file = (req as any).file as Express.Multer.File;
      
      if (!file) {
        res.status(400).json({
          success: false,
          message: 'No se proporcionó ningún archivo'
        });
        return;
      }

      console.log(`🔍 [VALIDAR] Archivo recibido: ${file.originalname}`);

      // Parsear archivo Excel
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(file.buffer as any);
      
      const worksheet = workbook.worksheets[0];
      
      if (!worksheet || worksheet.rowCount < 2) {
        res.status(400).json({
          success: false,
          message: 'El archivo está vacío o no tiene datos'
        });
        return;
      }

      // Obtener header de la primera fila
      const headerRow = worksheet.getRow(1);
      const header: string[] = [];
      headerRow.eachCell((cell, colNumber) => {
        header[colNumber] = cell.value?.toString().toLowerCase().trim() || '';
      });

      const skuIndex = header.indexOf('sku');
      const precioIndex = header.indexOf('precio');
      const observacionesIndex = header.indexOf('observaciones');
      const fechaIndex = header.indexOf('fecha_registro');
      const accionIndex = header.indexOf('accion');

      if (skuIndex === -1 || precioIndex === -1) {
        res.status(400).json({
          success: false,
          message: 'El archivo debe tener las columnas obligatorias: sku, precio'
        });
        return;
      }

      // Parsear datos desde la fila 2 en adelante
      const datos: any[] = [];
      
      for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
        const row = worksheet.getRow(rowNumber);
        
        // Verificar que la fila no esté vacía
        if (!row.hasValues) continue;
        
        const sku = row.getCell(skuIndex).value?.toString().trim() || '';
        const precioValue = row.getCell(precioIndex).value;
        const precio = typeof precioValue === 'number' ? precioValue : parseFloat(precioValue?.toString() || '0');
        const observaciones = observacionesIndex > 0 ? row.getCell(observacionesIndex).value?.toString() : undefined;
        
        // Procesar fecha de Excel correctamente
        let fechaRegistro: string | undefined = undefined;
        if (fechaIndex > 0) {
          const fechaValue = row.getCell(fechaIndex).value;
          
          if (fechaValue instanceof Date) {
            // Si Excel lo guardó como Date, convertir a formato ISO
            fechaRegistro = fechaValue.toISOString().replace('T', ' ').substring(0, 19);
          } else if (fechaValue) {
            // Si es string, usar tal cual
            fechaRegistro = fechaValue.toString().trim();
          }
        }
        
        const accion = accionIndex > 0 ? row.getCell(accionIndex).value?.toString().trim() : undefined;
        
        datos.push({
          sku,
          precio,
          observaciones,
          fecha_registro: fechaRegistro,
          accion
        });
      }

      // Validar datos
      const validacion = await FinanzasService.validarImportacionPrecios(userPais, datos);

      res.status(200).json({
        success: true,
        message: validacion.valido ? 
          'Archivo válido. Listo para importar.' : 
          `Archivo con errores: ${validacion.errores.length} registros inválidos`,
        data: validacion
      });

    } catch (error: any) {
      console.error('Error al validar importación:', error);
      res.status(500).json({
        success: false,
        message: 'Error al validar archivo',
        error: error.message
      });
    }
  }

  // ==========================================
  // IMPORTACIÓN MASIVA DE PRECIOS (TRANSACCIONAL)
  // ==========================================
  static async importarPreciosMasivo(req: Request, res: Response): Promise<void> {
    try {
      const userPais = req.headers['x-user-pais'] as string || 'mexico';
      const userId = (req as any).userId;
      
      if (!userId) {
        res.status(401).json({
          success: false,
          message: 'Usuario no autenticado'
        });
        return;
      }

      const file = (req as any).file as Express.Multer.File;
      
      if (!file) {
        res.status(400).json({
          success: false,
          message: 'No se proporcionó ningún archivo'
        });
        return;
      }

      console.log(`📤 [IMPORTAR] Archivo recibido: ${file.originalname}`);

      // Parsear archivo Excel
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(file.buffer as any);
      
      const worksheet = workbook.worksheets[0];
      
      if (!worksheet || worksheet.rowCount < 2) {
        res.status(400).json({
          success: false,
          message: 'El archivo está vacío'
        });
        return;
      }

      // Obtener header
      const headerRow = worksheet.getRow(1);
      const header: string[] = [];
      headerRow.eachCell((cell, colNumber) => {
        header[colNumber] = cell.value?.toString().toLowerCase().trim() || '';
      });

      const skuIndex = header.indexOf('sku');
      const precioIndex = header.indexOf('precio');
      const observacionesIndex = header.indexOf('observaciones');
      const fechaIndex = header.indexOf('fecha_registro');
      const accionIndex = header.indexOf('accion');

      if (skuIndex === -1 || precioIndex === -1) {
        res.status(400).json({
          success: false,
          message: 'Columnas requeridas: sku, precio'
        });
        return;
      }

      // Parsear datos
      const datos: any[] = [];
      
      for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
        const row = worksheet.getRow(rowNumber);
        if (!row.hasValues) continue;
        
        const sku = row.getCell(skuIndex).value?.toString().trim() || '';
        const precioValue = row.getCell(precioIndex).value;
        const precio = typeof precioValue === 'number' ? precioValue : parseFloat(precioValue?.toString() || '0');
        const observaciones = observacionesIndex > 0 ? row.getCell(observacionesIndex).value?.toString() : undefined;
        
        // Procesar fecha de Excel correctamente
        let fechaRegistro: string | undefined = undefined;
        if (fechaIndex > 0) {
          const fechaValue = row.getCell(fechaIndex).value;
          
          if (fechaValue instanceof Date) {
            // Si Excel lo guardó como Date, convertir a formato ISO
            fechaRegistro = fechaValue.toISOString().replace('T', ' ').substring(0, 19);
          } else if (fechaValue) {
            // Si es string, usar tal cual
            fechaRegistro = fechaValue.toString().trim();
          }
        }
        
        const accion = accionIndex > 0 ? row.getCell(accionIndex).value?.toString().trim() : undefined;
        
        datos.push({
          sku,
          precio,
          observaciones,
          fecha_registro: fechaRegistro,
          accion
        });
      }

      // Importar con validación transaccional
      const resultado = await FinanzasService.importarPreciosMasivo(userPais, datos, userId);

      if (resultado.exitosos > 0) {
        res.status(200).json({
          success: true,
          message: `✅ Importación exitosa: ${resultado.exitosos} de ${resultado.total} registros insertados`,
          data: resultado
        });
      } else {
        res.status(400).json({
          success: false,
          message: `❌ Importación cancelada. ${resultado.errores.length} errores encontrados. NO SE INSERTÓ NADA.`,
          data: resultado
        });
      }

    } catch (error: any) {
      console.error('Error en importación:', error);
      res.status(500).json({
        success: false,
        message: 'Error al procesar importación',
        error: error.message
      });
    }
  }
}