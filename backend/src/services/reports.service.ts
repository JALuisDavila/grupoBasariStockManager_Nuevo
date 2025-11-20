import { supabase } from '../config/supabase.js';
import { getSupabaseClient, normalizarPais } from '../utils/db-selector.js';
import { getUsersDataMap } from '../utils/user-helper.js';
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
 * Genera un respaldo completo de la tabla de stock (detalle por fila)
 * Incluye: id_stock, id_producto, sku, descripción, ubicación, caja, tipo, cantidad, timestamps
 * Se usa como respaldo previo a operaciones masivas (ej. reset de stock en Colombia)
 */
export async function generateStockRawDumpReport(pais: string): Promise<ApiResponse<Buffer>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);

    console.log('📊 [REPORTS] Generando respaldo RAW de tabla stock...', { pais: paisNormalizado });

    // 1. Obtener todas las filas de stock del país
    const { data: stockData, error: stockError } = await db
      .from('stock')
      .select('id_stock, id_producto, id_ubicacion, id_caja, cantidad, tipo, created_at, updated_at');

    if (stockError) {
      console.error('❌ [REPORTS] Error al obtener stock:', stockError);
      return {
        success: false,
        message: 'Error al obtener datos de stock',
        error: stockError.message
      };
    }

    const filas = stockData || [];
    console.log(`✅ [REPORTS] Respaldo RAW: ${filas.length} filas de stock obtenidas para ${paisNormalizado}`);

    // 2. Obtener datos relacionados para mostrar información legible
    const productoIds = Array.from(new Set(filas.map((s: any) => s.id_producto).filter(Boolean)));
    const ubicacionIds = Array.from(new Set(filas.map((s: any) => s.id_ubicacion).filter(Boolean)));
    const cajaIds = Array.from(new Set(filas.map((s: any) => s.id_caja).filter(Boolean)));

    const [productosData, ubicacionesData, cajasData] = await Promise.all([
      productoIds.length > 0
        ? db
            .from('productos')
            .select('id_producto, sku, descripcion')
            .in('id_producto', productoIds as any)
        : Promise.resolve({ data: [] as any[] }),
      ubicacionIds.length > 0
        ? db
            .from('ubicaciones')
            .select('id_ubicacion, nombre')
            .in('id_ubicacion', ubicacionIds as any)
        : Promise.resolve({ data: [] as any[] }),
      cajaIds.length > 0
        ? db
            .from('cajas')
            .select('id_caja, codigo_caja')
            .in('id_caja', cajaIds as any)
        : Promise.resolve({ data: [] as any[] })
    ]);

    const productosMap = new Map((productosData.data || []).map((p: any) => [p.id_producto, p]));
    const ubicacionesMap = new Map((ubicacionesData.data || []).map((u: any) => [u.id_ubicacion, u.nombre]));
    const cajasMap = new Map((cajasData.data || []).map((c: any) => [c.id_caja, c.codigo_caja]));

    // 3. Crear archivo Excel sencillo (sin afectar otros reportes)
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Stock RAW');

    // Encabezados
    const headers = [
      'id_stock',
      'id_producto',
      'sku',
      'descripcion',
      'id_ubicacion',
      'ubicacion',
      'id_caja',
      'codigo_caja',
      'tipo',
      'cantidad',
      'created_at',
      'updated_at',
      'pais_respaldo'
    ];

    worksheet.addRow(headers);

    // Estilos básicos para headers
    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true };

    // Filas de datos
    for (const s of filas) {
      const prod = productosMap.get(s.id_producto);
      const ubicacionNombre = ubicacionesMap.get(s.id_ubicacion) || '';
      const codigoCaja = s.id_caja ? (cajasMap.get(s.id_caja) || '') : '';

      worksheet.addRow([
        s.id_stock,
        s.id_producto,
        prod?.sku || null,
        prod?.descripcion || null,
        s.id_ubicacion,
        ubicacionNombre,
        s.id_caja,
        codigoCaja,
        s.tipo,
        s.cantidad,
        s.created_at,
        s.updated_at,
        paisNormalizado
      ]);
    }

    // Ajustar anchos de columna básicos
    (worksheet.columns || []).forEach((col) => {
      const column: any = col;
      if (!column) return;

      let maxLength = 10;
      if (typeof column.eachCell === 'function') {
        column.eachCell({ includeEmpty: false }, (cell: any) => {
          const value = cell.value as string;
          if (value && value.toString().length > maxLength) {
            maxLength = value.toString().length;
          }
        });
      }

      column.width = Math.min(maxLength + 2, 40);
    });

    const buffer = (await workbook.xlsx.writeBuffer()) as unknown as Buffer;

    console.log('✅ [REPORTS] Respaldo RAW de stock generado correctamente');

    return {
      success: true,
      message: 'Reporte de respaldo de stock generado correctamente',
      data: buffer
    };
  } catch (error) {
    console.error('❌ [REPORTS] Error al generar reporte RAW de stock:', error);
    return {
      success: false,
      message: 'Error al generar el reporte de respaldo de stock',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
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

    // Configurar anchos de columnas (C más ancha para desplazar tabla)
    worksheet.getColumn('A').width = 2;
    worksheet.getColumn('B').width = 2;
    worksheet.getColumn('C').width = 15;  // Más ancha para desplazar contenido
    worksheet.getColumn('D').width = 15; // SKU
    worksheet.getColumn('E').width = 15; // EAN
    worksheet.getColumn('F').width = 35; // Descripción
    worksheet.getColumn('G').width = 25; // Descripción Corta
    worksheet.getColumn('H').width = 18; // Marca
    worksheet.getColumn('I').width = 18; // Modelo
    worksheet.getColumn('J').width = 20; // Categoría
    worksheet.getColumn('K').width = 22; // Proveedor Principal
    worksheet.getColumn('L').width = 30; // Proveedores
    worksheet.getColumn('M').width = 15; // Stock Total

    // Aumentar altura de las primeras filas para dar espacio al logo
    worksheet.getRow(1).height = 22;
    worksheet.getRow(2).height = 26;  // Ligeramente más alto para el título
    worksheet.getRow(3).height = 26;  // Ligeramente más alto para el título

    // 1. LOGO - Medidas exactas especificadas
    // Alto: 1.65 cm × 37.8 px/cm = 62.37 px ≈ 62 px
    // Ancho: 6.81 cm × 37.8 px/cm = 257.42 px ≈ 257 px
    try {
      const logoPath = join(__dirname, '..', '..', '..', 'frontend', 'src', 'assets', 'basari-logo.png');
      if (fs.existsSync(logoPath)) {
        const imageId = workbook.addImage({
          filename: logoPath,
          extension: 'png',
        });
        worksheet.addImage(imageId, {
          tl: { col: 0, row: 0 },  // A1
          ext: { width: 257, height: 62 },  // 6.81 cm x 1.65 cm
          editAs: 'oneCell'  // Mantener calidad de imagen
        });
      }
    } catch (error) {
      console.log('⚠️ No se pudo cargar el logo:', error);
    }

    // 2. TÍTULO - Combinar F2:L3 (más hacia la derecha para no chocar con logo)
    worksheet.mergeCells('F2:L3');
    const fechaActual = new Date().toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const tituloCell = worksheet.getCell('F2');
    tituloCell.value = `Reporte de Inventario General\n${fechaActual}\nGrupo Basari ${paisNormalizado === 'MEXICO' ? 'México' : 'Colombia'}`;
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

    // 3. HEADERS DE LA TABLA - Fila 6 desde columna D (verde oscuro)
    const headers = [
      { col: 'D', text: 'SKU' },
      { col: 'E', text: 'EAN' },
      { col: 'F', text: 'Descripción' },
      { col: 'G', text: 'Descripción Corta' },
      { col: 'H', text: 'Marca' },
      { col: 'I', text: 'Modelo' },
      { col: 'J', text: 'Categoría' },
      { col: 'K', text: 'Proveedor Principal' },
      { col: 'L', text: 'Proveedores' },
      { col: 'M', text: 'Stock Total' }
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
        top: { style: 'medium', color: { argb: 'FF000000' } },  // NEGRO
        left: { style: 'medium', color: { argb: 'FF000000' } },
        bottom: { style: 'medium', color: { argb: 'FF000000' } },
        right: { style: 'medium', color: { argb: 'FF000000' } }
      };
    });
    worksheet.getRow(6).height = 30;

    // ACTIVAR AUTOFILTROS en los headers
    worksheet.autoFilter = {
      from: 'D6',
      to: 'M6'
    };

    // 4. AGREGAR DATOS - Desde fila 7
    let currentRow = 7;
    productosConStock.forEach((producto: any) => {
      const row = worksheet.getRow(currentRow);
      
      // Llenar las celdas (ahora F es Descripción)
      row.getCell('D').value = producto.sku || '-';
      row.getCell('E').value = producto.ean || '-';
      row.getCell('F').value = producto.descripcion || '-';
      row.getCell('G').value = producto.descripcion_corta || '-';
      row.getCell('H').value = producto.marca_nombre;
      row.getCell('I').value = producto.modelo || '-';
      row.getCell('J').value = producto.categoria_nombre;
      row.getCell('K').value = producto.proveedor_principal_nombre;
      row.getCell('L').value = producto.proveedores_adicionales;
      row.getCell('M').value = producto.stockTotal;

      // Aplicar estilos a todas las celdas con bordes NEGROS bien marcados
      ['D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'].forEach(col => {
        const cell = row.getCell(col);
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
        cell.border = {
          top: { style: 'medium', color: { argb: 'FF000000' } },    // NEGRO
          left: { style: 'medium', color: { argb: 'FF000000' } },
          bottom: { style: 'medium', color: { argb: 'FF000000' } },
          right: { style: 'medium', color: { argb: 'FF000000' } }
        };
      });

      // Aplicar color según stock en la celda M (Stock Total)
      const stockCell = row.getCell('M');
      const colors = getColorByStock(producto.stockTotal);
      stockCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: colors.fill }
      };
      stockCell.font = { bold: true, color: { argb: colors.fontColor }, size: 11 };
      stockCell.alignment = { vertical: 'middle', horizontal: 'center' };
      stockCell.border = {
        top: { style: 'medium', color: { argb: 'FF000000' } },    // NEGRO
        left: { style: 'medium', color: { argb: 'FF000000' } },
        bottom: { style: 'medium', color: { argb: 'FF000000' } },
        right: { style: 'medium', color: { argb: 'FF000000' } }
      };

      row.height = 22;
      currentRow++;
    });

    // 5. CONFIGURAR IMPRESIÓN - Hoja Stock General
    worksheet.pageSetup = {
      paperSize: 9,  // A4
      orientation: 'landscape',  // Horizontal para tabla ancha
      fitToPage: true,
      fitToWidth: 1,  // Ajustar a 1 página de ancho
      fitToHeight: 0,  // Sin límite de altura (múltiples páginas si es necesario)
      margins: {
        left: 0.25,
        right: 0.25,
        top: 0.75,
        bottom: 0.75,
        header: 0.3,
        footer: 0.3
      },
      printArea: `A1:M${currentRow - 1}`,  // Área de impresión
      printTitlesRow: '6:6'  // Repetir encabezados en cada página
    };

    // 6. HOJA DE RESUMEN PROFESIONAL
    const resumenSheet = workbook.addWorksheet('Resumen');
    
    // Desactivar líneas de cuadrícula
    resumenSheet.views = [{ showGridLines: false }];

    // Configurar anchos (C más ancha para desplazar contenido)
    resumenSheet.getColumn('A').width = 2;
    resumenSheet.getColumn('B').width = 2;
    resumenSheet.getColumn('C').width = 15;  // Más ancha para desplazar contenido
    resumenSheet.getColumn('D').width = 30;
    resumenSheet.getColumn('E').width = 20;
    resumenSheet.getColumn('F').width = 20;

    // Aumentar altura de las primeras filas para dar espacio al logo
    resumenSheet.getRow(1).height = 22;
    resumenSheet.getRow(2).height = 26;  // Ligeramente más alto para el título
    resumenSheet.getRow(3).height = 26;  // Ligeramente más alto para el título

    // Logo - Medidas exactas especificadas
    // Alto: 1.65 cm × 37.8 px/cm = 62.37 px ≈ 62 px
    // Ancho: 6.81 cm × 37.8 px/cm = 257.42 px ≈ 257 px
    try {
      const logoPath = join(__dirname, '..', '..', '..', 'frontend', 'src', 'assets', 'basari-logo.png');
      if (fs.existsSync(logoPath)) {
        const imageId = workbook.addImage({
          filename: logoPath,
          extension: 'png',
        });
        resumenSheet.addImage(imageId, {
          tl: { col: 0, row: 0 },
          ext: { width: 257, height: 62 },  // 6.81 cm x 1.65 cm
          editAs: 'oneCell'  // Mantener calidad de imagen
        });
      }
    } catch (error) {
      console.log('⚠️ No se pudo cargar el logo en resumen');
    }

    // Título (azul marino eléctrico) - Más hacia la derecha
    resumenSheet.mergeCells('F2:H3');
    const tituloResumen = resumenSheet.getCell('F2');
    tituloResumen.value = `Resumen de Inventario General\n${fechaActual}\nGrupo Basari ${paisNormalizado === 'MEXICO' ? 'México' : 'Colombia'}`;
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

    // Sección de estadísticas (desplazadas a columna D)
    let resRow = 6;
    
    // Título de sección
    resumenSheet.getCell(`D${resRow}`).value = '📊 ESTADÍSTICAS GENERALES';
    resumenSheet.getCell(`D${resRow}`).font = { bold: true, size: 13, color: { argb: 'FF1e40af' } };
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
      const labelCell = resumenSheet.getCell(`D${resRow}`);
      labelCell.value = label;
      labelCell.font = { bold: true };
      labelCell.border = {
        top: { style: 'medium', color: { argb: 'FF000000' } },    // NEGRO
        left: { style: 'medium', color: { argb: 'FF000000' } },
        bottom: { style: 'medium', color: { argb: 'FF000000' } },
        right: { style: 'medium', color: { argb: 'FF000000' } }
      };
      
      const valueCell = resumenSheet.getCell(`E${resRow}`);
      valueCell.value = value;
      valueCell.alignment = { horizontal: 'center' };
      valueCell.border = {
        top: { style: 'medium', color: { argb: 'FF000000' } },    // NEGRO
        left: { style: 'medium', color: { argb: 'FF000000' } },
        bottom: { style: 'medium', color: { argb: 'FF000000' } },
        right: { style: 'medium', color: { argb: 'FF000000' } }
      };
      
      resRow++;
    });

    // SKU con más stock
    resRow += 2;
    resumenSheet.getCell(`D${resRow}`).value = '🏆 PRODUCTO CON MÁS STOCK';
    resumenSheet.getCell(`D${resRow}`).font = { bold: true, size: 13, color: { argb: 'FF059669' } };
    resRow++;
    
    const skuMasCell = resumenSheet.getCell(`D${resRow}`);
    skuMasCell.value = `SKU: ${productoMasStock.sku}`;
    skuMasCell.border = {
      top: { style: 'medium', color: { argb: 'FF000000' } },    // NEGRO
      left: { style: 'medium', color: { argb: 'FF000000' } },
      bottom: { style: 'medium', color: { argb: 'FF000000' } },
      right: { style: 'medium', color: { argb: 'FF000000' } }
    };
    resRow++;
    
    const descMasCell = resumenSheet.getCell(`D${resRow}`);
    descMasCell.value = `Descripción: ${productoMasStock.descripcion}`;
    descMasCell.border = {
      top: { style: 'medium', color: { argb: 'FF000000' } },    // NEGRO
      left: { style: 'medium', color: { argb: 'FF000000' } },
      bottom: { style: 'medium', color: { argb: 'FF000000' } },
      right: { style: 'medium', color: { argb: 'FF000000' } }
    };
    resRow++;
    
    const stockLabelMas = resumenSheet.getCell(`D${resRow}`);
    stockLabelMas.value = 'Stock:';
    stockLabelMas.font = { bold: true };
    stockLabelMas.border = {
      top: { style: 'medium', color: { argb: 'FF000000' } },    // NEGRO
      left: { style: 'medium', color: { argb: 'FF000000' } },
      bottom: { style: 'medium', color: { argb: 'FF000000' } },
      right: { style: 'medium', color: { argb: 'FF000000' } }
    };
    
    const stockValueMas = resumenSheet.getCell(`E${resRow}`);
    stockValueMas.value = productoMasStock.stockTotal;
    const colorMasStock = getColorByStock(productoMasStock.stockTotal);
    stockValueMas.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: colorMasStock.fill }
    };
    stockValueMas.font = { bold: true, color: { argb: colorMasStock.fontColor } };
    stockValueMas.alignment = { horizontal: 'center' };
    stockValueMas.border = {
      top: { style: 'medium', color: { argb: 'FF000000' } },    // NEGRO
      left: { style: 'medium', color: { argb: 'FF000000' } },
      bottom: { style: 'medium', color: { argb: 'FF000000' } },
      right: { style: 'medium', color: { argb: 'FF000000' } }
    };

    // SKU con menos stock
    if (productoMenosStock) {
      resRow += 2;
      resumenSheet.getCell(`D${resRow}`).value = '⚠️ PRODUCTO CON MENOS STOCK';
      resumenSheet.getCell(`D${resRow}`).font = { bold: true, size: 13, color: { argb: 'FFEF4444' } };
      resRow++;
      
      const skuMenosCell = resumenSheet.getCell(`D${resRow}`);
      skuMenosCell.value = `SKU: ${productoMenosStock.sku}`;
      skuMenosCell.border = {
        top: { style: 'medium', color: { argb: 'FF000000' } },    // NEGRO
        left: { style: 'medium', color: { argb: 'FF000000' } },
        bottom: { style: 'medium', color: { argb: 'FF000000' } },
        right: { style: 'medium', color: { argb: 'FF000000' } }
      };
      resRow++;
      
      const descMenosCell = resumenSheet.getCell(`D${resRow}`);
      descMenosCell.value = `Descripción: ${productoMenosStock.descripcion}`;
      descMenosCell.border = {
        top: { style: 'medium', color: { argb: 'FF000000' } },    // NEGRO
        left: { style: 'medium', color: { argb: 'FF000000' } },
        bottom: { style: 'medium', color: { argb: 'FF000000' } },
        right: { style: 'medium', color: { argb: 'FF000000' } }
      };
      resRow++;
      
      const stockLabelMenos = resumenSheet.getCell(`D${resRow}`);
      stockLabelMenos.value = 'Stock:';
      stockLabelMenos.font = { bold: true };
      stockLabelMenos.border = {
        top: { style: 'medium', color: { argb: 'FF000000' } },    // NEGRO
        left: { style: 'medium', color: { argb: 'FF000000' } },
        bottom: { style: 'medium', color: { argb: 'FF000000' } },
        right: { style: 'medium', color: { argb: 'FF000000' } }
      };
      
      const stockValueMenos = resumenSheet.getCell(`E${resRow}`);
      stockValueMenos.value = productoMenosStock.stockTotal;
      const colorMenosStock = getColorByStock(productoMenosStock.stockTotal);
      stockValueMenos.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: colorMenosStock.fill }
      };
      stockValueMenos.font = { bold: true, color: { argb: colorMenosStock.fontColor } };
      stockValueMenos.alignment = { horizontal: 'center' };
      stockValueMenos.border = {
        top: { style: 'medium', color: { argb: 'FF000000' } },    // NEGRO
        left: { style: 'medium', color: { argb: 'FF000000' } },
        bottom: { style: 'medium', color: { argb: 'FF000000' } },
        right: { style: 'medium', color: { argb: 'FF000000' } }
      };
    }

    // 8. CONFIGURAR IMPRESIÓN - Hoja Resumen
    resumenSheet.pageSetup = {
      paperSize: 9,  // A4
      orientation: 'portrait',  // Vertical para resumen
      fitToPage: true,
      fitToWidth: 1,  // Ajustar a 1 página de ancho
      fitToHeight: 1,  // Ajustar a 1 página de alto
      margins: {
        left: 0.5,
        right: 0.5,
        top: 0.75,
        bottom: 0.75,
        header: 0.3,
        footer: 0.3
      },
      printArea: `A1:F${resRow}`  // Área de impresión
    };

    // 9. Generar buffer del Excel
    const buffer = await workbook.xlsx.writeBuffer();

    console.log('✅ [REPORTS] Excel generado exitosamente');

    return {
      success: true,
      message: 'Reporte de stock generado exitosamente',
      data: buffer as any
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
): Promise<ApiResponse<Buffer> & { nombreUbicacion?: string; paisCapitalizado?: string }> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const paisCapitalizado = paisNormalizado === 'MEXICO' ? 'México' : 'Colombia';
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

    // 7. Preparar datos separados para cajas y sueltos
    const datosCajas = stockFiltrado
      .filter((stock: any) => stock.id_caja)
      .map((stock: any) => {
        const producto = productosMap.get(stock.id_producto);
        const codigoCaja = cajasMap.get(stock.id_caja);
        
        return {
          sku: producto?.sku || 'N/A',
          ean: producto?.ean || '-',
          descripcion: producto?.descripcion || 'N/A',
          modelo: producto?.modelo || '-',
          marca: marcasMap.get(producto?.id_marca) || producto?.marca || '-',
          codigo_caja: codigoCaja || '-',
          cantidad: stock.cantidad
        };
      });

    const datosSueltos = stockFiltrado
      .filter((stock: any) => !stock.id_caja)
      .map((stock: any) => {
        const producto = productosMap.get(stock.id_producto);
        
        return {
          sku: producto?.sku || 'N/A',
          ean: producto?.ean || '-',
          descripcion: producto?.descripcion || 'N/A',
          modelo: producto?.modelo || '-',
          marca: marcasMap.get(producto?.id_marca) || producto?.marca || '-',
          cantidad: stock.cantidad
        };
      });

    // 8. Crear Excel con diseño profesional
    const workbook = new ExcelJS.Workbook();
    const nombreHoja = `Stock ${ubicacion.nombre}`;
    const worksheet = workbook.addWorksheet(nombreHoja);

    // Desactivar líneas de cuadrícula
    worksheet.views = [{
      showGridLines: false
    }];

    // Configurar anchos de columnas
    worksheet.getColumn('A').width = 2;
    worksheet.getColumn('B').width = 2;
    worksheet.getColumn('C').width = 15;  // Espacio para logo
    worksheet.getColumn('D').width = 15;  // SKU
    worksheet.getColumn('E').width = 15;  // EAN
    worksheet.getColumn('F').width = 35;  // Descripción
    worksheet.getColumn('G').width = 18;  // Modelo
    worksheet.getColumn('H').width = 18;  // Marca
    worksheet.getColumn('I').width = 20;  // Num Caja o Cantidad
    worksheet.getColumn('J').width = 15;  // Cantidad

    // Aumentar altura de las primeras filas
    worksheet.getRow(1).height = 22;
    worksheet.getRow(2).height = 26;
    worksheet.getRow(3).height = 26;

    // 1. LOGO - Mismas medidas que Stock General
    try {
      const logoPath = join(__dirname, '..', '..', '..', 'frontend', 'src', 'assets', 'basari-logo.png');
      if (fs.existsSync(logoPath)) {
        const imageId = workbook.addImage({
          filename: logoPath,
          extension: 'png',
        });
        worksheet.addImage(imageId, {
          tl: { col: 0, row: 0 },  // A1
          ext: { width: 257, height: 62 },  // 6.81 cm x 1.65 cm
          editAs: 'oneCell'
        });
      }
    } catch (error) {
      console.log('⚠️ No se pudo cargar el logo:', error);
    }

    // 2. TÍTULO - VERDE OSCURO
    worksheet.mergeCells('F2:J3');
    const fechaActual = new Date().toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const tituloCell = worksheet.getCell('F2');
    tituloCell.value = `Reporte de Stock de la ${ubicacion.nombre}\n${fechaActual}\nGrupo Basari ${paisCapitalizado}`;
    tituloCell.font = { 
      bold: true, 
      italic: true, 
      size: 14, 
      color: { argb: 'FFFFFFFF' }  // Blanco
    };
    tituloCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF065F46' }  // VERDE OSCURO
    };
    tituloCell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    tituloCell.border = {
      top: { style: 'medium', color: { argb: 'FF065F46' } },
      left: { style: 'medium', color: { argb: 'FF065F46' } },
      bottom: { style: 'medium', color: { argb: 'FF065F46' } },
      right: { style: 'medium', color: { argb: 'FF065F46' } }
    };

    let currentRow = 6;

    // 3. TABLA DE CAJAS (si hay)
    if (datosCajas.length > 0 || tipoStock === 'todos' || tipoStock === 'cajas') {
      // Subtítulo de sección
      worksheet.mergeCells(`D${currentRow}:J${currentRow}`);
      const seccionCajas = worksheet.getCell(`D${currentRow}`);
      seccionCajas.value = '📦 CAJAS';
      seccionCajas.font = { bold: true, size: 12, color: { argb: 'FF065F46' } };
      seccionCajas.alignment = { vertical: 'middle', horizontal: 'left' };
      currentRow += 2;

      // Headers de CAJAS - AMARILLO con letras NEGRAS
      const headersCajas = [
        { col: 'D', text: 'SKU' },
        { col: 'E', text: 'EAN' },
        { col: 'F', text: 'Descripción' },
        { col: 'G', text: 'Modelo' },
        { col: 'H', text: 'Marca' },
        { col: 'I', text: 'Num Caja' },
        { col: 'J', text: 'Cantidad' }
      ];

      headersCajas.forEach(({ col, text }) => {
        const cell = worksheet.getCell(`${col}${currentRow}`);
        cell.value = text;
        cell.font = { bold: true, color: { argb: 'FF000000' }, size: 11 };  // NEGRO
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFFDE047' }  // AMARILLO
        };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        cell.border = {
          top: { style: 'medium', color: { argb: 'FF000000' } },
          left: { style: 'medium', color: { argb: 'FF000000' } },
          bottom: { style: 'medium', color: { argb: 'FF000000' } },
          right: { style: 'medium', color: { argb: 'FF000000' } }
        };
      });
      worksheet.getRow(currentRow).height = 25;
      currentRow++;

      // Datos de CAJAS
      datosCajas.forEach((caja: any) => {
        const row = worksheet.getRow(currentRow);
        row.getCell('D').value = caja.sku;
        row.getCell('E').value = caja.ean;
        row.getCell('F').value = caja.descripcion;
        row.getCell('G').value = caja.modelo;
        row.getCell('H').value = caja.marca;
        row.getCell('I').value = caja.codigo_caja;
        row.getCell('J').value = caja.cantidad;

        // Aplicar bordes negros
        ['D', 'E', 'F', 'G', 'H', 'I', 'J'].forEach(col => {
          const cell = row.getCell(col);
          cell.alignment = { vertical: 'middle', horizontal: 'left' };
          cell.border = {
            top: { style: 'medium', color: { argb: 'FF000000' } },
            left: { style: 'medium', color: { argb: 'FF000000' } },
            bottom: { style: 'medium', color: { argb: 'FF000000' } },
            right: { style: 'medium', color: { argb: 'FF000000' } }
          };
        });

        row.height = 20;
        currentRow++;
      });

      currentRow += 2;  // Espacio entre tablas
    }

    // 4. TABLA DE SUELTOS (si hay)
    if (datosSueltos.length > 0 || tipoStock === 'todos' || tipoStock === 'sueltos') {
      // Subtítulo de sección
      worksheet.mergeCells(`D${currentRow}:J${currentRow}`);
      const seccionSueltos = worksheet.getCell(`D${currentRow}`);
      seccionSueltos.value = '📋 SUELTOS';
      seccionSueltos.font = { bold: true, size: 12, color: { argb: 'FF065F46' } };
      seccionSueltos.alignment = { vertical: 'middle', horizontal: 'left' };
      currentRow += 2;

      // Headers de SUELTOS - AMARILLO con letras NEGRAS
      const headersSueltos = [
        { col: 'D', text: 'SKU' },
        { col: 'E', text: 'EAN' },
        { col: 'F', text: 'Descripción' },
        { col: 'G', text: 'Modelo' },
        { col: 'H', text: 'Marca' },
        { col: 'I', text: 'Cantidad' }
      ];

      headersSueltos.forEach(({ col, text }) => {
        const cell = worksheet.getCell(`${col}${currentRow}`);
        cell.value = text;
        cell.font = { bold: true, color: { argb: 'FF000000' }, size: 11 };  // NEGRO
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFFDE047' }  // AMARILLO
        };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        cell.border = {
          top: { style: 'medium', color: { argb: 'FF000000' } },
          left: { style: 'medium', color: { argb: 'FF000000' } },
          bottom: { style: 'medium', color: { argb: 'FF000000' } },
          right: { style: 'medium', color: { argb: 'FF000000' } }
        };
      });
      worksheet.getRow(currentRow).height = 25;
      currentRow++;

      // Datos de SUELTOS
      datosSueltos.forEach((suelto: any) => {
        const row = worksheet.getRow(currentRow);
        row.getCell('D').value = suelto.sku;
        row.getCell('E').value = suelto.ean;
        row.getCell('F').value = suelto.descripcion;
        row.getCell('G').value = suelto.modelo;
        row.getCell('H').value = suelto.marca;
        row.getCell('I').value = suelto.cantidad;

        // Aplicar bordes negros
        ['D', 'E', 'F', 'G', 'H', 'I'].forEach(col => {
          const cell = row.getCell(col);
          cell.alignment = { vertical: 'middle', horizontal: 'left' };
          cell.border = {
            top: { style: 'medium', color: { argb: 'FF000000' } },
            left: { style: 'medium', color: { argb: 'FF000000' } },
            bottom: { style: 'medium', color: { argb: 'FF000000' } },
            right: { style: 'medium', color: { argb: 'FF000000' } }
          };
        });

        row.height = 20;
        currentRow++;
      });
    }

    // 5. CONFIGURAR IMPRESIÓN
    worksheet.pageSetup = {
      paperSize: 9,  // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.25,
        right: 0.25,
        top: 0.75,
        bottom: 0.75,
        header: 0.3,
        footer: 0.3
      }
    };

    // 7. HOJA DE RESUMEN PROFESIONAL
    const resumenSheet = workbook.addWorksheet('Resumen');
    resumenSheet.views = [{ showGridLines: false }];

    // Configurar anchos
    resumenSheet.getColumn('A').width = 2;
    resumenSheet.getColumn('B').width = 2;
    resumenSheet.getColumn('C').width = 15;
    resumenSheet.getColumn('D').width = 30;
    resumenSheet.getColumn('E').width = 20;

    // Altura de filas
    resumenSheet.getRow(1).height = 22;
    resumenSheet.getRow(2).height = 26;
    resumenSheet.getRow(3).height = 26;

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
          ext: { width: 257, height: 62 },
          editAs: 'oneCell'
        });
      }
    } catch (error) {
      console.log('⚠️ No se pudo cargar el logo en resumen');
    }

    // Título VERDE OSCURO
    resumenSheet.mergeCells('F2:H3');
    const tituloResumen = resumenSheet.getCell('F2');
    tituloResumen.value = `Resumen de Stock\n${ubicacion.nombre}\n${fechaActual}`;
    tituloResumen.font = { 
      bold: true, 
      italic: true, 
      size: 14, 
      color: { argb: 'FFFFFFFF' } 
    };
    tituloResumen.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF065F46' }  // VERDE OSCURO
    };
    tituloResumen.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    tituloResumen.border = {
      top: { style: 'medium', color: { argb: 'FF065F46' } },
      left: { style: 'medium', color: { argb: 'FF065F46' } },
      bottom: { style: 'medium', color: { argb: 'FF065F46' } },
      right: { style: 'medium', color: { argb: 'FF065F46' } }
    };

    // Calcular estadísticas
    const totalPiezasSueltas = datosSueltos.reduce((sum: number, item: any) => sum + item.cantidad, 0);
    const totalPiezasEnCajas = datosCajas.reduce((sum: number, item: any) => sum + item.cantidad, 0);
    const totalPiezas = totalPiezasSueltas + totalPiezasEnCajas;
    const totalCajas = datosCajas.length;
    const productosUnicosSueltos = new Set(datosSueltos.map((item: any) => item.sku)).size;
    const productosUnicosCajas = new Set(datosCajas.map((item: any) => item.sku)).size;
    const totalProductosUnicos = new Set([...datosSueltos.map((item: any) => item.sku), ...datosCajas.map((item: any) => item.sku)]).size;

    // Top 5 productos
    const todosProductos = [...datosCajas, ...datosSueltos];
    const productosPorSKU = new Map<string, number>();
    todosProductos.forEach((item: any) => {
      const actual = productosPorSKU.get(item.sku) || 0;
      productosPorSKU.set(item.sku, actual + item.cantidad);
    });
    const top5 = Array.from(productosPorSKU.entries())
      .map(([sku, cantidad]) => ({ sku, cantidad }))
      .sort((a, b) => b.cantidad - a.cantidad)
      .slice(0, 5);

    let resRow = 6;

    // ESTADÍSTICAS GENERALES
    resumenSheet.getCell(`D${resRow}`).value = '📊 ESTADÍSTICAS GENERALES';
    resumenSheet.getCell(`D${resRow}`).font = { bold: true, size: 13, color: { argb: 'FF065F46' } };
    resRow += 2;

    const estadisticas = [
      ['Total de piezas:', totalPiezas],
      ['Productos únicos:', totalProductosUnicos]
    ];

    estadisticas.forEach(([label, value]) => {
      const labelCell = resumenSheet.getCell(`D${resRow}`);
      labelCell.value = label;
      labelCell.font = { bold: true };
      labelCell.border = {
        top: { style: 'medium', color: { argb: 'FF000000' } },
        left: { style: 'medium', color: { argb: 'FF000000' } },
        bottom: { style: 'medium', color: { argb: 'FF000000' } },
        right: { style: 'medium', color: { argb: 'FF000000' } }
      };
      
      const valueCell = resumenSheet.getCell(`E${resRow}`);
      valueCell.value = value;
      valueCell.alignment = { horizontal: 'center' };
      valueCell.border = {
        top: { style: 'medium', color: { argb: 'FF000000' } },
        left: { style: 'medium', color: { argb: 'FF000000' } },
        bottom: { style: 'medium', color: { argb: 'FF000000' } },
        right: { style: 'medium', color: { argb: 'FF000000' } }
      };
      resRow++;
    });

    // SECCIÓN DE CAJAS
    resRow += 2;
    resumenSheet.getCell(`D${resRow}`).value = '📦 CAJAS';
    resumenSheet.getCell(`D${resRow}`).font = { bold: true, size: 13, color: { argb: 'FF065F46' } };
    resRow += 2;

    const estatCajas = [
      ['Total de cajas:', totalCajas],
      ['Piezas en cajas:', totalPiezasEnCajas],
      ['Productos únicos en cajas:', productosUnicosCajas]
    ];

    estatCajas.forEach(([label, value]) => {
      const labelCell = resumenSheet.getCell(`D${resRow}`);
      labelCell.value = label;
      labelCell.font = { bold: true };
      labelCell.border = {
        top: { style: 'medium', color: { argb: 'FF000000' } },
        left: { style: 'medium', color: { argb: 'FF000000' } },
        bottom: { style: 'medium', color: { argb: 'FF000000' } },
        right: { style: 'medium', color: { argb: 'FF000000' } }
      };
      
      const valueCell = resumenSheet.getCell(`E${resRow}`);
      valueCell.value = value;
      valueCell.alignment = { horizontal: 'center' };
      valueCell.border = {
        top: { style: 'medium', color: { argb: 'FF000000' } },
        left: { style: 'medium', color: { argb: 'FF000000' } },
        bottom: { style: 'medium', color: { argb: 'FF000000' } },
        right: { style: 'medium', color: { argb: 'FF000000' } }
      };
      resRow++;
    });

    // SECCIÓN DE SUELTOS
    resRow += 2;
    resumenSheet.getCell(`D${resRow}`).value = '📋 SUELTOS';
    resumenSheet.getCell(`D${resRow}`).font = { bold: true, size: 13, color: { argb: 'FF065F46' } };
    resRow += 2;

    const estatSueltos = [
      ['Piezas sueltas:', totalPiezasSueltas],
      ['Productos únicos sueltos:', productosUnicosSueltos]
    ];

    estatSueltos.forEach(([label, value]) => {
      const labelCell = resumenSheet.getCell(`D${resRow}`);
      labelCell.value = label;
      labelCell.font = { bold: true };
      labelCell.border = {
        top: { style: 'medium', color: { argb: 'FF000000' } },
        left: { style: 'medium', color: { argb: 'FF000000' } },
        bottom: { style: 'medium', color: { argb: 'FF000000' } },
        right: { style: 'medium', color: { argb: 'FF000000' } }
      };
      
      const valueCell = resumenSheet.getCell(`E${resRow}`);
      valueCell.value = value;
      valueCell.alignment = { horizontal: 'center' };
      valueCell.border = {
        top: { style: 'medium', color: { argb: 'FF000000' } },
        left: { style: 'medium', color: { argb: 'FF000000' } },
        bottom: { style: 'medium', color: { argb: 'FF000000' } },
        right: { style: 'medium', color: { argb: 'FF000000' } }
      };
      resRow++;
    });

    // TOP 5 PRODUCTOS
    if (top5.length > 0) {
      resRow += 2;
      resumenSheet.getCell(`D${resRow}`).value = '🏆 TOP 5 PRODUCTOS CON MÁS STOCK';
      resumenSheet.getCell(`D${resRow}`).font = { bold: true, size: 13, color: { argb: 'FFEF4444' } };
      resRow += 2;

      top5.forEach((producto, index) => {
        const labelCell = resumenSheet.getCell(`D${resRow}`);
        labelCell.value = `${index + 1}. ${producto.sku}`;
        labelCell.font = { bold: true };
        labelCell.border = {
          top: { style: 'medium', color: { argb: 'FF000000' } },
          left: { style: 'medium', color: { argb: 'FF000000' } },
          bottom: { style: 'medium', color: { argb: 'FF000000' } },
          right: { style: 'medium', color: { argb: 'FF000000' } }
        };
        
        const valueCell = resumenSheet.getCell(`E${resRow}`);
        valueCell.value = producto.cantidad;
        valueCell.alignment = { horizontal: 'center' };
        valueCell.font = { bold: true };
        valueCell.border = {
          top: { style: 'medium', color: { argb: 'FF000000' } },
          left: { style: 'medium', color: { argb: 'FF000000' } },
          bottom: { style: 'medium', color: { argb: 'FF000000' } },
          right: { style: 'medium', color: { argb: 'FF000000' } }
        };
        resRow++;
      });
    }

    // Configuración de impresión
    resumenSheet.pageSetup = {
      paperSize: 9,
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      margins: {
        left: 0.5,
        right: 0.5,
        top: 0.75,
        bottom: 0.75,
        header: 0.3,
        footer: 0.3
      }
    };

    // 8. Generar buffer
    const buffer = await workbook.xlsx.writeBuffer();

    console.log('✅ [REPORTS] Reporte individual generado exitosamente');

    return {
      success: true,
      message: 'Reporte de inventario individual generado exitosamente',
      data: buffer as any,
      nombreUbicacion: ubicacion.nombre,
      paisCapitalizado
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

// ==========================================
// REPORTE DE MOVIMIENTOS
// ==========================================

/**
 * Generar reporte completo de movimientos en Excel
 * Incluye: Movimientos Externos, Internos/Ajustes y Resumen
 */
export async function generateMovementsReport(
  pais: string,
  fechaInicio?: string,
  fechaFin?: string,
  numeroEnvioFull?: string,
  incluirExternos: boolean = true,
  incluirInternos: boolean = true,
  incluirAjustes: boolean = true
): Promise<ApiResponse<{ buffer: Buffer; filename: string; paisCapitalizado: string }>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    console.log('📊 [REPORTS] Generando reporte de movimientos...');
    console.log('📅 [REPORTS] Rango:', fechaInicio, '-', fechaFin);
    console.log('🔍 [REPORTS] Número envío:', numeroEnvioFull || 'Todos');
    console.log('📋 [REPORTS] Incluir externos:', incluirExternos);
    console.log('📋 [REPORTS] Incluir internos:', incluirInternos);
    console.log('📋 [REPORTS] Incluir ajustes:', incluirAjustes);

    // 1. Obtener movimientos aprobados
    let query = db
      .from('movimientos')
      .select('*')
      .eq('estado', 'aprobado')
      .order('fecha_creacion', { ascending: false });

    if (fechaInicio) {
      query = query.gte('fecha_creacion', fechaInicio);
    }
    if (fechaFin) {
      query = query.lte('fecha_creacion', fechaFin);
    }
    if (numeroEnvioFull) {
      query = query.eq('numero_envio_full', numeroEnvioFull);
    }

    const { data: movimientosBrutos, error } = await query;

    if (error) {
      throw new Error(`Error al obtener movimientos: ${error.message}`);
    }

    if (!movimientosBrutos || movimientosBrutos.length === 0) {
      return {
        success: false,
        message: 'No hay movimientos aprobados con los filtros seleccionados',
        error: 'NO_DATA'
      };
    }

    // 2. Filtrar por tipo según configuración
    let movimientos = movimientosBrutos;

    if (!incluirExternos || !incluirInternos || !incluirAjustes) {
      movimientos = movimientosBrutos.filter((mov: any) => {
        const tiposExternos = ['ingreso_mercancia', 'ingreso_china', 'ingreso_mexico_col', 'compra_nacional', 
                               'ventas', 'salida_mexico', 'devolucion', 'salida_full', 'retiro_full', 
                               'salida_consigna', 'salida_consigna_bw'];
        const esExterno = tiposExternos.includes(mov.tipo_movimiento);
        const esInterno = mov.tipo_movimiento === 'traslado_bodegas';
        const esAjuste = mov.tipo_movimiento === 'ajuste';

        if (esExterno && !incluirExternos) return false;
        if (esInterno && !incluirInternos) return false;
        if (esAjuste && !incluirAjustes) return false;

        return true;
      });

      if (movimientos.length === 0) {
        return {
          success: false,
          message: 'No hay movimientos que coincidan con los filtros seleccionados',
          error: 'NO_DATA'
        };
      }
    }

    console.log(`✅ [REPORTS] ${movimientos.length} movimientos filtrados obtenidos`);

    // 3. Obtener IDs únicos
    const productIds = new Set<number>();
    const ubicacionIds = new Set<number>();
    const cajaIds = new Set<number>();
    const proveedorIds = new Set<number>();
    const canalIds = new Set<number>();
    const userIds = new Set<string>();

    movimientos.forEach((mov: any) => {
      if (mov.id_producto) productIds.add(mov.id_producto);
      if (mov.id_ubicacion_origen) ubicacionIds.add(mov.id_ubicacion_origen);
      if (mov.id_ubicacion_destino) ubicacionIds.add(mov.id_ubicacion_destino);
      if (mov.id_caja_origen) cajaIds.add(mov.id_caja_origen);
      if (mov.id_caja_destino) cajaIds.add(mov.id_caja_destino);
      if (mov.id_proveedor) proveedorIds.add(mov.id_proveedor);
      if (mov.id_canal) canalIds.add(mov.id_canal);
      if (mov.creado_por) userIds.add(mov.creado_por);
      if (mov.aprobado_por) userIds.add(mov.aprobado_por);
    });

    // 3. Obtener datos relacionados
    const [productosData, marcasData, ubicacionesData, cajasData, proveedoresData, canalesData, usuariosData, stockData] = await Promise.all([
      productIds.size > 0 ? db.from('productos').select('id_producto, sku, ean, descripcion, modelo, id_marca').in('id_producto', Array.from(productIds)) : Promise.resolve({ data: [] }),
      db.from('marcas').select('id_marca, nombre'),
      ubicacionIds.size > 0 ? db.from('ubicaciones').select('id_ubicacion, nombre').in('id_ubicacion', Array.from(ubicacionIds)) : Promise.resolve({ data: [] }),
      cajaIds.size > 0 ? db.from('cajas').select('id_caja, codigo_caja').in('id_caja', Array.from(cajaIds)) : Promise.resolve({ data: [] }),
      proveedorIds.size > 0 ? db.from('proveedores').select('id_proveedor, nombre').in('id_proveedor', Array.from(proveedorIds)) : Promise.resolve({ data: [] }),
      canalIds.size > 0 ? db.from('canales').select('id_canal, nombre').in('id_canal', Array.from(canalIds)) : Promise.resolve({ data: [] }),
      userIds.size > 0 ? getUsersDataMap(Array.from(userIds)) : Promise.resolve(new Map()),
      productIds.size > 0 ? db.from('stock').select('id_producto, cantidad').eq('tipo', 'general').in('id_producto', Array.from(productIds)) : Promise.resolve({ data: [] })
    ]);

    // 4. Crear mapas
    const productosMap = new Map((productosData.data || []).map((p: any) => [p.id_producto, p]));
    const marcasMap = new Map((marcasData.data || []).map((m: any) => [m.id_marca, m.nombre]));
    const ubicacionesMap = new Map((ubicacionesData.data || []).map((u: any) => [u.id_ubicacion, u]));
    const cajasMap = new Map((cajasData.data || []).map((c: any) => [c.id_caja, c]));
    const proveedoresMap = new Map((proveedoresData.data || []).map((p: any) => [p.id_proveedor, p]));
    const canalesMap = new Map((canalesData.data || []).map((c: any) => [c.id_canal, c]));
    // usuariosData ahora es un Map directamente
    const usuariosMap = usuariosData as Map<string, { email: string; nombre_completo: string | null }>;

    const stockPorProducto = new Map<number, number>();
    (stockData.data || []).forEach((s: any) => {
      const current = stockPorProducto.get(s.id_producto) || 0;
      stockPorProducto.set(s.id_producto, current + s.cantidad);
    });

    // 5. Crear Excel
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Grupo Basari';
    workbook.created = new Date();

    // 6. HOJA 1: Movimientos Externos (si incluirExternos)
    if (incluirExternos) {
      await createMovimientosExternosSheet(workbook, movimientos, productosMap, marcasMap, ubicacionesMap, cajasMap, proveedoresMap, canalesMap, usuariosMap, stockPorProducto, pais);
    }

    // 7. HOJA 2: Movimientos Internos (si incluirInternos o incluirAjustes)
    if (incluirInternos || incluirAjustes) {
      await createMovimientosInternosSheet(workbook, movimientos, productosMap, marcasMap, ubicacionesMap, cajasMap, usuariosMap, pais, incluirInternos, incluirAjustes);
    }

    // 8. HOJA 3: Resumen (siempre)
    await createResumenMovimientosSheet(workbook, movimientos, productosMap, marcasMap, canalesMap, proveedoresMap, usuariosMap, pais);

    // 9. Generar buffer
    const buffer = await workbook.xlsx.writeBuffer();
    console.log('✅ [REPORTS] Reporte de movimientos generado exitosamente');

    const paisCapitalizado = pais.charAt(0).toUpperCase() + pais.slice(1);
    const fechaStr = new Date().toISOString().split('T')[0];
    const filename = `Reporte_Movimientos_${paisCapitalizado}_${fechaStr}.xlsx`;

    return {
      success: true,
      message: 'Reporte generado exitosamente',
      data: {
        buffer: buffer as any,
        filename,
        paisCapitalizado
      }
    };

  } catch (error) {
    console.error('❌ [REPORTS] Error al generar reporte:', error);
    return {
      success: false,
      message: 'Error al generar reporte de movimientos',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

// ==========================================
// HELPER: HOJA 1 - MOVIMIENTOS EXTERNOS
// ==========================================
async function createMovimientosExternosSheet(
  workbook: ExcelJS.Workbook,
  movimientos: any[],
  productosMap: Map<number, any>,
  marcasMap: Map<number, string>,
  ubicacionesMap: Map<number, any>,
  cajasMap: Map<number, any>,
  proveedoresMap: Map<number, any>,
  canalesMap: Map<number, any>,
  usuariosMap: Map<string, any>,
  stockPorProducto: Map<number, number>,
  pais: string
) {
  const sheet = workbook.addWorksheet('Movimientos Externos', {
    pageSetup: { orientation: 'landscape', fitToPage: true }
  });

  let currentRow = 1;

  // Logo
  const logoPath = join(__dirname, '../../assets/grupo_basari_logo.png');
  if (fs.existsSync(logoPath)) {
    const imageId = workbook.addImage({
      filename: logoPath,
      extension: 'png',
    });
    sheet.addImage(imageId, {
      tl: { col: 0, row: 0 },
      ext: { width: 150, height: 80 }
    });
  }

  currentRow = 6;

  // Título principal
  sheet.mergeCells(`A${currentRow}:N${currentRow}`);
  const titleCell = sheet.getCell(`A${currentRow}`);
  const fechaReporte = new Date().toLocaleDateString('es-MX');
  const paisNombre = pais === 'mexico' ? 'México' : 'Colombia';
  titleCell.value = `Reporte de Movimientos Externos - ${fechaReporte} - Grupo Basari ${paisNombre}`;
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFFDE047' }
  };
  titleCell.font = { name: 'Arial', size: 14, bold: true, italic: true, color: { argb: 'FF854D0E' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet.getRow(currentRow).height = 30;
  currentRow += 2;

  // Filtrar externos
  const movimientosExternos = movimientos.filter((mov: any) => 
    ['ingreso_mercancia', 'ingreso_china', 'ingreso_mexico_col', 'compra_nacional', 
     'ventas', 'salida_mexico', 'devolucion', 'salida_full', 'retiro_full', 
     'salida_consigna', 'salida_consigna_bw'].includes(mov.tipo_movimiento)
  );

  // VENTAS
  const ventas = movimientosExternos.filter((m: any) => m.tipo_movimiento === 'ventas' || m.tipo_movimiento === 'salida_mexico');
  if (ventas.length > 0) {
    currentRow = addMovementTableToSheet(sheet, currentRow, 'VENTAS', ventas, productosMap, marcasMap, ubicacionesMap, cajasMap, proveedoresMap, canalesMap, usuariosMap, stockPorProducto, 'FFEF4444', 'ventas');
  }

  // INGRESOS
  const ingresos = movimientosExternos.filter((m: any) => 
    ['ingreso_mercancia', 'ingreso_china', 'ingreso_mexico_col', 'compra_nacional'].includes(m.tipo_movimiento)
  );
  if (ingresos.length > 0) {
    currentRow = addMovementTableToSheet(sheet, currentRow, 'INGRESOS DE MERCANCÍA', ingresos, productosMap, marcasMap, ubicacionesMap, cajasMap, proveedoresMap, canalesMap, usuariosMap, stockPorProducto, 'FF10B981', 'ingreso');
  }

  // SALIDAS FULL
  const salidasFull = movimientosExternos.filter((m: any) => m.tipo_movimiento === 'salida_full');
  if (salidasFull.length > 0) {
    currentRow = addMovementTableToSheet(sheet, currentRow, 'SALIDAS PARA FULL', salidasFull, productosMap, marcasMap, ubicacionesMap, cajasMap, proveedoresMap, canalesMap, usuariosMap, stockPorProducto, 'FFF97316', 'salida_full');
  }

  // RETIROS FULL
  const retirosFull = movimientosExternos.filter((m: any) => m.tipo_movimiento === 'retiro_full');
  if (retirosFull.length > 0) {
    currentRow = addMovementTableToSheet(sheet, currentRow, 'RETIROS DE FULL', retirosFull, productosMap, marcasMap, ubicacionesMap, cajasMap, proveedoresMap, canalesMap, usuariosMap, stockPorProducto, 'FF8B5CF6', 'retiro');
  }

  // DEVOLUCIONES
  const devoluciones = movimientosExternos.filter((m: any) => m.tipo_movimiento === 'devolucion');
  if (devoluciones.length > 0) {
    currentRow = addMovementTableToSheet(sheet, currentRow, 'DEVOLUCIONES', devoluciones, productosMap, marcasMap, ubicacionesMap, cajasMap, proveedoresMap, canalesMap, usuariosMap, stockPorProducto, 'FF3B82F6', 'devolucion');
  }

  // CONSIGNAS
  const consignas = movimientosExternos.filter((m: any) => 
    m.tipo_movimiento === 'salida_consigna' || m.tipo_movimiento === 'salida_consigna_bw'
  );
  if (consignas.length > 0) {
    currentRow = addMovementTableToSheet(sheet, currentRow, 'SALIDAS EN CONSIGNA', consignas, productosMap, marcasMap, ubicacionesMap, cajasMap, proveedoresMap, canalesMap, usuariosMap, stockPorProducto, 'FFEC4899', 'consigna');
  }

  // Ajustar columnas
  sheet.columns = [
    { width: 18 }, // Canal/Proveedor
    { width: 15 }, // SKU
    { width: 15 }, // EAN
    { width: 35 }, // Descripción
    { width: 15 }, // Marca
    { width: 15 }, // Modelo
    { width: 20 }, // Bodega
    { width: 12 }, // Piezas
    { width: 15 }, // Caja
    { width: 18 }, // Nº Envío
    { width: 18 }, // Fecha
    { width: 20 }, // Creado por
    { width: 20 }, // Aprobado por
    { width: 12 }  // Stock Actual
  ];
}

// ==========================================
// HELPER: Agregar tabla de movimientos
// ==========================================
function addMovementTableToSheet(
  sheet: ExcelJS.Worksheet,
  startRow: number,
  titulo: string,
  movimientos: any[],
  productosMap: Map<number, any>,
  marcasMap: Map<number, string>,
  ubicacionesMap: Map<number, any>,
  cajasMap: Map<number, any>,
  proveedoresMap: Map<number, any>,
  canalesMap: Map<number, any>,
  usuariosMap: Map<string, any>,
  stockPorProducto: Map<number, number>,
  colorHeader: string,
  tipo: 'ventas' | 'ingreso' | 'salida_full' | 'retiro' | 'devolucion' | 'consigna'
): number {
  let currentRow = startRow;

  // Título de sección
  sheet.mergeCells(`A${currentRow}:N${currentRow}`);
  const sectionTitle = sheet.getCell(`A${currentRow}`);
  sectionTitle.value = titulo;
  sectionTitle.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: colorHeader }
  };
  sectionTitle.font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
  sectionTitle.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet.getRow(currentRow).height = 25;
  currentRow++;

  // Encabezados de columna
  const headers = tipo === 'ingreso' 
    ? ['PROVEEDOR', 'SKU', 'EAN', 'DESCRIPCIÓN', 'MARCA', 'MODELO', 'BODEGA DESTINO', 'PIEZAS', 'CAJA', 'FECHA', 'CREADO POR', 'APROBADO POR', 'FECHA APROB.', 'STOCK ACTUAL']
    : ['CANAL', 'SKU', 'EAN', 'DESCRIPCIÓN', 'MARCA', 'MODELO', 'BODEGA ORIGEN', 'PIEZAS', 'CAJA', 'Nº ENVÍO', 'FECHA', 'CREADO POR', 'APROBADO POR', 'STOCK ACTUAL'];
  
  const headerRow = sheet.getRow(currentRow);
  headers.forEach((header, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = header;
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE2E8F0' }
    };
    cell.font = { name: 'Arial', size: 10, bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' }
    };
  });
  currentRow++;

  // Datos
  movimientos.forEach((mov: any) => {
    const producto = productosMap.get(mov.id_producto);
    const marca = producto?.id_marca ? marcasMap.get(producto.id_marca) : '-';
    const ubicacionOrigen = ubicacionesMap.get(mov.id_ubicacion_origen);
    const ubicacionDestino = ubicacionesMap.get(mov.id_ubicacion_destino);
    const caja = cajasMap.get(mov.id_caja_origen || mov.id_caja_destino);
    const proveedor = proveedoresMap.get(mov.id_proveedor);
    const canal = canalesMap.get(mov.id_canal);
    const usuarioCreador = usuariosMap.get(mov.creado_por) || { email: '', nombre_completo: null };
    const usuarioAprobador = usuariosMap.get(mov.aprobado_por) || { email: '', nombre_completo: null };
    const stockActual = stockPorProducto.get(mov.id_producto) || 0;

    const row = sheet.getRow(currentRow);
    const values = tipo === 'ingreso'
      ? [
          proveedor?.nombre || '-',
          producto?.sku || '-',
          producto?.ean || '-',
          producto?.descripcion || '-',
          marca || '-',
          producto?.modelo || '-',
          ubicacionDestino?.nombre || '-',
          mov.cantidad,
          caja?.codigo_caja || 'Suelto',
          new Date(mov.fecha_creacion).toLocaleDateString('es-MX'),
          usuarioCreador?.nombre_completo || usuarioCreador?.email || '-',
          usuarioAprobador?.nombre_completo || usuarioAprobador?.email || '-',
          mov.fecha_aprobacion ? new Date(mov.fecha_aprobacion).toLocaleDateString('es-MX') : '-',
          stockActual
        ]
      : [
          canal?.nombre || '-',
          producto?.sku || '-',
          producto?.ean || '-',
          producto?.descripcion || '-',
          marca || '-',
          producto?.modelo || '-',
          ubicacionOrigen?.nombre || '-',
          mov.cantidad,
          caja?.codigo_caja || 'Suelto',
          mov.numero_envio_full || '-',
          new Date(mov.fecha_creacion).toLocaleDateString('es-MX'),
          usuarioCreador?.nombre_completo || usuarioCreador?.email || '-',
          usuarioAprobador?.nombre_completo || usuarioAprobador?.email || '-',
          stockActual
        ];

    values.forEach((value, index) => {
      const cell = row.getCell(index + 1);
      cell.value = value;
      cell.alignment = { horizontal: index <= 6 ? 'left' : 'center', vertical: 'middle' };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
      if (index === 7) { // Piezas
        cell.font = { bold: true };
      }
      if (index === 13) { // Stock actual
        const colors = getColorByStock(stockActual);
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: colors.fill }
        };
        cell.font = { bold: true, color: { argb: colors.fontColor } };
      }
    });
    
    currentRow++;
  });

  currentRow += 2;
  return currentRow;
}

// ==========================================
// HELPER: HOJA 2 - MOVIMIENTOS INTERNOS
// ==========================================
async function createMovimientosInternosSheet(
  workbook: ExcelJS.Workbook,
  movimientos: any[],
  productosMap: Map<number, any>,
  marcasMap: Map<number, string>,
  ubicacionesMap: Map<number, any>,
  cajasMap: Map<number, any>,
  usuariosMap: Map<string, any>,
  pais: string,
  incluirInternos: boolean = true,
  incluirAjustes: boolean = true
) {
  const sheet = workbook.addWorksheet('Movimientos Internos', {
    pageSetup: { orientation: 'landscape', fitToPage: true }
  });

  let currentRow = 1;

  // Logo
  const logoPath = join(__dirname, '../../assets/grupo_basari_logo.png');
  if (fs.existsSync(logoPath)) {
    const imageId = workbook.addImage({
      filename: logoPath,
      extension: 'png',
    });
    sheet.addImage(imageId, {
      tl: { col: 0, row: 0 },
      ext: { width: 150, height: 80 }
    });
  }

  currentRow = 6;

  // Título
  sheet.mergeCells(`A${currentRow}:L${currentRow}`);
  const titleCell = sheet.getCell(`A${currentRow}`);
  const fechaReporte = new Date().toLocaleDateString('es-MX');
  const paisNombre = pais === 'mexico' ? 'México' : 'Colombia';
  titleCell.value = `Reporte de Movimientos Internos y Ajustes - ${fechaReporte} - Grupo Basari ${paisNombre}`;
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE0E7FF' }
  };
  titleCell.font = { name: 'Arial', size: 14, bold: true, italic: true, color: { argb: 'FF4F46E5' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet.getRow(currentRow).height = 30;
  currentRow += 2;

  // TRASLADOS (solo si incluirInternos)
  if (incluirInternos) {
    const traslados = movimientos.filter((m: any) => m.tipo_movimiento === 'traslado_bodegas');
    
    if (traslados.length > 0) {
      const trasladosSueltos = traslados.filter((m: any) => !m.id_caja_origen);
      const trasladosCajas = traslados.filter((m: any) => m.id_caja_origen);

      if (trasladosSueltos.length > 0) {
        currentRow = addTrasladosTableToSheet(sheet, currentRow, 'TRASLADOS (SUELTOS)', trasladosSueltos, productosMap, marcasMap, ubicacionesMap, usuariosMap, 'suelto');
      }

      if (trasladosCajas.length > 0) {
        currentRow = addTrasladosTableToSheet(sheet, currentRow, 'TRASLADOS (CAJAS)', trasladosCajas, productosMap, marcasMap, ubicacionesMap, usuariosMap, 'caja', cajasMap);
      }
    }
  }

  // AJUSTES (solo si incluirAjustes)
  if (incluirAjustes) {
    const ajustes = movimientos.filter((m: any) => m.tipo_movimiento === 'ajuste');
    if (ajustes.length > 0) {
      currentRow = addAjustesTableToSheet(sheet, currentRow, ajustes, productosMap, marcasMap, ubicacionesMap, cajasMap, usuariosMap);
    }
  }

  // Ajustar columnas
  sheet.columns = [
    { width: 15 }, { width: 15 }, { width: 35 }, { width: 15 }, { width: 15 },
    { width: 20 }, { width: 12 }, { width: 20 }, { width: 12 }, 
    { width: 20 }, { width: 20 }, { width: 18 }
  ];
}

// ==========================================
// HELPER: Tabla de traslados
// ==========================================
function addTrasladosTableToSheet(
  sheet: ExcelJS.Worksheet,
  startRow: number,
  titulo: string,
  traslados: any[],
  productosMap: Map<number, any>,
  marcasMap: Map<number, string>,
  ubicacionesMap: Map<number, any>,
  usuariosMap: Map<string, any>,
  tipo: 'suelto' | 'caja',
  cajasMap?: Map<number, any>
): number {
  let currentRow = startRow;

  // Título
  sheet.mergeCells(`A${currentRow}:L${currentRow}`);
  const sectionTitle = sheet.getCell(`A${currentRow}`);
  sectionTitle.value = titulo;
  sectionTitle.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF6366F1' }
  };
  sectionTitle.font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
  sectionTitle.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet.getRow(currentRow).height = 25;
  currentRow++;

  // Headers
  const headers = tipo === 'caja'
    ? ['SKU', 'EAN', 'DESCRIPCIÓN', 'MARCA', 'MODELO', 'CAJA', 'PIEZAS CAJA', 'BODEGA ORIGEN', 'BODEGA DESTINO', 'CREADO POR', 'APROBADO POR', 'FECHA']
    : ['SKU', 'EAN', 'DESCRIPCIÓN', 'MARCA', 'MODELO', 'BODEGA ORIGEN', 'PIEZAS ORIGEN', 'BODEGA DESTINO', 'PIEZAS MOVIDAS', 'CREADO POR', 'APROBADO POR', 'FECHA'];
  
  const headerRow = sheet.getRow(currentRow);
  headers.forEach((header, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = header;
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE2E8F0' }
    };
    cell.font = { name: 'Arial', size: 10, bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' }
    };
  });
  currentRow++;

  // Datos
  traslados.forEach((mov: any) => {
    const producto = productosMap.get(mov.id_producto);
    const marca = producto?.id_marca ? marcasMap.get(producto.id_marca) : '-';
    const ubicacionOrigen = ubicacionesMap.get(mov.id_ubicacion_origen);
    const ubicacionDestino = ubicacionesMap.get(mov.id_ubicacion_destino);
    const caja = cajasMap?.get(mov.id_caja_origen);
    const usuarioCreador = usuariosMap.get(mov.creado_por) || { email: '', nombre_completo: null };
    const usuarioAprobador = usuariosMap.get(mov.aprobado_por) || { email: '', nombre_completo: null };

    const row = sheet.getRow(currentRow);
    const values = tipo === 'caja'
      ? [
          producto?.sku || '-',
          producto?.ean || '-',
          producto?.descripcion || '-',
          marca || '-',
          producto?.modelo || '-',
          caja?.codigo_caja || '-',
          mov.cantidad,
          ubicacionOrigen?.nombre || '-',
          ubicacionDestino?.nombre || '-',
          usuarioCreador?.nombre_completo || usuarioCreador?.email || '-',
          usuarioAprobador?.nombre_completo || usuarioAprobador?.email || '-',
          new Date(mov.fecha_creacion).toLocaleDateString('es-MX')
        ]
      : [
          producto?.sku || '-',
          producto?.ean || '-',
          producto?.descripcion || '-',
          marca || '-',
          producto?.modelo || '-',
          ubicacionOrigen?.nombre || '-',
          mov.cantidad,
          ubicacionDestino?.nombre || '-',
          mov.cantidad,
          usuarioCreador?.nombre_completo || usuarioCreador?.email || '-',
          usuarioAprobador?.nombre_completo || usuarioAprobador?.email || '-',
          new Date(mov.fecha_creacion).toLocaleDateString('es-MX')
        ];

    values.forEach((value, index) => {
      const cell = row.getCell(index + 1);
      cell.value = value;
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
    });
    
    currentRow++;
  });

  currentRow += 2;
  return currentRow;
}

// ==========================================
// HELPER: Tabla de ajustes
// ==========================================
function addAjustesTableToSheet(
  sheet: ExcelJS.Worksheet,
  startRow: number,
  ajustes: any[],
  productosMap: Map<number, any>,
  marcasMap: Map<number, string>,
  ubicacionesMap: Map<number, any>,
  cajasMap: Map<number, any>,
  usuariosMap: Map<string, any>
): number {
  let currentRow = startRow;

  // Agrupar por tipo
  const ajustesPorTipo = {
    cuadrar_stock: ajustes.filter((a: any) => a.tipo_ajuste === 'cuadrar_stock'),
    reubicar_caja: ajustes.filter((a: any) => a.tipo_ajuste === 'reubicar_caja'),
    liberar_productos: ajustes.filter((a: any) => a.tipo_ajuste === 'liberar_productos'),
    meter_productos: ajustes.filter((a: any) => a.tipo_ajuste === 'meter_productos'),
    cambiar_tipo: ajustes.filter((a: any) => a.tipo_ajuste === 'cambiar_tipo'),
    vaciar_caja_abastecimiento: ajustes.filter((a: any) => a.tipo_ajuste === 'vaciar_caja_abastecimiento')
  };

  const tipoLabels = {
    cuadrar_stock: 'CUADRAR STOCK',
    reubicar_caja: 'REUBICAR CAJA',
    liberar_productos: 'LIBERAR PRODUCTOS DE CAJA',
    meter_productos: 'METER PRODUCTOS A CAJA',
    cambiar_tipo: 'CAMBIAR TIPO DE STOCK',
    vaciar_caja_abastecimiento: 'VACIAR CAJA POR ABASTECIMIENTO'
  };

  Object.entries(ajustesPorTipo).forEach(([tipo, movs]) => {
    if (movs.length === 0) return;

    // Título
    sheet.mergeCells(`A${currentRow}:L${currentRow}`);
    const ajusteTitle = sheet.getCell(`A${currentRow}`);
    ajusteTitle.value = tipoLabels[tipo as keyof typeof tipoLabels];
    ajusteTitle.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF59E0B' }
    };
    ajusteTitle.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    ajusteTitle.alignment = { horizontal: 'center', vertical: 'middle' };
    currentRow++;

    // Headers
    const headers = ['SKU', 'EAN', 'DESCRIPCIÓN', 'MARCA', 'MODELO', 'TIPO AJUSTE', 'UBICACIÓN', 'CAJA', 'PIEZAS', 'MOTIVO', 'CREADO POR', 'FECHA'];
    const headerRow = sheet.getRow(currentRow);
    headers.forEach((header, index) => {
      const cell = headerRow.getCell(index + 1);
      cell.value = header;
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE2E8F0' }
      };
      cell.font = { name: 'Arial', size: 10, bold: true };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
    });
    currentRow++;

    // Datos
    movs.forEach((mov: any) => {
      const producto = productosMap.get(mov.id_producto);
      const marca = producto?.id_marca ? marcasMap.get(producto.id_marca) : '-';
      const ubicacion = ubicacionesMap.get(mov.id_ubicacion_origen || mov.id_ubicacion_destino);
      const caja = cajasMap.get(mov.id_caja_origen || mov.id_caja_destino);
      const usuarioCreador = usuariosMap.get(mov.creado_por);

      const row = sheet.getRow(currentRow);
      const values = [
        producto?.sku || '-',
        producto?.ean || '-',
        producto?.descripcion || '-',
        marca || '-',
        producto?.modelo || '-',
        mov.tipo_ajuste || '-',
        ubicacion?.nombre || '-',
        caja?.codigo_caja || 'Suelto',
        mov.cantidad,
        mov.motivo || '-',
        usuarioCreador?.nombre_completo || usuarioCreador?.email || '-',
        new Date(mov.fecha_creacion).toLocaleDateString('es-MX')
      ];

      values.forEach((value, index) => {
        const cell = row.getCell(index + 1);
        cell.value = value;
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };
      });
      
      currentRow++;
    });

    currentRow += 1;
  });

  currentRow += 1;
  return currentRow;
}

// ==========================================
// HELPER: HOJA 3 - RESUMEN
// ==========================================
async function createResumenMovimientosSheet(
  workbook: ExcelJS.Workbook,
  movimientos: any[],
  productosMap: Map<number, any>,
  marcasMap: Map<number, string>,
  canalesMap: Map<number, any>,
  proveedoresMap: Map<number, any>,
  usuariosMap: Map<string, any>,
  pais: string
) {
  const sheet = workbook.addWorksheet('Resumen', {
    pageSetup: { orientation: 'portrait', fitToPage: true }
  });

  let currentRow = 1;

  // Logo
  const logoPath = join(__dirname, '../../assets/grupo_basari_logo.png');
  if (fs.existsSync(logoPath)) {
    const imageId = workbook.addImage({
      filename: logoPath,
      extension: 'png',
    });
    sheet.addImage(imageId, {
      tl: { col: 0, row: 0 },
      ext: { width: 150, height: 80 }
    });
  }

  currentRow = 6;

  // Título
  sheet.mergeCells(`A${currentRow}:B${currentRow}`);
  const titleCell = sheet.getCell(`A${currentRow}`);
  const fechaReporte = new Date().toLocaleDateString('es-MX');
  const paisNombre = pais === 'mexico' ? 'México' : 'Colombia';
  titleCell.value = `Resumen de Movimientos - ${fechaReporte} - Grupo Basari ${paisNombre}`;
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF3B82F6' }
  };
  titleCell.font = { name: 'Arial', size: 14, bold: true, italic: true, color: { argb: 'FFFFFFFF' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet.getRow(currentRow).height = 30;
  currentRow += 2;

  // Calcular estadísticas
  const stats = calculateMovementStatsData(movimientos, productosMap, canalesMap, usuariosMap);

  // Mostrar estadísticas
  currentRow = addStatsToSheet(sheet, currentRow, stats);

  sheet.columns = [
    { width: 45 },
    { width: 20 }
  ];
}

// ==========================================
// HELPER: Calcular estadísticas
// ==========================================
function calculateMovementStatsData(
  movimientos: any[],
  productosMap: Map<number, any>,
  canalesMap: Map<number, any>,
  usuariosMap: Map<string, any>
) {
  return {
    totales: {
      ventas: movimientos.filter(m => m.tipo_movimiento === 'ventas' || m.tipo_movimiento === 'salida_mexico').length,
      salidas_full: movimientos.filter(m => m.tipo_movimiento === 'salida_full').length,
      ingresos: movimientos.filter(m => ['ingreso_mercancia', 'ingreso_china', 'ingreso_mexico_col', 'compra_nacional'].includes(m.tipo_movimiento)).length,
      devoluciones: movimientos.filter(m => m.tipo_movimiento === 'devolucion').length,
      retiros_full: movimientos.filter(m => m.tipo_movimiento === 'retiro_full').length,
      consignas: movimientos.filter(m => m.tipo_movimiento === 'salida_consigna' || m.tipo_movimiento === 'salida_consigna_bw').length,
      traslados: movimientos.filter(m => m.tipo_movimiento === 'traslado_bodegas').length,
      ajustes: movimientos.filter(m => m.tipo_movimiento === 'ajuste').length
    },
    usuarios: {
      masCreador: getMostFrequentUserCreator(movimientos, usuariosMap),
      masAprobador: getMostFrequentUserApprover(movimientos, usuariosMap)
    },
    productos: {
      masVentas: getMostProductSold(movimientos, productosMap),
      masSalidasFull: getMostProductFullShipped(movimientos, productosMap),
      masIngresos: getMostProductReceived(movimientos, productosMap),
      masDevoluciones: getMostProductReturned(movimientos, productosMap),
      masTraslados: getMostProductTransferred(movimientos, productosMap)
    },
    envioFull: getLargestFullShipment(movimientos)
  };
}

// ==========================================
// HELPER: Agregar estadísticas a hoja
// ==========================================
function addStatsToSheet(
  sheet: ExcelJS.Worksheet,
  startRow: number,
  stats: any
): number {
  let currentRow = startRow;

  // TOTALES
  addStatHeaderToSheet(sheet, currentRow, 'TOTALES POR TIPO DE MOVIMIENTO');
  currentRow++;
  
  [
    ['Total de Ventas', stats.totales.ventas],
    ['Total de Salidas Full', stats.totales.salidas_full],
    ['Total de Ingresos', stats.totales.ingresos],
    ['Total de Devoluciones', stats.totales.devoluciones],
    ['Total de Retiros Full', stats.totales.retiros_full],
    ['Total de Consignas', stats.totales.consignas],
    ['Total de Traslados', stats.totales.traslados],
    ['Total de Ajustes', stats.totales.ajustes]
  ].forEach(([label, value]) => {
    const row = sheet.getRow(currentRow);
    row.getCell(1).value = label;
    row.getCell(2).value = value;
    row.getCell(1).font = { bold: true };
    row.getCell(2).alignment = { horizontal: 'center' };
    row.getCell(2).font = { bold: true, size: 12, color: { argb: 'FF3B82F6' } };
    currentRow++;
  });

  currentRow += 2;

  // USUARIOS
  addStatHeaderToSheet(sheet, currentRow, 'USUARIOS MÁS FRECUENTES');
  currentRow++;
  
  [
    ['Usuario que más crea movimientos', stats.usuarios.masCreador?.nombre || '-', stats.usuarios.masCreador?.total || 0],
    ['Usuario que más aprueba movimientos', stats.usuarios.masAprobador?.nombre || '-', stats.usuarios.masAprobador?.total || 0]
  ].forEach(([label, nombre, total]) => {
    const row = sheet.getRow(currentRow);
    row.getCell(1).value = label;
    row.getCell(2).value = `${nombre} (${total})`;
    row.getCell(1).font = { bold: true };
    currentRow++;
  });

  currentRow += 2;

  // PRODUCTOS
  addStatHeaderToSheet(sheet, currentRow, 'PRODUCTOS MÁS MOVIDOS');
  currentRow++;
  
  [
    ['Producto con más Ventas', stats.productos.masVentas],
    ['Producto con más Salidas Full', stats.productos.masSalidasFull],
    ['Producto con más Ingresos', stats.productos.masIngresos],
    ['Producto con más Devoluciones', stats.productos.masDevoluciones],
    ['Producto con más Traslados', stats.productos.masTraslados]
  ].forEach(([label, producto]) => {
    const row = sheet.getRow(currentRow);
    row.getCell(1).value = label;
    row.getCell(2).value = producto ? `${producto.sku} (${producto.total} pzs)` : '-';
    row.getCell(1).font = { bold: true };
    currentRow++;
  });

  currentRow += 2;

  // ENVÍO FULL
  if (stats.envioFull) {
    addStatHeaderToSheet(sheet, currentRow, 'ENVÍO FULL MÁS GRANDE');
    currentRow++;
    const row = sheet.getRow(currentRow);
    row.getCell(1).value = 'Nº Envío con más piezas';
    row.getCell(2).value = `${stats.envioFull.numero} (${stats.envioFull.total} pzs)`;
    row.getCell(1).font = { bold: true };
    row.getCell(2).font = { bold: true, size: 12, color: { argb: 'FFF97316' } };
    currentRow++;
  }

  return currentRow;
}

// Headers de estadísticas
function addStatHeaderToSheet(sheet: ExcelJS.Worksheet, row: number, title: string) {
  sheet.mergeCells(`A${row}:B${row}`);
  const cell = sheet.getCell(`A${row}`);
  cell.value = title;
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF60A5FA' }
  };
  cell.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
  cell.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet.getRow(row).height = 20;
}

// Funciones auxiliares de estadísticas
function getMostFrequentUserCreator(movimientos: any[], usuariosMap: Map<string, any>) {
  const counts = new Map<string, number>();
  movimientos.forEach((m: any) => {
    if (m.creado_por) {
      counts.set(m.creado_por, (counts.get(m.creado_por) || 0) + 1);
    }
  });
  const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  if (sorted.length === 0) return null;
  const usuario = usuariosMap.get(sorted[0][0]);
  return {
    nombre: usuario?.nombre_completo || usuario?.email || 'Usuario desconocido',
    total: sorted[0][1]
  };
}

function getMostFrequentUserApprover(movimientos: any[], usuariosMap: Map<string, any>) {
  const counts = new Map<string, number>();
  movimientos.forEach((m: any) => {
    if (m.aprobado_por) {
      counts.set(m.aprobado_por, (counts.get(m.aprobado_por) || 0) + 1);
    }
  });
  const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  if (sorted.length === 0) return null;
  const usuario = usuariosMap.get(sorted[0][0]);
  return {
    nombre: usuario?.nombre_completo || usuario?.email || 'Usuario desconocido',
    total: sorted[0][1]
  };
}

function getMostProductSold(movimientos: any[], productosMap: Map<number, any>) {
  const ventas = movimientos.filter(m => m.tipo_movimiento === 'ventas' || m.tipo_movimiento === 'salida_mexico');
  return getMostFrequentProductInMovements(ventas, productosMap);
}

function getMostProductFullShipped(movimientos: any[], productosMap: Map<number, any>) {
  const salidas = movimientos.filter(m => m.tipo_movimiento === 'salida_full');
  return getMostFrequentProductInMovements(salidas, productosMap);
}

function getMostProductReceived(movimientos: any[], productosMap: Map<number, any>) {
  const ingresos = movimientos.filter(m => 
    ['ingreso_mercancia', 'ingreso_china', 'ingreso_mexico_col', 'compra_nacional'].includes(m.tipo_movimiento)
  );
  return getMostFrequentProductInMovements(ingresos, productosMap);
}

function getMostProductReturned(movimientos: any[], productosMap: Map<number, any>) {
  const devoluciones = movimientos.filter(m => m.tipo_movimiento === 'devolucion');
  return getMostFrequentProductInMovements(devoluciones, productosMap);
}

function getMostProductTransferred(movimientos: any[], productosMap: Map<number, any>) {
  const traslados = movimientos.filter(m => m.tipo_movimiento === 'traslado_bodegas');
  return getMostFrequentProductInMovements(traslados, productosMap);
}

function getMostFrequentProductInMovements(movimientos: any[], productosMap: Map<number, any>) {
  const counts = new Map<number, number>();
  movimientos.forEach((m: any) => {
    if (m.id_producto) {
      counts.set(m.id_producto, (counts.get(m.id_producto) || 0) + m.cantidad);
    }
  });
  const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  if (sorted.length === 0) return null;
  const producto = productosMap.get(sorted[0][0]);
  return {
    descripcion: producto?.descripcion || '-',
    sku: producto?.sku || '-',
    total: sorted[0][1]
  };
}

function getLargestFullShipment(movimientos: any[]) {
  const salidas = movimientos.filter(m => m.tipo_movimiento === 'salida_full' && m.numero_envio_full);
  const porEnvio = new Map<string, number>();
  salidas.forEach((m: any) => {
    const actual = porEnvio.get(m.numero_envio_full) || 0;
    porEnvio.set(m.numero_envio_full, actual + m.cantidad);
  });
  const sorted = Array.from(porEnvio.entries()).sort((a, b) => b[1] - a[1]);
  if (sorted.length === 0) return null;
  return {
    numero: sorted[0][0],
    total: sorted[0][1]
  };
}

