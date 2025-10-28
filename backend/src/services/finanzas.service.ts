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
}