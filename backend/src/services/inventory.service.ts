import { supabase } from '../config/supabase.js';
import { getSupabaseClient, normalizarPais } from '../utils/db-selector.js';
import type {
  StockGeneral,
  StockPorUbicacion,
  StockPorCaja,
  StockSuelto,
  Ubicacion,
  CreateUbicacionData,
  UpdateUbicacionData,
  Caja,
  CreateCajaData,
  UpdateCajaData,
  CajaConContenido,
  ProductoEnCajaDetalle,
  Stock,
  CreateStockData,
  UpdateStockData,
  AjusteStockData,
  ApiResponse
} from '../types/index.js';

// ==========================================
// INTERFACES PARA BÚSQUEDA DE STOCK
// ==========================================
export interface StockDisponible {
  id_ubicacion: number;
  ubicacion_nombre: string;
  cantidad_suelto: number;
  cajas: {
    id_caja: number;
    codigo_caja: string;
    cantidad: number;
    tipo: string;
  }[];
  es_bodega_oficina: boolean;
}

export interface BusquedaStockResponse {
  producto: {
    id_producto: number;
    sku: string;
    ean?: string;
    descripcion: string;
  };
  stock_total: number;
  stock_disponible: StockDisponible[];
  ubicacion_recomendada?: StockDisponible;
  stock_damaged?: StockDisponible[]; // Stock damaged disponible cuando no hay stock general
  tiene_stock_damaged?: boolean; // Flag para indicar si hay stock damaged
}

export interface ProductoEnCaja {
  id_producto: number;
  sku: string;
  ean?: string;
  descripcion: string;
  cantidad: number;
  tipo: string;
}

export interface BusquedaCajaResponse {
  caja: {
    id_caja: number;
    codigo_caja: string;
    id_ubicacion: number;
    ubicacion_nombre: string;
    estatus: string;
  };
  productos: ProductoEnCaja[];
  total_productos: number;
  es_mixta: boolean;
}

// ==========================================
// STOCK GENERAL - Vista consolidada
// ==========================================
export async function getStockGeneral(pais: string): Promise<StockGeneral[]> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    console.log(`📊 [INVENTORY] Obteniendo stock general para ${paisNormalizado}`);
    
    // Query para obtener stock total por producto
    const { data: stockData, error } = await db
      .from('stock')
      .select(`
        id_producto,
        cantidad,
        productos:id_producto (
          sku,
          ean,
          descripcion,
          modelo,
          marcas:id_marca (nombre),
          categorias:id_categoria (nombre)
        )
      `)
      .eq('tipo', 'general');

    if (error) {
      console.error(`❌ [INVENTORY] Error al obtener stock general:`, error);
      console.error(`❌ [INVENTORY] Error code:`, error.code);
      console.error(`❌ [INVENTORY] Error message:`, error.message);
      throw error;
    }
    
    console.log(`✅ [INVENTORY] Stock obtenido: ${stockData?.length || 0} registros`);

    // Agrupar por producto y sumar cantidades
    const stockMap = new Map<number, any>();

    stockData?.forEach((item: any) => {
      const idProducto = item.id_producto;
      
      if (!stockMap.has(idProducto)) {
        stockMap.set(idProducto, {
          id_producto: idProducto,
          sku: item.productos?.sku || '',
          ean: item.productos?.ean || '',
          descripcion: item.productos?.descripcion || '',
          modelo: item.productos?.modelo || '',
          marca: item.productos?.marcas?.nombre || '',
          categoria: item.productos?.categorias?.nombre || '',
          stock_total: 0,
          ubicaciones: new Set(),
          cajas_usadas: new Set(),
          sueltos: 0
        });
      }

      const stock = stockMap.get(idProducto);
      stock.stock_total += item.cantidad;
    });

    // Obtener conteo de ubicaciones, cajas y sueltos por producto
    const { data: ubicacionesData } = await db
      .from('stock')
      .select('id_producto, id_ubicacion, id_caja, cantidad')
      .eq('tipo', 'general');

    ubicacionesData?.forEach((item: any) => {
      if (stockMap.has(item.id_producto)) {
        const stock = stockMap.get(item.id_producto);
        if (item.id_ubicacion) stock.ubicaciones.add(item.id_ubicacion);
        if (item.id_caja) {
          stock.cajas_usadas.add(item.id_caja);
        } else {
          // Si no tiene caja, es suelto
          stock.sueltos += item.cantidad;
        }
      }
    });

    // Convertir Sets a números
    const result = Array.from(stockMap.values()).map(item => ({
      ...item,
      ubicaciones: item.ubicaciones.size,
      cajas_usadas: item.cajas_usadas.size,
      total_cajas: item.stock_total - item.sueltos, // Total en cajas
      total_sueltos: item.sueltos,
      ultimo_movimiento: new Date().toISOString().split('T')[0] // Placeholder
    }));

    return result;
  } catch (error) {
    console.error('Error en getStockGeneral:', error);
    throw error;
  }
}

// ==========================================
// RESUMEN POR UBICACIONES (para Dashboard)
// ==========================================
export async function getResumenUbicaciones(pais: string): Promise<any[]> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Obtener todas las ubicaciones
    const { data: ubicaciones, error: errorUbicaciones } = await db
      .from('ubicaciones')
      .select('id_ubicacion, nombre, tipo')
      .eq('activa', true)
      .order('nombre');

    if (errorUbicaciones) throw errorUbicaciones;

    // Obtener stock agrupado por ubicación
    const { data: stock, error: errorStock } = await db
      .from('stock')
      .select('id_ubicacion, cantidad, id_caja');

    if (errorStock) throw errorStock;

    // Crear resumen por ubicación
    const resumen = (ubicaciones || []).map((ubicacion: any) => {
      const stockUbicacion = stock?.filter((s: any) => s.id_ubicacion === ubicacion.id_ubicacion) || [];
      
      const totalPiezas = stockUbicacion.reduce((sum: number, s: any) => sum + s.cantidad, 0);
      const enCajas = stockUbicacion.filter((s: any) => s.id_caja !== null);
      const sueltos = stockUbicacion.filter((s: any) => s.id_caja === null);
      
      const totalEnCajas = enCajas.reduce((sum: number, s: any) => sum + s.cantidad, 0);
      const totalSueltos = sueltos.reduce((sum: number, s: any) => sum + s.cantidad, 0);
      const numCajas = new Set(enCajas.map((s: any) => s.id_caja)).size;

      return {
        id_ubicacion: ubicacion.id_ubicacion,
        nombre: ubicacion.nombre,
        tipo: ubicacion.tipo || 'otro',
        total_piezas: totalPiezas || 0,
        total_cajas: numCajas || 0,
        piezas_en_cajas: totalEnCajas || 0,
        piezas_sueltas: totalSueltos || 0,
        total_productos: stockUbicacion.length || 0
      };
    });

    return resumen;
  } catch (error) {
    console.error('Error en getResumenUbicaciones:', error);
    throw error;
  }
}

// ==========================================
// STOCK POR UBICACIÓN
// ==========================================
export async function getStockPorUbicacion(pais: string): Promise<StockPorUbicacion[]> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('stock')
      .select(`
        id_ubicacion,
        id_producto,
        cantidad,
        tipo,
        id_caja,
        ubicaciones:id_ubicacion (nombre),
        productos:id_producto (sku, descripcion)
      `);

    if (error) throw error;

    // Agrupar por ubicación y producto
    const stockMap = new Map<string, any>();

    data?.forEach((item: any) => {
      const key = `${item.id_ubicacion}-${item.id_producto}-${item.tipo}`;
      
      if (!stockMap.has(key)) {
        stockMap.set(key, {
          id_ubicacion: item.id_ubicacion,
          ubicacion: item.ubicaciones?.nombre || 'Desconocida',
          id_producto: item.id_producto,
          sku: item.productos?.sku || '',
          descripcion: item.productos?.descripcion || '',
          cantidad_en_ubicacion: 0,
          num_cajas: new Set(),
          tipo: item.tipo
        });
      }

      const stock = stockMap.get(key);
      stock.cantidad_en_ubicacion += item.cantidad;
      if (item.id_caja) stock.num_cajas.add(item.id_caja);
    });

    // Convertir Sets a números
    const result = Array.from(stockMap.values()).map(item => ({
      ...item,
      num_cajas: item.num_cajas.size
    }));

    return result;
  } catch (error) {
    console.error('Error en getStockPorUbicacion:', error);
    throw error;
  }
}

// ==========================================
// STOCK INDIVIDUAL POR UBICACIÓN (sin agrupar)
// ==========================================
export async function getStockIndividualPorUbicacion(pais: string, idUbicacion?: number): Promise<any[]> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    let query = db
      .from('stock')
      .select(`
        id_stock,
        id_producto,
        id_ubicacion,
        id_caja,
        id_proveedor_origen,
        cantidad,
        tipo,
        productos:id_producto (
          sku,
          ean,
          descripcion,
          modelo,
          marcas:id_marca (nombre)
        ),
        ubicaciones:id_ubicacion (nombre),
        cajas:id_caja (codigo_caja, estatus),
        proveedor_origen:proveedores!id_proveedor_origen(nombre)
      `);

    // Si se especifica ubicación, filtrar
    if (idUbicacion) {
      query = query.eq('id_ubicacion', idUbicacion);
    }

    query = query.order('id_ubicacion').order('id_producto');

    const { data, error } = await query;

    if (error) {
      console.error('Error en getStockIndividualPorUbicacion:', error);
      throw error;
    }

    const result = (data || []).map((item: any) => ({
      id_stock: item.id_stock,
      id_producto: item.id_producto,
      sku: item.productos?.sku || '',
      ean: item.productos?.ean || '',
      descripcion: item.productos?.descripcion || '',
      modelo: item.productos?.modelo || '',
      marca: item.productos?.marcas?.nombre || '',
      id_ubicacion: item.id_ubicacion,
      ubicacion: item.ubicaciones?.nombre || 'Desconocida',
      codigo_caja: item.cajas?.codigo_caja || null,
      estado_caja: item.cajas?.estatus || null,
      tipo: item.tipo,
      cantidad: item.cantidad,
      id_proveedor_origen: item.id_proveedor_origen || null,
      proveedor_origen_nombre: item.proveedor_origen?.nombre || null
    }));

    return result;
  } catch (error) {
    console.error('Error en getStockIndividualPorUbicacion:', error);
    throw error;
  }
}

// ==========================================
// STOCK POR CAJA
// ==========================================
export async function getStockPorCaja(pais: string): Promise<StockPorCaja[]> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('stock')
      .select(`
        id_caja,
        id_producto,
        cantidad,
        tipo,
        cajas:id_caja (
          codigo_caja,
          estatus,
          ubicaciones:id_ubicacion (nombre)
        ),
        productos:id_producto (sku, descripcion)
      `)
      .not('id_caja', 'is', null);

    if (error) throw error;

    const result: StockPorCaja[] = data?.map((item: any) => ({
      id_caja: item.id_caja!,
      codigo_caja: item.cajas?.codigo_caja || '',
      ubicacion: item.cajas?.ubicaciones?.nombre || 'Desconocida',
      id_producto: item.id_producto,
      sku: item.productos?.sku || '',
      descripcion: item.productos?.descripcion || '',
      cantidad: item.cantidad,
      tipo: item.tipo,
      estatus: item.cajas?.estatus || 'activa'
    })) || [];

    return result;
  } catch (error) {
    console.error('Error en getStockPorCaja:', error);
    throw error;
  }
}

// ==========================================
// STOCK SUELTO (sin caja)
// ==========================================
export async function getStockSuelto(pais: string): Promise<StockSuelto[]> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('stock')
      .select(`
        id_ubicacion,
        id_producto,
        cantidad,
        tipo,
        ubicaciones:id_ubicacion (nombre),
        productos:id_producto (sku, descripcion)
      `)
      .is('id_caja', null);

    if (error) throw error;

    const result: StockSuelto[] = data?.map((item: any) => ({
      id_ubicacion: item.id_ubicacion,
      ubicacion: item.ubicaciones?.nombre || 'Desconocida',
      id_producto: item.id_producto,
      sku: item.productos?.sku || '',
      descripcion: item.productos?.descripcion || '',
      cantidad: item.cantidad,
      tipo: item.tipo
    })) || [];

    return result;
  } catch (error) {
    console.error('Error en getStockSuelto:', error);
    throw error;
  }
}

// ==========================================
// AJUSTAR STOCK
// ==========================================
export async function ajustarStock(ajusteData: AjusteStockData): Promise<Stock> {
  try {
    const { 
      id_producto, 
      id_ubicacion, 
      id_caja, 
      tipo_movimiento, 
      cantidad, 
      tipo_stock = 'general' 
    } = ajusteData;

    // Buscar stock existente
    let query = supabase
      .from('stock')
      .select('*')
      .eq('id_producto', id_producto)
      .eq('id_ubicacion', id_ubicacion)
      .eq('tipo', tipo_stock);

    if (id_caja) {
      query = query.eq('id_caja', id_caja);
    } else {
      query = query.is('id_caja', null);
    }

    const { data: stockExistente, error: searchError } = await query.single();

    if (searchError && searchError.code !== 'PGRST116') {
      throw searchError;
    }

    let nuevaCantidad = 0;

    if (stockExistente) {
      // Stock existe - actualizar
      if (tipo_movimiento === 'entrada') {
        nuevaCantidad = stockExistente.cantidad + cantidad;
      } else if (tipo_movimiento === 'salida') {
        nuevaCantidad = Math.max(0, stockExistente.cantidad - cantidad);
      } else {
        nuevaCantidad = cantidad; // Ajuste manual
      }

      const { data, error } = await supabase
        .from('stock')
        .update({ 
          cantidad: nuevaCantidad,
          updated_at: new Date().toISOString()
        })
        .eq('id_stock', stockExistente.id_stock)
        .select()
        .single();

      if (error) throw error;
      return data;
    } else {
      // Stock no existe - crear
      if (tipo_movimiento === 'salida') {
        throw new Error('No se puede hacer una salida de stock que no existe');
      }

      nuevaCantidad = tipo_movimiento === 'ajuste' ? cantidad : cantidad;

      const { data, error } = await supabase
        .from('stock')
        .insert([{
          id_producto,
          id_ubicacion,
          id_caja: id_caja || null,
          cantidad: nuevaCantidad,
          tipo: tipo_stock
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    }
  } catch (error) {
    console.error('Error en ajustarStock:', error);
    throw error;
  }
}

// ==========================================
// GESTIÓN DE UBICACIONES
// ==========================================
export async function getAllUbicaciones(pais: string): Promise<Ubicacion[]> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('ubicaciones')
      .select('*')
      .order('nombre');

    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error('Error en getAllUbicaciones:', error);
    throw error;
  }
}

export async function createUbicacion(pais: string, ubicacionData: CreateUbicacionData): Promise<Ubicacion> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('ubicaciones')
      .insert([ubicacionData])
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error en createUbicacion:', error);
    throw error;
  }
}

export async function updateUbicacion(pais: string, id: number, updateData: UpdateUbicacionData): Promise<Ubicacion> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('ubicaciones')
      .update({
        ...updateData,
        updated_at: new Date().toISOString()
      })
      .eq('id_ubicacion', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error en updateUbicacion:', error);
    throw error;
  }
}

export async function deleteUbicacion(pais: string, id: number): Promise<boolean> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Verificar si hay stock en esta ubicación
    const { data: stockData } = await db
      .from('stock')
      .select('id_stock')
      .eq('id_ubicacion', id)
      .limit(1);

    if (stockData && stockData.length > 0) {
      throw new Error('No se puede eliminar una ubicación con stock');
    }

    const { error } = await db
      .from('ubicaciones')
      .delete()
      .eq('id_ubicacion', id);

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error en deleteUbicacion:', error);
    throw error;
  }
}

// ==========================================
// GESTIÓN DE CAJAS
// ==========================================
export async function getAllCajas(pais: string): Promise<Caja[]> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('cajas')
      .select('*')
      .order('codigo_caja');

    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error('Error en getAllCajas:', error);
    throw error;
  }
}

/**
 * Obtener todas las cajas con su contenido (productos dentro)
 * Incluye flag es_mixta para detectar cajas con 2+ productos
 */
export async function getCajasConContenido(pais: string): Promise<CajaConContenido[]> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // 1. Obtener todas las cajas con su ubicación
    const { data: cajas, error: errorCajas } = await db
      .from('cajas')
      .select(`
        id_caja,
        codigo_caja,
        id_ubicacion,
        estatus,
        ubicaciones:id_ubicacion (nombre)
      `)
      .order('codigo_caja');

    if (errorCajas) throw errorCajas;
    if (!cajas) return [];

    // 2. Para cada caja, obtener sus productos
    const cajasConContenido: CajaConContenido[] = await Promise.all(
      cajas.map(async (caja: any) => {
        // Buscar productos en la caja (solo tipo 'general', con cantidad > 0)
        const { data: stockData, error: errorStock } = await db
          .from('stock')
          .select(`
            id_producto,
            cantidad,
            productos:id_producto (
              sku,
              descripcion
            )
          `)
          .eq('id_caja', caja.id_caja)
          .eq('tipo', 'general')
          .gt('cantidad', 0);

        if (errorStock) {
          console.error(`Error al obtener stock de caja ${caja.id_caja}:`, errorStock);
        }

        // Mapear productos
        const productos: ProductoEnCajaDetalle[] = stockData?.map((item: any) => ({
          id_producto: item.id_producto,
          sku: item.productos?.sku || 'N/A',
          descripcion: item.productos?.descripcion || 'Sin descripción',
          cantidad: item.cantidad
        })) || [];

        const totalProductos = productos.length;
        const esMixta = totalProductos >= 2;

        return {
          id_caja: caja.id_caja,
          codigo_caja: caja.codigo_caja,
          id_ubicacion: caja.id_ubicacion,
          ubicacion_nombre: caja.ubicaciones?.nombre || 'Sin ubicación',
          estatus: caja.estatus,
          productos,
          es_mixta: esMixta,
          total_productos: totalProductos
        };
      })
    );

    return cajasConContenido;
  } catch (error) {
    console.error('Error en getCajasConContenido:', error);
    throw error;
  }
}

export async function createCaja(pais: string, cajaData: CreateCajaData): Promise<Caja> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('cajas')
      .insert([cajaData])
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error en createCaja:', error);
    throw error;
  }
}

export async function updateCaja(pais: string, id: number, updateData: UpdateCajaData): Promise<Caja> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('cajas')
      .update({
        ...updateData,
        updated_at: new Date().toISOString()
      })
      .eq('id_caja', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error en updateCaja:', error);
    throw error;
  }
}

export async function deleteCaja(pais: string, id: number): Promise<boolean> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Verificar si hay stock en esta caja
    const { data: stockData } = await db
      .from('stock')
      .select('id_stock')
      .eq('id_caja', id)
      .limit(1);

    if (stockData && stockData.length > 0) {
      throw new Error('No se puede eliminar una caja con stock');
    }

    const { error } = await db
      .from('cajas')
      .delete()
      .eq('id_caja', id);

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error en deleteCaja:', error);
    throw error;
  }
}

// ==========================================
// BÚSQUEDA INTELIGENTE DE STOCK
// ==========================================

/**
 * Buscar stock disponible de un producto con prioridad en Bodega Oficina
 */
export async function buscarStockProducto(pais: string, sku: string): Promise<ApiResponse<BusquedaStockResponse>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    const BODEGA_OFICINA_ID = 4;

    console.log('🔍 [INVENTORY] Buscando stock para SKU/EAN:', sku);

    // 1. Buscar producto por SKU o EAN (sin filtrar por estatus primero para debug)
    let { data: producto, error: errorProducto } = await db
      .from('productos')
      .select('id_producto, sku, ean, descripcion, estatus')
      .or(`sku.eq.${sku},ean.eq.${sku}`)
      .maybeSingle();

    console.log('📦 [INVENTORY] Producto encontrado (sin filtro estatus):', producto);
    console.log('❌ [INVENTORY] Error búsqueda producto:', errorProducto);

    // Si no se encuentra, intentar sin el filtro de estatus para debug
    if (errorProducto || !producto) {
      console.log('⚠️ [INVENTORY] No se encontró con estatus activo, buscando sin filtro...');
      const { data: productoInactivo } = await db
        .from('productos')
        .select('id_producto, sku, ean, descripcion, estatus')
        .or(`sku.eq.${sku},ean.eq.${sku}`)
        .maybeSingle();
      
      if (productoInactivo) {
        console.log('⚠️ [INVENTORY] Producto encontrado pero con estatus:', productoInactivo.estatus);
        return {
          success: false,
          message: `Producto encontrado pero está ${productoInactivo.estatus === 'inactivo' ? 'inactivo' : 'con estatus: ' + productoInactivo.estatus}`,
          error: 'PRODUCTO_INACTIVO'
        };
      }
      
      // Verificar si hay productos similares (para debug)
      const { data: productosSimilares } = await db
        .from('productos')
        .select('id_producto, sku, ean, descripcion')
        .or(`sku.ilike.%${sku}%,ean.ilike.%${sku}%`)
        .limit(5);
      
      if (productosSimilares && productosSimilares.length > 0) {
        console.log('🔍 [INVENTORY] Productos similares encontrados:', productosSimilares);
      }
      
      return {
        success: false,
        message: 'Producto no encontrado. Verifica el SKU o EAN',
        error: 'NOT_FOUND'
      };
    }

    // Verificar que el producto esté activo
    if (producto.estatus !== 'activo') {
      console.log('⚠️ [INVENTORY] Producto encontrado pero inactivo:', producto.estatus);
      return {
        success: false,
        message: `Producto encontrado pero está ${producto.estatus === 'inactivo' ? 'inactivo' : 'con estatus: ' + producto.estatus}`,
        error: 'PRODUCTO_INACTIVO'
      };
    }

    console.log('✅ [INVENTORY] Producto válido encontrado:', producto.sku);

    // 2. Buscar todo el stock del producto (solo tipo 'general', excluir reserva y merma)
    const { data: stockData, error: errorStock } = await db
      .from('stock')
      .select(`
        id_stock,
        cantidad,
        id_ubicacion,
        id_caja,
        tipo,
        ubicaciones:id_ubicacion (
          id_ubicacion,
          nombre
        ),
        cajas:id_caja (
          id_caja,
          codigo_caja,
          estatus
        )
      `)
      .eq('id_producto', producto.id_producto)
      .eq('tipo', 'general')
      .gt('cantidad', 0);

    console.log('📊 Stock encontrado:', stockData?.length, 'registros');
    console.log('❌ Error búsqueda stock:', errorStock);

    if (errorStock) throw errorStock;

    // 3. Agrupar por ubicación
    const ubicacionesMap = new Map<number, StockDisponible>();

    stockData?.forEach((item: any) => {
      const ubicacionId = item.id_ubicacion;
      const ubicacionNombre = item.ubicaciones?.nombre || 'Sin ubicación';

      if (!ubicacionesMap.has(ubicacionId)) {
        ubicacionesMap.set(ubicacionId, {
          id_ubicacion: ubicacionId,
          ubicacion_nombre: ubicacionNombre,
          cantidad_suelto: 0,
          cajas: [],
          es_bodega_oficina: ubicacionId === BODEGA_OFICINA_ID
        });
      }

      const ubicacion = ubicacionesMap.get(ubicacionId)!;

      // Si es suelto (id_caja es null)
      if (!item.id_caja) {
        ubicacion.cantidad_suelto += item.cantidad;
      } else {
        // Si es caja y está activa
        if (item.cajas?.estatus === 'activa') {
          ubicacion.cajas.push({
            id_caja: item.cajas.id_caja,
            codigo_caja: item.cajas.codigo_caja,
            cantidad: item.cantidad,
            tipo: item.tipo
          });
        }
      }
    });

    // 4. Convertir a array y ordenar (Bodega Oficina primero)
    const stockDisponible = Array.from(ubicacionesMap.values())
      .filter(u => u.cantidad_suelto > 0 || u.cajas.length > 0)
      .sort((a, b) => {
        if (a.es_bodega_oficina) return -1;
        if (b.es_bodega_oficina) return 1;
        return 0;
      });

    // 5. Calcular stock total
    const stockTotal = stockDisponible.reduce((sum, ub) => {
      const sueltosTotal = ub.cantidad_suelto;
      const cajasTotal = ub.cajas.reduce((s, c) => s + c.cantidad, 0);
      return sum + sueltosTotal + cajasTotal;
    }, 0);

    // 6. MEJORA: Ubicación recomendada con lógica inteligente mejorada
    // Prioridad:
    // 1. Bodega Oficina con sueltos
    // 2. Bodega Oficina con cajas (si no hay sueltos)
    // 3. Otras ubicaciones con sueltos
    // 4. Otras ubicaciones con cajas
    let ubicacionRecomendada: StockDisponible | undefined;
    
    // Buscar Bodega Oficina con sueltos
    const oficinaConSueltos = stockDisponible.find(u => u.es_bodega_oficina && u.cantidad_suelto > 0);
    if (oficinaConSueltos) {
      ubicacionRecomendada = oficinaConSueltos;
      console.log('⭐ [INVENTORY] Ubicación recomendada: Bodega Oficina con sueltos');
    } else {
      // Si no hay sueltos en oficina, buscar cajas en oficina
      const oficinaConCajas = stockDisponible.find(u => u.es_bodega_oficina && u.cajas.length > 0);
      if (oficinaConCajas) {
        ubicacionRecomendada = oficinaConCajas;
        console.log('⭐ [INVENTORY] Ubicación recomendada: Bodega Oficina con cajas (no hay sueltos)');
      } else {
        // Si no hay nada en oficina, buscar en otras ubicaciones (priorizar sueltos)
        const otrasUbicacionesConSueltos = stockDisponible.find(u => !u.es_bodega_oficina && u.cantidad_suelto > 0);
        if (otrasUbicacionesConSueltos) {
          ubicacionRecomendada = otrasUbicacionesConSueltos;
          console.log('⭐ [INVENTORY] Ubicación recomendada: Otra ubicación con sueltos (no hay stock en oficina)');
        } else {
          // Última opción: otras ubicaciones con cajas
          const otrasUbicacionesConCajas = stockDisponible.find(u => !u.es_bodega_oficina && u.cajas.length > 0);
          if (otrasUbicacionesConCajas) {
            ubicacionRecomendada = otrasUbicacionesConCajas;
            console.log('⭐ [INVENTORY] Ubicación recomendada: Otra ubicación con cajas (no hay stock en oficina)');
          } else {
            // Fallback: primera ubicación disponible
            ubicacionRecomendada = stockDisponible[0];
            console.log('⭐ [INVENTORY] Ubicación recomendada: Primera disponible (fallback)');
          }
        }
      }
    }

    console.log('✅ Stock total calculado:', stockTotal);
    console.log('📍 Ubicaciones con stock:', stockDisponible.length);
    console.log('⭐ Ubicación recomendada:', ubicacionRecomendada?.ubicacion_nombre);
    if (ubicacionRecomendada) {
      console.log('   - Sueltos:', ubicacionRecomendada.cantidad_suelto);
      console.log('   - Cajas:', ubicacionRecomendada.cajas.length);
    }

    // Si no hay stock general, buscar stock damaged
    let stockDamaged: StockDisponible[] = [];
    let tieneStockDamaged = false;
    
    if (stockTotal === 0) {
      console.log('⚠️ No hay stock general, buscando stock damaged...');
      
      // Buscar stock damaged
      const { data: stockDamagedData, error: errorDamaged } = await db
        .from('stock')
        .select(`
          id_stock,
          cantidad,
          id_ubicacion,
          id_caja,
          tipo,
          ubicaciones:id_ubicacion (
            id_ubicacion,
            nombre
          ),
          cajas:id_caja (
            id_caja,
            codigo_caja,
            estatus
          )
        `)
        .eq('id_producto', producto.id_producto)
        .eq('tipo', 'damaged')
        .gt('cantidad', 0);

      if (errorDamaged) {
        console.error('❌ Error al buscar stock damaged:', errorDamaged);
      } else if (stockDamagedData && stockDamagedData.length > 0) {
        console.log('✅ Stock damaged encontrado:', stockDamagedData.length, 'registros');
        console.log('📊 Datos de stock damaged:', JSON.stringify(stockDamagedData, null, 2));
        
        // Agrupar stock damaged por ubicación (similar a stock general)
        const ubicacionesDamagedMap = new Map<number, StockDisponible>();
        
        stockDamagedData.forEach((item: any) => {
          const ubicacionId = item.id_ubicacion;
          const ubicacionNombre = item.ubicaciones?.nombre || 'Sin ubicación';
          
          if (!ubicacionesDamagedMap.has(ubicacionId)) {
            ubicacionesDamagedMap.set(ubicacionId, {
              id_ubicacion: ubicacionId,
              ubicacion_nombre: ubicacionNombre,
              cantidad_suelto: 0,
              cajas: [],
              es_bodega_oficina: ubicacionId === BODEGA_OFICINA_ID
            });
          }
          
          const ubicacion = ubicacionesDamagedMap.get(ubicacionId)!;
          
          // Si es suelto (id_caja es null)
          if (!item.id_caja) {
            ubicacion.cantidad_suelto += item.cantidad;
            console.log(`  📦 Suelto damaged: ${item.cantidad} unidades en ${ubicacionNombre}`);
          } else {
            // Para stock damaged, incluir todas las cajas independientemente del estatus
            // (las cajas con stock damaged pueden estar inactivas)
            if (item.cajas) {
              ubicacion.cajas.push({
                id_caja: item.cajas.id_caja,
                codigo_caja: item.cajas.codigo_caja,
                cantidad: item.cantidad,
                tipo: item.tipo
              });
              console.log(`  📦 Caja damaged: ${item.cantidad} unidades en caja ${item.cajas.codigo_caja} (estatus: ${item.cajas.estatus}) en ${ubicacionNombre}`);
            } else {
              // Si no hay información de caja, crear una entrada básica
              ubicacion.cajas.push({
                id_caja: item.id_caja,
                codigo_caja: `Caja-${item.id_caja}`,
                cantidad: item.cantidad,
                tipo: item.tipo
              });
              console.log(`  📦 Caja damaged (sin info): ${item.cantidad} unidades en caja ID ${item.id_caja} en ${ubicacionNombre}`);
            }
          }
        });
        
        stockDamaged = Array.from(ubicacionesDamagedMap.values())
          .filter(u => u.cantidad_suelto > 0 || u.cajas.length > 0);
        
        tieneStockDamaged = stockDamaged.length > 0;
        
        if (tieneStockDamaged) {
          console.log('✅ Stock damaged disponible en', stockDamaged.length, 'ubicaciones');
          stockDamaged.forEach(ub => {
            console.log(`  📍 ${ub.ubicacion_nombre}: ${ub.cantidad_suelto} sueltos, ${ub.cajas.length} cajas`);
          });
        } else {
          console.log('⚠️ Stock damaged encontrado pero no hay ubicaciones válidas después del filtrado');
        }
      } else {
        console.log('⚠️ No se encontró stock damaged para este producto');
      }
    }

    return {
      success: true,
      message: 'Stock encontrado',
      data: {
        producto: {
          id_producto: producto.id_producto,
          sku: producto.sku,
          ean: producto.ean,
          descripcion: producto.descripcion
        },
        stock_total: stockTotal,
        stock_disponible: stockDisponible,
        ubicacion_recomendada: ubicacionRecomendada,
        stock_damaged: tieneStockDamaged ? stockDamaged : undefined,
        tiene_stock_damaged: tieneStockDamaged
      }
    };

  } catch (error) {
    console.error('Error en buscarStockProducto:', error);
    return {
      success: false,
      message: 'Error al buscar stock del producto',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

/**
 * Buscar caja por código y listar productos dentro
 */
export async function buscarCaja(pais: string, codigoCaja: string): Promise<ApiResponse<BusquedaCajaResponse>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    console.log('🔍 Buscando caja:', codigoCaja);

    // 1. Buscar la caja por código
    const { data: caja, error: errorCaja } = await db
      .from('cajas')
      .select(`
        id_caja,
        codigo_caja,
        id_ubicacion,
        estatus,
        ubicaciones:id_ubicacion (
          nombre
        )
      `)
      .eq('codigo_caja', codigoCaja)
      .single();

    console.log('📦 Caja encontrada:', caja);

    if (errorCaja || !caja) {
      return {
        success: false,
        message: 'Caja no encontrada',
        error: 'NOT_FOUND'
      };
    }

    // Validar que la caja esté activa
    if (caja.estatus !== 'activa') {
      return {
        success: false,
        message: `La caja está ${caja.estatus}. Solo se pueden usar cajas activas.`,
        error: 'INVALID_STATUS'
      };
    }

    // 2. Buscar productos en la caja (solo tipo 'general', excluir reserva y merma)
    const { data: stockData, error: errorStock } = await db
      .from('stock')
      .select(`
        id_producto,
        cantidad,
        tipo,
        productos:id_producto (
          id_producto,
          sku,
          ean,
          descripcion
        )
      `)
      .eq('id_caja', caja.id_caja)
      .eq('tipo', 'general')
      .gt('cantidad', 0);

    console.log('📊 Productos en caja:', stockData?.length);

    if (errorStock) throw errorStock;

    if (!stockData || stockData.length === 0) {
      return {
        success: false,
        message: 'La caja está vacía o no tiene stock disponible',
        error: 'EMPTY_BOX'
      };
    }

    // 3. Mapear productos
    const productos: ProductoEnCaja[] = stockData.map((item: any) => ({
      id_producto: item.productos.id_producto,
      sku: item.productos.sku,
      ean: item.productos.ean,
      descripcion: item.productos.descripcion,
      cantidad: item.cantidad,
      tipo: item.tipo
    }));

    const esMixta = productos.length > 1;

    console.log('✅ Caja procesada. Es mixta:', esMixta);

    return {
      success: true,
      message: esMixta ? 'Caja mixta encontrada' : 'Caja encontrada',
      data: {
        caja: {
          id_caja: caja.id_caja,
          codigo_caja: caja.codigo_caja,
          id_ubicacion: caja.id_ubicacion,
          ubicacion_nombre: (caja.ubicaciones as any)?.nombre || 'Sin ubicación',
          estatus: caja.estatus
        },
        productos,
        total_productos: productos.length,
        es_mixta: esMixta
      }
    };

  } catch (error) {
    console.error('Error en buscarCaja:', error);
    return {
      success: false,
      message: 'Error al buscar la caja',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

// ==========================================
// TOP PRODUCTOS POR STOCK (Dashboard)
// ==========================================
export async function getTopProductosPorStock(pais: string) {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Obtener todo el stock general agrupado por producto
    const { data: stockData, error } = await db
      .from('stock')
      .select(`
        id_producto,
        cantidad,
        id_ubicacion,
        productos:id_producto (
          sku,
          descripcion
        ),
        ubicaciones:id_ubicacion (
          nombre
        )
      `)
      .eq('tipo', 'general')
      .gt('cantidad', 0);

    if (error) throw error;

    // Agrupar por producto y sumar cantidades
    const productosMap = new Map<number, any>();

    stockData?.forEach((item: any) => {
      const idProducto = item.id_producto;
      
      if (!productosMap.has(idProducto)) {
        productosMap.set(idProducto, {
          id_producto: idProducto,
          sku: item.productos?.sku || '',
          descripcion: item.productos?.descripcion || '',
          stock_total: 0,
          ubicaciones: [] as string[]
        });
      }

      const producto = productosMap.get(idProducto);
      producto.stock_total += item.cantidad;
      
      // Agregar ubicación si no existe
      const ubicacionNombre = item.ubicaciones?.nombre;
      if (ubicacionNombre && !producto.ubicaciones.includes(ubicacionNombre)) {
        producto.ubicaciones.push(ubicacionNombre);
      }
    });

    // Convertir a array
    const productosArray = Array.from(productosMap.values());

    // Top 10 stock más BAJO: Solo productos con 1-4 piezas (STOCK CRÍTICO)
    const stockBajo = productosArray
      .filter(p => p.stock_total >= 1 && p.stock_total <= 4) // Solo entre 1 y 4 piezas
      .sort((a, b) => a.stock_total - b.stock_total)
      .slice(0, 10) // Top 10
      .map(p => ({
        ...p,
        ubicacion_principal: p.ubicaciones[0] || 'N/A',
        total_ubicaciones: p.ubicaciones.length
      }));

    // Top 10 stock más ALTO: Solo productos con 80-999 piezas
    const stockAlto = productosArray
      .filter(p => p.stock_total >= 80 && p.stock_total < 1000) // Entre 80 y 999 piezas
      .sort((a, b) => b.stock_total - a.stock_total)
      .slice(0, 10) // Top 10
      .map(p => ({
        ...p,
        ubicacion_principal: p.ubicaciones[0] || 'N/A',
        total_ubicaciones: p.ubicaciones.length
      }));

    // Top 10 stock ABUNDANTE: Solo productos con 1000+ piezas
    const stockAbundante = productosArray
      .filter(p => p.stock_total >= 1000) // 1000 piezas o más
      .sort((a, b) => b.stock_total - a.stock_total)
      .slice(0, 10) // Top 10
      .map(p => ({
        ...p,
        ubicacion_principal: p.ubicaciones[0] || 'N/A',
        total_ubicaciones: p.ubicaciones.length
      }));

    return {
      stock_bajo: stockBajo,
      stock_alto: stockAlto,
      stock_abundante: stockAbundante
    };
  } catch (error) {
    console.error('Error al obtener top productos por stock:', error);
    throw error;
  }
}
