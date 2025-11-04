import { supabase } from '../config/supabase.js';
import { getSupabaseClient, normalizarPais } from '../utils/db-selector.js';
import ExcelJS from 'exceljs';
import type { ApiResponse } from '../types/index.js';

// ==========================================
// SERVICIO DE REPORTES
// Genera reportes en Excel para análisis y auditoría
// ==========================================

/**
 * Generar reporte de stock general en Excel
 */
export async function generateStockReport(pais: string): Promise<ApiResponse<Buffer>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    console.log('📊 [REPORTS] Generando reporte de stock general...');

    // 1. Obtener todos los productos con stock y relaciones
    const { data: productos, error } = await db
      .from('productos')
      .select(`
        id_producto,
        sku,
        ean,
        descripcion,
        descripcion_corta,
        marca,
        modelo,
        peso,
        dimensiones,
        categoria:categorias(nombre),
        proveedor:proveedores(nombre),
        marca_info:marcas(nombre),
        imagenes:imagenes_productos(url),
        stock_real:stock(
          id_stock,
          id_ubicacion,
          cantidad,
          tipo,
          ubicaciones:ubicaciones(nombre)
        )
      `)
      .eq('estatus', 'activo')
      .order('sku');

    if (error) {
      throw new Error(`Error al obtener productos: ${error.message}`);
    }

    console.log(`✅ [REPORTS] ${productos?.length || 0} productos obtenidos`);

    // 2. Calcular stock total por producto y preparar datos
    const productosConStock = productos.map(producto => {
      const stockReal = producto.stock_real || [];
      const stockTotal = stockReal.reduce((sum: number, stock: any) => {
        return sum + (stock.cantidad || 0);
      }, 0);

      // Obtener ubicaciones con stock
      const ubicacionesConStock = stockReal
        .filter((s: any) => s.cantidad > 0)
        .map((s: any) => ({
          nombre: s.ubicaciones?.nombre || 'Sin ubicación',
          cantidad: s.cantidad,
          tipo: s.tipo
        }));

      return {
        ...producto,
        stockTotal,
        ubicacionesConStock
      };
    });

    // 3. Crear workbook de Excel
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Stock General');

    // Configurar columnas
    worksheet.columns = [
      { header: 'SKU', key: 'sku', width: 15 },
      { header: 'EAN', key: 'ean', width: 15 },
      { header: 'Descripción', key: 'descripcion', width: 40 },
      { header: 'Marca', key: 'marca', width: 20 },
      { header: 'Modelo', key: 'modelo', width: 20 },
      { header: 'Categoría', key: 'categoria', width: 20 },
      { header: 'Proveedor', key: 'proveedor', width: 20 },
      { header: 'Stock Total', key: 'stockTotal', width: 12 },
      { header: 'Ubicaciones', key: 'ubicaciones', width: 50 }
    ];

    // Estilo del header
    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1a237e' }
    };
    worksheet.getRow(1).height = 20;

    // Agregar datos
    productosConStock.forEach(producto => {
      const ubicaciones = producto.ubicacionesConStock
        .map((u: any) => `${u.nombre} (${u.cantidad})`)
        .join(', ');

      worksheet.addRow({
        sku: producto.sku,
        ean: producto.ean || '-',
        descripcion: producto.descripcion,
        marca: producto.marca_info?.nombre || producto.marca || '-',
        modelo: producto.modelo || '-',
        categoria: producto.categoria?.nombre || '-',
        proveedor: producto.proveedor?.nombre || '-',
        stockTotal: producto.stockTotal,
        ubicaciones: ubicaciones || 'Sin stock'
      });

      // Colorear fila si stock bajo
      const lastRow = worksheet.lastRow;
      if (producto.stockTotal < 10) {
        lastRow!.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFFEF2F2' }
        };
      }
    });

    // 4. Agregar hoja de resumen
    const resumenSheet = workbook.addWorksheet('Resumen');

    // Calcular estadísticas
    const totalProductos = productosConStock.length;
    const productosConStock0 = productosConStock.filter(p => p.stockTotal === 0).length;
    const productosConStockBajo = productosConStock.filter(p => p.stockTotal > 0 && p.stockTotal < 10).length;
    const stockTotalGeneral = productosConStock.reduce((sum, p) => sum + p.stockTotal, 0);

    resumenSheet.addRow(['REPORTE DE STOCK GENERAL']);
    resumenSheet.addRow([]);
    resumenSheet.addRow(['Fecha de generación:', new Date().toLocaleString('es-MX')]);
    resumenSheet.addRow(['Total de productos activos:', totalProductos]);
    resumenSheet.addRow(['Productos con stock 0:', productosConStock0]);
    resumenSheet.addRow(['Productos con stock bajo (<10):', productosConStockBajo]);
    resumenSheet.addRow(['Stock total general:', stockTotalGeneral]);
    resumenSheet.addRow([]);

    // Aplicar estilos al resumen
    resumenSheet.getCell('A1').font = { bold: true, size: 16 };
    resumenSheet.getCell('A1').fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF667eea' }
    };
    resumenSheet.getCell('A1').font = { color: { argb: 'FFFFFFFF' }, bold: true, size: 16 };

    // 5. Generar buffer del Excel
    const buffer = await workbook.xlsx.writeBuffer();

    console.log('✅ [REPORTS] Excel generado exitosamente');

    return {
      success: true,
      message: 'Reporte de stock generado exitosamente',
      data: buffer as Buffer
    };

  } catch (error) {
    console.error('❌ [REPORTS] Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al generar reporte de stock',
      error: errorMessage
    };
  }
}

