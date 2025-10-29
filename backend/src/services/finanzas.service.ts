import { supabase } from '../config/supabase.js';
import {
  HistorialPrecio,
  CreatedHistorialPrecioResponse,
  UpdatedHistorialPrecioResponse,
  EstadisticasPrecio,
  HistorialPreciosFiltros
} from '../types/index.js';

export class FinanzasService {
  // ==========================================
  // CREAR NUEVO PRECIO
  // ==========================================
  static async crearPrecio(data: CreatedHistorialPrecioResponse): Promise<HistorialPrecio> {
    const { data: nuevoPrecio, error } = await supabase
      .from('historial_precios')
      .insert([data])
      .select()
      .single();

    if (error) {
      throw new Error(`Error al crear precio: ${error.message}`);
    }

    return nuevoPrecio;
  }

  // ==========================================
  // OBTENER HISTORIAL POR PRODUCTO
  // ==========================================
  static async obtenerHistorialPorProducto(
    idProducto: number, 
    filtros?: HistorialPreciosFiltros
  ): Promise<HistorialPrecio[]> {
    let query = supabase
      .from('historial_precios')
      .select(`
        *,
        usuario:usuarios_aceptados(id, nombre_completo, email)
      `)
      .eq('id_producto', idProducto)
      .order('fecha_registro', { ascending: false });

    // Aplicar filtros si existen
    if (filtros?.fecha_desde) {
      query = query.gte('fecha_registro', filtros.fecha_desde);
    }
    if (filtros?.fecha_hasta) {
      query = query.lte('fecha_registro', filtros.fecha_hasta);
    }
    if (filtros?.accion) {
      query = query.eq('accion', filtros.accion);
    }
    if (filtros?.id_usuario) {
      query = query.eq('id_usuario', filtros.id_usuario);
    }

    const { data, error } = await query;

    if (error) {
      throw new Error(`Error al obtener historial: ${error.message}`);
    }

    // Mapear los datos para incluir nombre de usuario
    const historial = (data || []).map((item: any) => ({
      ...item,
      nombre_usuario: item.usuario?.nombre_completo || item.nombre_usuario || null
    }));

    return historial;
  }

  // ==========================================
  // OBTENER ESTADÍSTICAS DE PRECIO
  // ==========================================
  static async obtenerEstadisticasPrecio(idProducto: number): Promise<EstadisticasPrecio | null> {
    const { data, error } = await supabase
      .rpc('obtener_estadisticas_precio', { producto_id: idProducto });

    if (error) {
      throw new Error(`Error al obtener estadísticas: ${error.message}`);
    }

    return data?.[0] || null;
  }

  // ==========================================
  // ACTUALIZAR PRECIO
  // ==========================================
  static async actualizarPrecio(
    idHistorial: number, 
    data: UpdatedHistorialPrecioResponse
  ): Promise<HistorialPrecio> {
    const { data: precioActualizado, error } = await supabase
      .from('historial_precios')
      .update(data)
      .eq('id', idHistorial)
      .select()
      .single();

    if (error) {
      throw new Error(`Error al actualizar precio: ${error.message}`);
    }

    return precioActualizado;
  }

  // ==========================================
  // ELIMINAR PRECIO
  // ==========================================
  static async eliminarPrecio(idHistorial: number): Promise<void> {
    const { error } = await supabase
      .from('historial_precios')
      .delete()
      .eq('id', idHistorial);

    if (error) {
      throw new Error(`Error al eliminar precio: ${error.message}`);
    }
  }

  // ==========================================
  // OBTENER ESTADÍSTICAS FINANCIERAS DEL INVENTARIO
  // ==========================================
  static async obtenerEstadisticasFinancieras(): Promise<{
    valor_total_inventario: number;
    total_productos_con_precio: number;
    total_productos_sin_precio: number;
    promedio_precio_productos: number;
    total_piezas_inventario: number;
    valor_promedio_por_pieza: number;
    productos_alto_valor: number; // Productos con valor > $10,000
  }> {
    try {
      // 1. Obtener stock general por producto
      const { data: stockData, error: stockError } = await supabase
        .from('stock')
        .select(`
          id_producto,
          cantidad,
          productos:id_producto (
            sku,
            descripcion
          )
        `)
        .eq('tipo', 'general');

      if (stockError) throw stockError;

      // 2. Agrupar stock por producto
      const stockPorProducto = new Map<number, number>();
      stockData?.forEach((item: any) => {
        const current = stockPorProducto.get(item.id_producto) || 0;
        stockPorProducto.set(item.id_producto, current + item.cantidad);
      });

      // 3. Obtener los precios actuales de cada producto
      const productIds = Array.from(stockPorProducto.keys());
      
      // Para cada producto, obtener su precio más reciente
      let valorTotalInventario = 0;
      let productosConPrecio = 0;
      let productosSinPrecio = 0;
      let sumaPrecios = 0;
      let productosAltoValor = 0;
      let totalPiezas = 0;

      for (const idProducto of productIds) {
        const stock = stockPorProducto.get(idProducto) || 0;
        totalPiezas += stock;

        // Obtener el precio más reciente de este producto
        const { data: precioData } = await supabase
          .from('historial_precios')
          .select('precio')
          .eq('id_producto', idProducto)
          .order('fecha_registro', { ascending: false })
          .limit(1)
          .single();

        if (precioData && precioData.precio) {
          const precio = precioData.precio;
          const valorProducto = stock * precio;
          valorTotalInventario += valorProducto;
          productosConPrecio++;
          sumaPrecios += precio;

          // Productos con valor alto (> $10,000)
          if (valorProducto > 10000) {
            productosAltoValor++;
          }
        } else {
          productosSinPrecio++;
        }
      }

      const promedioPrecio = productosConPrecio > 0 ? sumaPrecios / productosConPrecio : 0;
      const valorPromedioPorPieza = totalPiezas > 0 ? valorTotalInventario / totalPiezas : 0;

      return {
        valor_total_inventario: valorTotalInventario,
        total_productos_con_precio: productosConPrecio,
        total_productos_sin_precio: productosSinPrecio,
        promedio_precio_productos: promedioPrecio,
        total_piezas_inventario: totalPiezas,
        valor_promedio_por_pieza: valorPromedioPorPieza,
        productos_alto_valor: productosAltoValor
      };
    } catch (error) {
      console.error('Error al calcular estadísticas financieras:', error);
      throw error;
    }
  }
}