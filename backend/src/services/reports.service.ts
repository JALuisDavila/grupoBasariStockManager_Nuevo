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
      data: buffer as Buffer,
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

