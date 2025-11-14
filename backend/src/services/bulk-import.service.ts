// ==========================================
// SERVICE: IMPORTACIÓN MASIVA DE INGRESOS
// ==========================================

import ExcelJS from 'exceljs';
import { getSupabaseClient, normalizarPais } from '../utils/db-selector.js';
import { createMovimientosLote } from './movements.service.js';
import type { ApiResponse, ItemMovimientoTemporal, TipoMovimiento } from '../types/index.js';

// ==========================================
// INTERFACES
// ==========================================

interface PlantillaRow {
  SKU_PRODUCTO: string;
  EAN_PRODUCTO: string;
  CANTIDAD: number;
  UBICACION_DESTINO: string;
  CODIGO_CAJA: string;
  TIPO_STOCK: string;
  PROVEEDOR: string;
  MOTIVO: string;
  OBSERVACIONES: string;
}

interface ValidationError {
  fila: number;
  columna: string;
  error: string;
}

interface ValidatedItem {
  id_producto: number;
  sku: string;
  descripcion: string;
  cantidad: number;
  id_ubicacion_destino: number;
  ubicacion_destino_nombre: string;
  caja_destino_codigo: string | null;
  tipo_stock_destino: 'general' | 'reserva' | 'damaged';
  id_proveedor: number;
  proveedor_nombre: string;
  motivo?: string;
  observaciones?: string;
}

interface ValidationResult {
  success: boolean;
  errors: ValidationError[];
  warnings: string[];
  items: ValidatedItem[];
  totalFilas: number;
  filasValidas: number;
}

// ==========================================
// GENERAR PLANTILLA EXCEL
// ==========================================

export async function generarPlantillaExcel(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Importación Ingresos');

  // Definir columnas
  worksheet.columns = [
    { header: 'SKU_PRODUCTO', key: 'sku', width: 20 },
    { header: 'EAN_PRODUCTO', key: 'ean', width: 20 },
    { header: 'CANTIDAD', key: 'cantidad', width: 12 },
    { header: 'UBICACION_DESTINO', key: 'ubicacion', width: 25 },
    { header: 'CODIGO_CAJA', key: 'caja', width: 20 },
    { header: 'TIPO_STOCK', key: 'tipo_stock', width: 15 },
    { header: 'PROVEEDOR', key: 'proveedor', width: 25 },
    { header: 'MOTIVO', key: 'motivo', width: 35 },
    { header: 'OBSERVACIONES', key: 'observaciones', width: 40 }
  ];

  // Estilo del header
  worksheet.getRow(1).font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF2563EB' }
  };
  worksheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };
  worksheet.getRow(1).height = 25;

  // Agregar fila de ejemplo
  worksheet.addRow({
    sku: 'S-O_00001',
    ean: '7501234567890',
    cantidad: 24,
    ubicacion: 'Almacén General',
    caja: 'CAJA-2024-001',
    tipo_stock: 'general',
    proveedor: 'Alibaba',
    motivo: 'Compra mensual',
    observaciones: 'Productos en buen estado'
  });

  // Agregar fila de ejemplo con producto suelto
  worksheet.addRow({
    sku: 'S-O_00002',
    ean: '',
    cantidad: 50,
    ubicacion: 'Bodega Oficina',
    caja: '',
    tipo_stock: 'general',
    proveedor: 'Proveedor Local',
    motivo: 'Reposición',
    observaciones: ''
  });

  // Agregar fila de ejemplo con caja mixta
  worksheet.addRow({
    sku: 'S-O_00003',
    ean: '',
    cantidad: 12,
    ubicacion: 'Almacén General',
    caja: 'MIX-001',
    tipo_stock: 'general',
    proveedor: 'Alibaba',
    motivo: 'Caja mixta parte 1',
    observaciones: 'Misma caja con múltiples productos'
  });

  worksheet.addRow({
    sku: 'S-O_00004',
    ean: '',
    cantidad: 8,
    ubicacion: 'Almacén General',
    caja: 'MIX-001',
    tipo_stock: 'general',
    proveedor: 'Alibaba',
    motivo: 'Caja mixta parte 2',
    observaciones: 'Misma caja con múltiples productos'
  });

  // Agregar notas en una hoja separada
  const notasSheet = workbook.addWorksheet('📋 INSTRUCCIONES');
  
  notasSheet.columns = [
    { header: 'Campo', key: 'campo', width: 25 },
    { header: 'Descripción', key: 'descripcion', width: 60 },
    { header: '¿Requerido?', key: 'requerido', width: 15 }
  ];

  // Estilo del header de notas
  notasSheet.getRow(1).font = { bold: true, size: 12 };
  notasSheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF10B981' }
  };

  const instrucciones = [
    { campo: 'SKU_PRODUCTO', descripcion: 'Código SKU del producto. Solo uno es necesario (SKU o EAN).', requerido: '✅ (o EAN)' },
    { campo: 'EAN_PRODUCTO', descripcion: 'Código EAN/Barras del producto. Solo uno es necesario (SKU o EAN).', requerido: '✅ (o SKU)' },
    { campo: 'CANTIDAD', descripcion: 'Cantidad de piezas a ingresar. Debe ser mayor a 0.', requerido: '✅' },
    { campo: 'UBICACION_DESTINO', descripcion: 'Nombre de la ubicación destino (ej: "Almacén General").', requerido: '✅' },
    { campo: 'CODIGO_CAJA', descripcion: 'Código de la caja. Dejar vacío si son productos sueltos. Si no existe se crea automáticamente.', requerido: '⚙️ Opcional' },
    { campo: 'TIPO_STOCK', descripcion: 'Tipo de stock: "general", "reserva" o "damaged". Por defecto es "general".', requerido: '⚙️ Opcional' },
    { campo: 'PROVEEDOR', descripcion: 'Nombre del proveedor (ej: "Alibaba").', requerido: '✅' },
    { campo: 'MOTIVO', descripcion: 'Razón del ingreso de mercancía.', requerido: '⚙️ Opcional' },
    { campo: 'OBSERVACIONES', descripcion: 'Notas adicionales sobre el movimiento.', requerido: '⚙️ Opcional' }
  ];

  instrucciones.forEach(instr => {
    notasSheet.addRow(instr);
  });

  // Agregar información adicional
  notasSheet.addRow({});
  notasSheet.addRow({ campo: '📦 CAJAS MIXTAS:', descripcion: 'Para meter múltiples productos en la misma caja, usa el mismo CODIGO_CAJA en varias filas.', requerido: '' });
  notasSheet.addRow({ campo: '🔄 PRODUCTOS SUELTOS:', descripcion: 'Deja el campo CODIGO_CAJA vacío para productos sueltos.', requerido: '' });
  notasSheet.addRow({ campo: '⚠️ IMPORTANTE:', descripcion: 'Todos los movimientos se crearán como PENDIENTES y deberán ser aprobados manualmente.', requerido: '' });
  notasSheet.addRow({ campo: '🔒 TRANSACCIONAL:', descripcion: 'Si hay algún error en cualquier fila, NINGÚN movimiento se creará. Debes corregir y volver a importar.', requerido: '' });

  // Generar buffer
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

// ==========================================
// VALIDAR ARCHIVO EXCEL
// ==========================================

export async function validarArchivoExcel(
  pais: string,
  buffer: Buffer
): Promise<ApiResponse<ValidationResult>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as any);

    const worksheet = workbook.getWorksheet(1) || workbook.getWorksheet('Importación Ingresos');
    
    if (!worksheet) {
      return {
        success: false,
        message: 'No se encontró la hoja de trabajo en el archivo',
        error: 'WORKSHEET_NOT_FOUND'
      };
    }

    const errors: ValidationError[] = [];
    const warnings: string[] = [];
    const items: ValidatedItem[] = [];
    
    // Validar headers
    const headerRow = worksheet.getRow(1);
    const requiredHeaders = ['SKU_PRODUCTO', 'EAN_PRODUCTO', 'CANTIDAD', 'UBICACION_DESTINO', 'PROVEEDOR'];
    const headers: string[] = [];
    
    headerRow.eachCell((cell, colNumber) => {
      headers[colNumber] = cell.value?.toString().trim() || '';
    });

    const missingHeaders = requiredHeaders.filter(h => 
      !headers.some(header => header === h)
    );

    if (missingHeaders.length > 0) {
      return {
        success: false,
        message: `Faltan las siguientes columnas: ${missingHeaders.join(', ')}`,
        error: 'MISSING_HEADERS'
      };
    }

    // Mapear índices de columnas
    const colMap: Record<string, number> = {};
    headers.forEach((header, index) => {
      if (header) colMap[header] = index;
    });

    // Procesar filas (empezar desde la 2, la 1 es header)
    let filaNum = 1; // Contador de filas de datos
    for (let rowNum = 2; rowNum <= worksheet.rowCount; rowNum++) {
      const row = worksheet.getRow(rowNum);
      
      // Saltar filas vacías
      if (row.hasValues === false || !row.getCell(colMap['SKU_PRODUCTO']).value) {
        continue;
      }

      const sku = row.getCell(colMap['SKU_PRODUCTO']).value?.toString().trim() || '';
      const ean = row.getCell(colMap['EAN_PRODUCTO']).value?.toString().trim() || '';
      const cantidadRaw = row.getCell(colMap['CANTIDAD']).value;
      const ubicacionNombre = row.getCell(colMap['UBICACION_DESTINO']).value?.toString().trim() || '';
      const codigoCaja = row.getCell(colMap['CODIGO_CAJA'])?.value?.toString().trim() || '';
      const tipoStock = (row.getCell(colMap['TIPO_STOCK'])?.value?.toString().trim() || 'general').toLowerCase();
      const proveedorNombre = row.getCell(colMap['PROVEEDOR']).value?.toString().trim() || '';
      const motivo = row.getCell(colMap['MOTIVO'])?.value?.toString().trim() || '';
      const observaciones = row.getCell(colMap['OBSERVACIONES'])?.value?.toString().trim() || '';

      filaNum++;

      // Validar que al menos uno (SKU o EAN) esté presente
      if (!sku && !ean) {
        errors.push({
          fila: filaNum,
          columna: 'SKU_PRODUCTO / EAN_PRODUCTO',
          error: 'Debes proporcionar al menos el SKU o el EAN del producto'
        });
        continue;
      }

      // Validar cantidad
      const cantidad = Number(cantidadRaw);
      if (isNaN(cantidad) || cantidad <= 0) {
        errors.push({
          fila: filaNum,
          columna: 'CANTIDAD',
          error: `La cantidad debe ser un número mayor a 0 (recibido: ${cantidadRaw})`
        });
        continue;
      }

      // Buscar producto por SKU o EAN
      let queryProducto = db.from('productos').select('id_producto, sku, ean, descripcion');
      
      if (sku) {
        queryProducto = queryProducto.eq('sku', sku);
      } else if (ean) {
        queryProducto = queryProducto.eq('ean', ean);
      }

      const { data: producto, error: errorProducto } = await queryProducto.maybeSingle();

      if (errorProducto || !producto) {
        errors.push({
          fila: filaNum,
          columna: 'SKU_PRODUCTO / EAN_PRODUCTO',
          error: `No se encontró el producto con ${sku ? `SKU "${sku}"` : `EAN "${ean}"`}`
        });
        continue;
      }

      // Buscar ubicación por nombre
      const { data: ubicacion, error: errorUbicacion } = await db
        .from('ubicaciones')
        .select('id_ubicacion, nombre')
        .ilike('nombre', ubicacionNombre)
        .maybeSingle();

      if (errorUbicacion || !ubicacion) {
        errors.push({
          fila: filaNum,
          columna: 'UBICACION_DESTINO',
          error: `No se encontró la ubicación "${ubicacionNombre}"`
        });
        continue;
      }

      // Buscar proveedor por nombre
      const { data: proveedor, error: errorProveedor } = await db
        .from('proveedores')
        .select('id_proveedor, nombre')
        .ilike('nombre', proveedorNombre)
        .maybeSingle();

      if (errorProveedor || !proveedor) {
        errors.push({
          fila: filaNum,
          columna: 'PROVEEDOR',
          error: `No se encontró el proveedor "${proveedorNombre}"`
        });
        continue;
      }

      // Validar tipo de stock
      if (!['general', 'reserva', 'damaged'].includes(tipoStock)) {
        errors.push({
          fila: filaNum,
          columna: 'TIPO_STOCK',
          error: `El tipo de stock debe ser "general", "reserva" o "damaged" (recibido: "${tipoStock}")`
        });
        continue;
      }

      // Todo OK, agregar item validado
      items.push({
        id_producto: producto.id_producto,
        sku: producto.sku,
        descripcion: producto.descripcion,
        cantidad,
        id_ubicacion_destino: ubicacion.id_ubicacion,
        ubicacion_destino_nombre: ubicacion.nombre,
        caja_destino_codigo: codigoCaja || null,
        tipo_stock_destino: tipoStock as 'general' | 'reserva' | 'damaged',
        id_proveedor: proveedor.id_proveedor,
        proveedor_nombre: proveedor.nombre,
        motivo: motivo || undefined,
        observaciones: observaciones || undefined
      });
    }

    // Verificar si hay cajas mixtas
    const cajasMap = new Map<string, number>();
    items.forEach(item => {
      if (item.caja_destino_codigo) {
        cajasMap.set(item.caja_destino_codigo, (cajasMap.get(item.caja_destino_codigo) || 0) + 1);
      }
    });

    cajasMap.forEach((count, codigo) => {
      if (count > 1) {
        warnings.push(`📦 Caja mixta detectada: "${codigo}" contendrá ${count} productos diferentes`);
      }
    });

    return {
      success: true,
      message: errors.length === 0 ? 'Validación exitosa' : 'Se encontraron errores',
      data: {
        success: errors.length === 0,
        errors,
        warnings,
        items,
        totalFilas: filaNum - 1,
        filasValidas: items.length
      }
    };

  } catch (error) {
    console.error('Error al validar archivo:', error);
    return {
      success: false,
      message: 'Error al procesar el archivo',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

// ==========================================
// PROCESAR IMPORTACIÓN MASIVA
// ==========================================

export async function procesarImportacionMasiva(
  pais: string,
  items: ValidatedItem[],
  tipoMovimiento: string,
  usuarioId: string
): Promise<ApiResponse<any>> {
  try {
    // Mapear items validados al formato de createMovimientosLote
    const itemsLote: ItemMovimientoTemporal[] = items.map(item => ({
      id_producto: item.id_producto,
      producto_sku: item.sku,
      producto_descripcion: item.descripcion,
      cantidad: item.cantidad,
      id_ubicacion_destino: item.id_ubicacion_destino,
      ubicacion_destino_nombre: item.ubicacion_destino_nombre,
      caja_destino_codigo: item.caja_destino_codigo ?? undefined,
      tipo_stock_destino: item.tipo_stock_destino,
      id_ubicacion_origen: undefined,
      id_caja_origen: undefined,
      tipo_stock_origen: undefined
    }));

    // Usar el primer proveedor (asumiendo que todos tienen el mismo proveedor en un lote)
    const idProveedor = items[0]?.id_proveedor;

    // Llamar a la función existente de creación de movimientos en lote
    const resultado = await createMovimientosLote(pais, {
      tipo_movimiento: tipoMovimiento as TipoMovimiento,
      items: itemsLote,
      id_proveedor: idProveedor,
      creado_por: usuarioId,
      tipo_ajuste: null,
      id_canal: null,
      numero_envio_full: null
    });

    return resultado;

  } catch (error) {
    console.error('Error al procesar importación masiva:', error);
    return {
      success: false,
      message: 'Error al procesar la importación',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

