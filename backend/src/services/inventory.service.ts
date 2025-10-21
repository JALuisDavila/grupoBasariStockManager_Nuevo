import { supabase } from '../config/supabase.js';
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
  Stock,
  CreateStockData,
  UpdateStockData,
  AjusteStockData
} from '../types/index.js';

// ==========================================
// STOCK GENERAL - Vista consolidada
// ==========================================
export async function getStockGeneral(): Promise<StockGeneral[]> {
  try {
    // Query para obtener stock total por producto
    const { data: stockData, error } = await supabase
      .from('stock')
      .select(`
        id_producto,
        cantidad,
        productos:id_producto (
          sku,
          descripcion,
          marcas:id_marca (nombre),
          categorias:id_categoria (nombre)
        )
      `)
      .eq('tipo', 'general');

    if (error) throw error;

    // Agrupar por producto y sumar cantidades
    const stockMap = new Map<number, any>();

    stockData?.forEach((item: any) => {
      const idProducto = item.id_producto;
      
      if (!stockMap.has(idProducto)) {
        stockMap.set(idProducto, {
          id_producto: idProducto,
          sku: item.productos?.sku || '',
          descripcion: item.productos?.descripcion || '',
          stock_total: 0,
          ubicaciones: new Set(),
          cajas_usadas: new Set(),
          marca: item.productos?.marcas?.nombre,
          categoria: item.productos?.categorias?.nombre
        });
      }

      const stock = stockMap.get(idProducto);
      stock.stock_total += item.cantidad;
    });

    // Obtener conteo de ubicaciones y cajas por producto
    const { data: ubicacionesData } = await supabase
      .from('stock')
      .select('id_producto, id_ubicacion, id_caja')
      .eq('tipo', 'general');

    ubicacionesData?.forEach((item: any) => {
      if (stockMap.has(item.id_producto)) {
        const stock = stockMap.get(item.id_producto);
        if (item.id_ubicacion) stock.ubicaciones.add(item.id_ubicacion);
        if (item.id_caja) stock.cajas_usadas.add(item.id_caja);
      }
    });

    // Convertir Sets a números
    const result = Array.from(stockMap.values()).map(item => ({
      ...item,
      ubicaciones: item.ubicaciones.size,
      cajas_usadas: item.cajas_usadas.size,
      ultimo_movimiento: new Date().toISOString().split('T')[0] // Placeholder
    }));

    return result;
  } catch (error) {
    console.error('Error en getStockGeneral:', error);
    throw error;
  }
}

// ==========================================
// STOCK POR UBICACIÓN
// ==========================================
export async function getStockPorUbicacion(): Promise<StockPorUbicacion[]> {
  try {
    const { data, error } = await supabase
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
// STOCK POR CAJA
// ==========================================
export async function getStockPorCaja(): Promise<StockPorCaja[]> {
  try {
    const { data, error } = await supabase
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
export async function getStockSuelto(): Promise<StockSuelto[]> {
  try {
    const { data, error } = await supabase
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
export async function getAllUbicaciones(): Promise<Ubicacion[]> {
  try {
    const { data, error } = await supabase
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

export async function createUbicacion(ubicacionData: CreateUbicacionData): Promise<Ubicacion> {
  try {
    const { data, error } = await supabase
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

export async function updateUbicacion(id: number, updateData: UpdateUbicacionData): Promise<Ubicacion> {
  try {
    const { data, error } = await supabase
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

export async function deleteUbicacion(id: number): Promise<boolean> {
  try {
    // Verificar si hay stock en esta ubicación
    const { data: stockData } = await supabase
      .from('stock')
      .select('id_stock')
      .eq('id_ubicacion', id)
      .limit(1);

    if (stockData && stockData.length > 0) {
      throw new Error('No se puede eliminar una ubicación con stock');
    }

    const { error } = await supabase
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
export async function getAllCajas(): Promise<Caja[]> {
  try {
    const { data, error } = await supabase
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

export async function createCaja(cajaData: CreateCajaData): Promise<Caja> {
  try {
    const { data, error } = await supabase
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

export async function updateCaja(id: number, updateData: UpdateCajaData): Promise<Caja> {
  try {
    const { data, error } = await supabase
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

export async function deleteCaja(id: number): Promise<boolean> {
  try {
    // Verificar si hay stock en esta caja
    const { data: stockData } = await supabase
      .from('stock')
      .select('id_stock')
      .eq('id_caja', id)
      .limit(1);

    if (stockData && stockData.length > 0) {
      throw new Error('No se puede eliminar una caja con stock');
    }

    const { error } = await supabase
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

