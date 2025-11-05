import { supabase } from '../config/supabase.js';
import { getSupabaseClient, normalizarPais } from '../utils/db-selector.js';
import ExcelJS from 'exceljs';
import type { ApiResponse } from '../types/index.js';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';

// ==========================================
// SERVICIO DE REPORTES
// Genera reportes en Excel para análisis y auditoría
// ==========================================

// Obtener __dirname en ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Helper para obtener color según stock
function getColorByStock(stock: number): { fill: string; fontColor: string } {
  if (stock > 50) {
    return { fill: 'FF86EFAC', fontColor: 'FF166534' }; // Verde
  } else if (stock >= 4) {
    return { fill: 'FFFDE047', fontColor: 'FF854D0E' }; // Amarillo
  } else if (stock >= 1) {
    return { fill: 'FFFCA5A5', fontColor: 'FF991B1B' }; // Rojo
  } else {
    return { fill: 'FFE5E7EB', fontColor: stock < 0 ? 'FFEF4444' : 'FF6B7280' }; // Gris (texto rojo si negativo)
  }
}

/**
 * Generar reporte de stock general en Excel
 */
export async function generateStockReport(pais: string): Promise<ApiResponse<Buffer>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    console.log('📊 [REPORTS] Generando reporte de stock general...');

    // 1. Obtener todos los productos activos
    const { data: productos, error } = await db
      .from('productos')
      .select('*')
      .eq('estatus', 'activo')
      .order('sku');

    if (error) {
      throw new Error(`Error al obtener productos: ${error.message}`);
    }

    if (!productos || productos.length === 0) {
      console.log('⚠️ [REPORTS] No hay productos activos');
      // Generar Excel vacío con mensaje
    }

    console.log(`✅ [REPORTS] ${productos?.length || 0} productos obtenidos`);

    // 2. Obtener IDs únicos para queries relacionadas
    const productoIds = productos.map((p: any) => p.id_producto);
    const categoriaIds = new Set(productos.map((p: any) => p.id_categoria).filter(Boolean));
    const proveedorIds = new Set(productos.map((p: any) => p.id_proveedor).filter(Boolean));
    const marcaIds = new Set(productos.map((p: any) => p.id_marca).filter(Boolean));

    // 3. Obtener datos relacionados en paralelo (incluyendo productos_proveedores)
    const [categoriasData, proveedoresData, marcasData, stockData, ubicacionesData, productosProveedoresData] = await Promise.all([
      categoriaIds.size > 0 ? db.from('categorias').select('id_categoria, nombre').in('id_categoria', Array.from(categoriaIds)) : Promise.resolve({ data: [] }),
      proveedorIds.size > 0 ? db.from('proveedores').select('id_proveedor, nombre').in('id_proveedor', Array.from(proveedorIds)) : Promise.resolve({ data: [] }),
      marcaIds.size > 0 ? db.from('marcas').select('id_marca, nombre').in('id_marca', Array.from(marcaIds)) : Promise.resolve({ data: [] }),
      db.from('stock').select('*').in('id_producto', productoIds),
      db.from('ubicaciones').select('id_ubicacion, nombre'),
      db.from('productos_proveedores').select('*').in('id_producto', productoIds).eq('activo', true)
    ]);

    // 4. Crear mapas para búsqueda rápida
    const categoriasMap = new Map((categoriasData.data || []).map((c: any) => [c.id_categoria, c.nombre]));
    const proveedoresMap = new Map((proveedoresData.data || []).map((p: any) => [p.id_proveedor, p.nombre]));
    const marcasMap = new Map((marcasData.data || []).map((m: any) => [m.id_marca, m.nombre]));
    const ubicacionesMap = new Map((ubicacionesData.data || []).map((u: any) => [u.id_ubicacion, u.nombre]));
    
    // Agrupar proveedores adicionales por producto
    const proveedoresAdicionalesPorProducto = new Map<number, string[]>();
    (productosProveedoresData.data || []).forEach((pp: any) => {
      if (!proveedoresAdicionalesPorProducto.has(pp.id_producto)) {
        proveedoresAdicionalesPorProducto.set(pp.id_producto, []);
      }
      const nombreProveedor = proveedoresMap.get(pp.id_proveedor);
      if (nombreProveedor) {
        proveedoresAdicionalesPorProducto.get(pp.id_producto)!.push(nombreProveedor);
      }
    });

    // 5. Agrupar stock por producto
    const stockPorProducto = new Map<number, any[]>();
    (stockData.data || []).forEach((s: any) => {
      if (!stockPorProducto.has(s.id_producto)) {
        stockPorProducto.set(s.id_producto, []);
      }
      stockPorProducto.get(s.id_producto)!.push(s);
    });

    // 6. Calcular stock total por producto y preparar datos
    const productosConStock = productos.map((producto: any) => {
      const stockReal = stockPorProducto.get(producto.id_producto) || [];
      const stockTotal = stockReal.reduce((sum: number, stock: any) => {
        return sum + (stock.cantidad || 0);
      }, 0);

      // Obtener ubicaciones con stock
      const ubicacionesConStock = stockReal
        .filter((s: any) => s.cantidad > 0)
        .map((s: any) => ({
          nombre: ubicacionesMap.get(s.id_ubicacion) || 'Sin ubicación',
          cantidad: s.cantidad,
          tipo: s.tipo
        }));

      // Proveedores adicionales
      const proveedoresAdicionales = proveedoresAdicionalesPorProducto.get(producto.id_producto) || [];
      
      return {
        ...producto,
        categoria_nombre: categoriasMap.get(producto.id_categoria) || '-',
        proveedor_principal_nombre: proveedoresMap.get(producto.id_proveedor) || '-',
        proveedores_adicionales: proveedoresAdicionales.join(', ') || '-',
        marca_nombre: marcasMap.get(producto.id_marca) || producto.marca || '-',
        stockTotal,
        ubicacionesConStock
      };
    });

    // 7. Crear workbook de Excel
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Stock General');
    
    // Desactivar líneas de cuadrícula
    worksheet.views = [{
      showGridLines: false
    }];

    // Configurar anchos de columnas (A, B vacías, tabla desde C)
    worksheet.getColumn('A').width = 3;
    worksheet.getColumn('B').width = 3;
    worksheet.getColumn('C').width = 15; // SKU
    worksheet.getColumn('D').width = 15; // EAN
    worksheet.getColumn('E').width = 35; // Descripción
    worksheet.getColumn('F').width = 25; // Descripción Corta
    worksheet.getColumn('G').width = 18; // Marca
    worksheet.getColumn('H').width = 18; // Modelo
    worksheet.getColumn('I').width = 20; // Categoría
    worksheet.getColumn('J').width = 22; // Proveedor Principal
    worksheet.getColumn('K').width = 30; // Proveedores
    worksheet.getColumn('L').width = 15; // Stock Total

    // 1. LOGO - Insertar en A1:C4 (más espacio)
    try {
      const logoPath = join(__dirname, '..', '..', '..', 'frontend', 'src', 'assets', 'basari-logo.png');
      if (fs.existsSync(logoPath)) {
        const imageId = workbook.addImage({
          filename: logoPath,
          extension: 'png',
        });
        worksheet.addImage(imageId, {
          tl: { col: 0, row: 0 },  // A1
          ext: { width: 120, height: 50 }  // Tamaño más compacto y proporcional
        });
      }
    } catch (error) {
      console.log('⚠️ No se pudo cargar el logo:', error);
    }

    // 2. TÍTULO - Combinar D2:I3 (azul marino eléctrico)
    worksheet.mergeCells('D2:I3');
    const fechaActual = new Date().toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const tituloCell = worksheet.getCell('D2');
    tituloCell.value = `Reporte de Inventario General\n${fechaActual}\nGrupo Basari ${paisNormalizado === 'mexico' ? 'México' : 'Colombia'}`;
    tituloCell.font = { 
      bold: true, 
      italic: true, 
      size: 14, 
      color: { argb: 'FFFFFFFF' }  // Blanco
    };
    tituloCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0047AB' }  // Azul marino eléctrico
    };
    tituloCell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    tituloCell.border = {
      top: { style: 'medium', color: { argb: 'FF0047AB' } },
      left: { style: 'medium', color: { argb: 'FF0047AB' } },
      bottom: { style: 'medium', color: { argb: 'FF0047AB' } },
      right: { style: 'medium', color: { argb: 'FF0047AB' } }
    };
    worksheet.getRow(2).height = 25;
    worksheet.getRow(3).height = 25;

    // 3. HEADERS DE LA TABLA - Fila 6 desde columna C (verde oscuro)
    const headers = [
      { col: 'C', text: 'SKU' },
      { col: 'D', text: 'EAN' },
      { col: 'E', text: 'Descripción' },
      { col: 'F', text: 'Descripción Corta' },
      { col: 'G', text: 'Marca' },
      { col: 'H', text: 'Modelo' },
      { col: 'I', text: 'Categoría' },
      { col: 'J', text: 'Proveedor Principal' },
      { col: 'K', text: 'Proveedores' },
      { col: 'L', text: 'Stock Total' }
    ];

    headers.forEach(({ col, text }) => {
      const cell = worksheet.getCell(`${col}6`);
      cell.value = text;
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF065F46' } // Verde oscuro
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.border = {
        top: { style: 'medium', color: { argb: 'FF065F46' } },
        left: { style: 'medium', color: { argb: 'FF065F46' } },
        bottom: { style: 'medium', color: { argb: 'FF065F46' } },
        right: { style: 'medium', color: { argb: 'FF065F46' } }
      };
    });
    worksheet.getRow(6).height = 30;

    // ACTIVAR AUTOFILTROS en los headers
    worksheet.autoFilter = {
      from: 'C6',
      to: 'L6'
    };

    // 4. AGREGAR DATOS - Desde fila 7
    let currentRow = 7;
    productosConStock.forEach((producto: any) => {
      const row = worksheet.getRow(currentRow);
      
      // Llenar las celdas (ahora E es Descripción)
      row.getCell('C').value = producto.sku || '-';
      row.getCell('D').value = producto.ean || '-';
      row.getCell('E').value = producto.descripcion || '-';
      row.getCell('F').value = producto.descripcion_corta || '-';
      row.getCell('G').value = producto.marca_nombre;
      row.getCell('H').value = producto.modelo || '-';
      row.getCell('I').value = producto.categoria_nombre;
      row.getCell('J').value = producto.proveedor_principal_nombre;
      row.getCell('K').value = producto.proveedores_adicionales;
      row.getCell('L').value = producto.stockTotal;

      // Aplicar estilos a todas las celdas
      ['C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'].forEach(col => {
        const cell = row.getCell(col);
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFe5e7eb' } },
          left: { style: 'thin', color: { argb: 'FFe5e7eb' } },
          bottom: { style: 'thin', color: { argb: 'FFe5e7eb' } },
          right: { style: 'thin', color: { argb: 'FFe5e7eb' } }
        };
      });

      // Aplicar color según stock en la celda L (Stock Total)
      const stockCell = row.getCell('L');
      const colors = getColorByStock(producto.stockTotal);
      stockCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: colors.fill }
      };
      stockCell.font = { bold: true, color: { argb: colors.fontColor }, size: 11 };
      stockCell.alignment = { vertical: 'middle', horizontal: 'center' };
      stockCell.border = {
        top: { style: 'thin', color: { argb: 'FFe5e7eb' } },
        left: { style: 'thin', color: { argb: 'FFe5e7eb' } },
        bottom: { style: 'thin', color: { argb: 'FFe5e7eb' } },
        right: { style: 'thin', color: { argb: 'FFe5e7eb' } }
      };

      row.height = 22;
      currentRow++;
    });

    // 5. HOJA DE RESUMEN PROFESIONAL
    const resumenSheet = workbook.addWorksheet('Resumen');
    
    // Desactivar líneas de cuadrícula
    resumenSheet.views = [{ showGridLines: false }];

    // Configurar anchos
    resumenSheet.getColumn('A').width = 3;
    resumenSheet.getColumn('B').width = 3;
    resumenSheet.getColumn('C').width = 30;
    resumenSheet.getColumn('D').width = 20;
    resumenSheet.getColumn('E').width = 20;

    // Logo
    try {
      const logoPath = join(__dirname, '..', '..', '..', 'frontend', 'src', 'assets', 'basari-logo.png');
      if (fs.existsSync(logoPath)) {
        const imageId = workbook.addImage({
          filename: logoPath,
          extension: 'png',
        });
        resumenSheet.addImage(imageId, {
          tl: { col: 0, row: 0 },
          ext: { width: 120, height: 50 }
        });
      }
    } catch (error) {
      console.log('⚠️ No se pudo cargar el logo en resumen');
    }

    // Título (azul marino eléctrico)
    resumenSheet.mergeCells('D2:E3');
    const tituloResumen = resumenSheet.getCell('D2');
    tituloResumen.value = `Resumen de Inventario General\n${fechaActual}\nGrupo Basari ${paisNormalizado === 'mexico' ? 'México' : 'Colombia'}`;
    tituloResumen.font = { 
      bold: true, 
      italic: true, 
      size: 14, 
      color: { argb: 'FFFFFFFF' } 
    };
    tituloResumen.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0047AB' }  // Azul marino eléctrico
    };
    tituloResumen.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    tituloResumen.border = {
      top: { style: 'medium', color: { argb: 'FF0047AB' } },
      left: { style: 'medium', color: { argb: 'FF0047AB' } },
      bottom: { style: 'medium', color: { argb: 'FF0047AB' } },
      right: { style: 'medium', color: { argb: 'FF0047AB' } }
    };
    resumenSheet.getRow(2).height = 25;
    resumenSheet.getRow(3).height = 25;

    // Calcular estadísticas
    const totalProductos = productosConStock.length;
    const productosConStock0 = productosConStock.filter((p: any) => p.stockTotal === 0).length;
    const productosConStock0Neg = productosConStock.filter((p: any) => p.stockTotal < 0).length;
    const alertasRojas = productosConStock.filter((p: any) => p.stockTotal >= 1 && p.stockTotal <= 3).length;
    const alertasAmarillas = productosConStock.filter((p: any) => p.stockTotal >= 4 && p.stockTotal <= 50).length;
    const stockVerdes = productosConStock.filter((p: any) => p.stockTotal > 50).length;
    const stockTotalGeneral = productosConStock.reduce((sum: number, p: any) => sum + p.stockTotal, 0);
    
    // Producto con más stock
    const productoMasStock = productosConStock.reduce((max: any, p: any) => 
      p.stockTotal > max.stockTotal ? p : max, productosConStock[0]);
    
    // Producto con menos stock (excluyendo 0 y negativos)
    const productosConStockPositivo = productosConStock.filter((p: any) => p.stockTotal > 0);
    const productoMenosStock = productosConStockPositivo.length > 0 
      ? productosConStockPositivo.reduce((min: any, p: any) => 
          p.stockTotal < min.stockTotal ? p : min, productosConStockPositivo[0])
      : null;

    // Sección de estadísticas
    let resRow = 6;
    
    // Título de sección
    resumenSheet.getCell(`C${resRow}`).value = '📊 ESTADÍSTICAS GENERALES';
    resumenSheet.getCell(`C${resRow}`).font = { bold: true, size: 13, color: { argb: 'FF1e40af' } };
    resRow += 2;

    const estadisticas = [
      ['Total de productos activos:', totalProductos],
      ['Stock total general:', stockTotalGeneral],
      ['Productos en stock óptimo (>50):', stockVerdes],
      ['Alertas amarillas (4-50):', alertasAmarillas],
      ['Alertas rojas (1-3):', alertasRojas],
      ['Productos sin stock (0):', productosConStock0],
      ['Productos con stock negativo:', productosConStock0Neg]
    ];

    estadisticas.forEach(([label, value]) => {
      resumenSheet.getCell(`C${resRow}`).value = label;
      resumenSheet.getCell(`C${resRow}`).font = { bold: true };
      resumenSheet.getCell(`D${resRow}`).value = value;
      resumenSheet.getCell(`D${resRow}`).alignment = { horizontal: 'center' };
      resRow++;
    });

    // SKU con más stock
    resRow += 2;
    resumenSheet.getCell(`C${resRow}`).value = '🏆 PRODUCTO CON MÁS STOCK';
    resumenSheet.getCell(`C${resRow}`).font = { bold: true, size: 13, color: { argb: 'FF059669' } };
    resRow++;
    resumenSheet.getCell(`C${resRow}`).value = `SKU: ${productoMasStock.sku}`;
    resRow++;
    resumenSheet.getCell(`C${resRow}`).value = `Descripción: ${productoMasStock.descripcion}`;
    resRow++;
    resumenSheet.getCell(`C${resRow}`).value = 'Stock:';
    resumenSheet.getCell(`C${resRow}`).font = { bold: true };
    resumenSheet.getCell(`D${resRow}`).value = productoMasStock.stockTotal;
    const colorMasStock = getColorByStock(productoMasStock.stockTotal);
    resumenSheet.getCell(`D${resRow}`).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: colorMasStock.fill }
    };
    resumenSheet.getCell(`D${resRow}`).font = { bold: true, color: { argb: colorMasStock.fontColor } };
    resumenSheet.getCell(`D${resRow}`).alignment = { horizontal: 'center' };

    // SKU con menos stock
    if (productoMenosStock) {
      resRow += 2;
      resumenSheet.getCell(`C${resRow}`).value = '⚠️ PRODUCTO CON MENOS STOCK';
      resumenSheet.getCell(`C${resRow}`).font = { bold: true, size: 13, color: { argb: 'FFEF4444' } };
      resRow++;
      resumenSheet.getCell(`C${resRow}`).value = `SKU: ${productoMenosStock.sku}`;
      resRow++;
      resumenSheet.getCell(`C${resRow}`).value = `Descripción: ${productoMenosStock.descripcion}`;
      resRow++;
      resumenSheet.getCell(`C${resRow}`).value = 'Stock:';
      resumenSheet.getCell(`C${resRow}`).font = { bold: true };
      resumenSheet.getCell(`D${resRow}`).value = productoMenosStock.stockTotal;
      const colorMenosStock = getColorByStock(productoMenosStock.stockTotal);
      resumenSheet.getCell(`D${resRow}`).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: colorMenosStock.fill }
      };
      resumenSheet.getCell(`D${resRow}`).font = { bold: true, color: { argb: colorMenosStock.fontColor } };
      resumenSheet.getCell(`D${resRow}`).alignment = { horizontal: 'center' };
    }

    // 9. Generar buffer del Excel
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

/**
 * Generar reporte de inventario individual por ubicación en Excel
 */
export async function generateIndividualReport(
  pais: string,
  ubicacionId: number,
  tipoStock: 'todos' | 'sueltos' | 'cajas',
  cantidadMin?: number,
  cantidadMax?: number
): Promise<ApiResponse<Buffer>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    console.log(`📊 [REPORTS] Generando reporte individual para ubicación ${ubicacionId}...`);

    // 1. Obtener información de la ubicación
    const { data: ubicacion, error: errorUbicacion } = await db
      .from('ubicaciones')
      .select('*')
      .eq('id_ubicacion', ubicacionId)
      .single();

    if (errorUbicacion || !ubicacion) {
      throw new Error(`Ubicación ${ubicacionId} no encontrada`);
    }

    // 2. Obtener stock de esa ubicación
    let stockQuery = db
      .from('stock')
      .select('*')
      .eq('id_ubicacion', ubicacionId)
      .eq('tipo', 'general') // Solo stock general
      .gt('cantidad', 0);

    // Aplicar filtro de tipo de stock (sueltos / cajas)
    if (tipoStock === 'sueltos') {
      stockQuery = stockQuery.is('id_caja', null);
    } else if (tipoStock === 'cajas') {
      stockQuery = stockQuery.not('id_caja', 'is', null);
    }

    const { data: stockData, error: errorStock } = await stockQuery;

    if (errorStock) {
      throw new Error(`Error al obtener stock: ${errorStock.message}`);
    }

    if (!stockData || stockData.length === 0) {
      console.log('⚠️ [REPORTS] No hay stock en esta ubicación con los filtros aplicados');
    }

    console.log(`✅ [REPORTS] ${stockData?.length || 0} registros de stock obtenidos`);

    // 3. Aplicar filtro de rango de cantidad
    let stockFiltrado = stockData || [];
    if (cantidadMin !== undefined) {
      stockFiltrado = stockFiltrado.filter((s: any) => s.cantidad >= cantidadMin);
    }
    if (cantidadMax !== undefined) {
      stockFiltrado = stockFiltrado.filter((s: any) => s.cantidad <= cantidadMax);
    }

    console.log(`✅ [REPORTS] ${stockFiltrado.length} registros después de filtros de cantidad`);

    // 4. Obtener IDs únicos
    const productoIds = new Set(stockFiltrado.map((s: any) => s.id_producto));
    const cajaIds = new Set(stockFiltrado.map((s: any) => s.id_caja).filter(Boolean));

    // 5. Obtener datos relacionados
    const [productosData, cajasData] = await Promise.all([
      productoIds.size > 0 ? db.from('productos').select('*').in('id_producto', Array.from(productoIds)) : Promise.resolve({ data: [] }),
      cajaIds.size > 0 ? db.from('cajas').select('id_caja, codigo_caja').in('id_caja', Array.from(cajaIds)) : Promise.resolve({ data: [] })
    ]);

    // Obtener categorías, proveedores y marcas
    const productos = productosData.data || [];
    const categoriaIds = new Set(productos.map((p: any) => p.id_categoria).filter(Boolean));
    const proveedorIds = new Set(productos.map((p: any) => p.id_proveedor).filter(Boolean));
    const marcaIds = new Set(productos.map((p: any) => p.id_marca).filter(Boolean));

    const [categoriasData, proveedoresData, marcasData] = await Promise.all([
      categoriaIds.size > 0 ? db.from('categorias').select('id_categoria, nombre').in('id_categoria', Array.from(categoriaIds)) : Promise.resolve({ data: [] }),
      proveedorIds.size > 0 ? db.from('proveedores').select('id_proveedor, nombre').in('id_proveedor', Array.from(proveedorIds)) : Promise.resolve({ data: [] }),
      marcaIds.size > 0 ? db.from('marcas').select('id_marca, nombre').in('id_marca', Array.from(marcaIds)) : Promise.resolve({ data: [] })
    ]);

    // 6. Crear mapas
    const productosMap = new Map((productosData.data || []).map((p: any) => [p.id_producto, p]));
    const cajasMap = new Map((cajasData.data || []).map((c: any) => [c.id_caja, c.codigo_caja]));
    const categoriasMap = new Map((categoriasData.data || []).map((c: any) => [c.id_categoria, c.nombre]));
    const proveedoresMap = new Map((proveedoresData.data || []).map((p: any) => [p.id_proveedor, p.nombre]));
    const marcasMap = new Map((marcasData.data || []).map((m: any) => [m.id_marca, m.nombre]));

    // 7. Preparar datos para el Excel
    const datosReporte = stockFiltrado.map((stock: any) => {
      const producto = productosMap.get(stock.id_producto);
      const codigoCaja = stock.id_caja ? cajasMap.get(stock.id_caja) : null;
      
      return {
        sku: producto?.sku || 'N/A',
        ean: producto?.ean || '-',
        descripcion: producto?.descripcion || 'N/A',
        marca: marcasMap.get(producto?.id_marca) || producto?.marca || '-',
        modelo: producto?.modelo || '-',
        categoria: categoriasMap.get(producto?.id_categoria) || '-',
        proveedor: proveedoresMap.get(producto?.id_proveedor) || '-',
        cantidad: stock.cantidad,
        tipo: stock.id_caja ? 'Caja' : 'Suelto',
        codigo_caja: codigoCaja || '-',
        peso: producto?.peso || '-',
        dimensiones: producto?.dimensiones || '-'
      };
    });

    // 8. Crear Excel
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Inventario Individual');

    // Configurar columnas
    worksheet.columns = [
      { header: 'SKU', key: 'sku', width: 15 },
      { header: 'EAN', key: 'ean', width: 15 },
      { header: 'Descripción', key: 'descripcion', width: 40 },
      { header: 'Marca', key: 'marca', width: 20 },
      { header: 'Modelo', key: 'modelo', width: 20 },
      { header: 'Categoría', key: 'categoria', width: 20 },
      { header: 'Proveedor', key: 'proveedor', width: 20 },
      { header: 'Cantidad', key: 'cantidad', width: 12 },
      { header: 'Tipo', key: 'tipo', width: 12 },
      { header: 'Código Caja', key: 'codigo_caja', width: 20 },
      { header: 'Peso (kg)', key: 'peso', width: 12 },
      { header: 'Dimensiones', key: 'dimensiones', width: 20 }
    ];

    // Estilo del header
    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF059669' } // Verde
    };
    worksheet.getRow(1).height = 20;

    // Agregar datos
    datosReporte.forEach((item: any) => {
      worksheet.addRow(item);
      
      // Colorear fila según tipo
      const lastRow = worksheet.lastRow;
      if (item.tipo === 'Caja') {
        lastRow!.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFDBEAFE' } // Morado claro para cajas
        };
      }
    });

    // 9. Agregar hoja de resumen
    const resumenSheet = workbook.addWorksheet('Resumen');

    const totalPiezas = datosReporte.reduce((sum: number, item: any) => sum + item.cantidad, 0);
    const totalSueltos = datosReporte.filter((item: any) => item.tipo === 'Suelto').reduce((sum: number, item: any) => sum + item.cantidad, 0);
    const totalCajas = datosReporte.filter((item: any) => item.tipo === 'Caja').length;
    const totalPiezasEnCajas = datosReporte.filter((item: any) => item.tipo === 'Caja').reduce((sum: number, item: any) => sum + item.cantidad, 0);
    const totalProductosUnicos = new Set(datosReporte.map((item: any) => item.sku)).size;

    resumenSheet.addRow(['REPORTE DE INVENTARIO INDIVIDUAL POR UBICACIÓN']);
    resumenSheet.addRow([]);
    resumenSheet.addRow(['País:', paisNormalizado.toUpperCase()]);
    resumenSheet.addRow(['Ubicación:', ubicacion.nombre]);
    resumenSheet.addRow(['Tipo de filtro:', tipoStock === 'todos' ? 'Todos' : tipoStock === 'sueltos' ? 'Solo sueltos' : 'Solo cajas']);
    if (cantidadMin !== undefined || cantidadMax !== undefined) {
      resumenSheet.addRow(['Rango de cantidad:', `${cantidadMin || 'Sin mínimo'} - ${cantidadMax || 'Sin máximo'}`]);
    }
    resumenSheet.addRow(['Fecha de generación:', new Date().toLocaleString('es-MX')]);
    resumenSheet.addRow([]);
    resumenSheet.addRow(['📊 ESTADÍSTICAS']);
    resumenSheet.addRow(['Total de piezas:', totalPiezas]);
    resumenSheet.addRow(['Productos únicos:', totalProductosUnicos]);
    resumenSheet.addRow(['Piezas sueltas:', totalSueltos]);
    resumenSheet.addRow(['Total de cajas:', totalCajas]);
    resumenSheet.addRow(['Piezas en cajas:', totalPiezasEnCajas]);
    resumenSheet.addRow([]);

    // Estilos del resumen
    resumenSheet.getCell('A1').font = { bold: true, size: 16 };
    resumenSheet.getCell('A1').fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF059669' }
    };
    resumenSheet.getCell('A1').font = { color: { argb: 'FFFFFFFF' }, bold: true, size: 16 };
    resumenSheet.getCell('A9').font = { bold: true, size: 14, color: { argb: 'FF059669' } };

    // 10. Generar buffer
    const buffer = await workbook.xlsx.writeBuffer();

    console.log('✅ [REPORTS] Reporte individual generado exitosamente');

    return {
      success: true,
      message: 'Reporte de inventario individual generado exitosamente',
      data: buffer as Buffer
    };

  } catch (error) {
    console.error('❌ [REPORTS] Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al generar reporte de inventario individual',
      error: errorMessage
    };
  }
}

