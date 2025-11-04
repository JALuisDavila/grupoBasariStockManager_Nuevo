import { supabase } from '../config/supabase.js';
import { getSupabaseClient, getSupabaseUsuarios, normalizarPais } from '../utils/db-selector.js';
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
  static async crearPrecio(pais: string, data: CreatedHistorialPrecioResponse): Promise<HistorialPrecio> {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data: nuevoPrecio, error } = await db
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
    pais: string,
    idProducto: number, 
    filtros?: HistorialPreciosFiltros
  ): Promise<HistorialPrecio[]> {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    const dbUsuarios = getSupabaseUsuarios();  // Siempre México (usuarios centralizados)
    
    // 1. Obtener historial de precios de la BD del país
    let query = db
      .from('historial_precios')
      .select('*')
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

    if (!data || data.length === 0) {
      return [];
    }

    // 2. Obtener IDs únicos de usuarios
    const userIds = [...new Set(data.map((item: any) => item.id_usuario).filter(Boolean))];

    // 3. Obtener datos de usuarios desde BD centralizada (México)
    const { data: usuarios, error: errorUsuarios } = await dbUsuarios
      .from('usuarios_aceptados')
      .select('id, nombre_completo, email')
      .in('id', userIds);

    if (errorUsuarios) {
      console.error('Error al obtener usuarios:', errorUsuarios);
    }

    // 4. Crear mapa de usuarios para lookup rápido
    const usuariosMap = new Map(
      (usuarios || []).map((u: any) => [u.id, u])
    );

    // 5. Mapear historial con datos de usuario
    const historial = data.map((item: any) => {
      const usuario = usuariosMap.get(item.id_usuario);
      return {
        ...item,
        nombre_usuario: usuario?.nombre_completo || 'Usuario desconocido',
        email_usuario: usuario?.email || null
      };
    });

    return historial;
  }

  // ==========================================
  // OBTENER ESTADÍSTICAS DE PRECIO
  // ==========================================
  static async obtenerEstadisticasPrecio(pais: string, idProducto: number): Promise<EstadisticasPrecio | null> {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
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
    pais: string,
    idHistorial: number, 
    data: UpdatedHistorialPrecioResponse
  ): Promise<HistorialPrecio> {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data: precioActualizado, error } = await db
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
  static async eliminarPrecio(pais: string, idHistorial: number): Promise<void> {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { error } = await db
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
  static async obtenerEstadisticasFinancieras(pais: string): Promise<{
    valor_total_inventario: number;
    total_productos_con_precio: number;
    total_productos_sin_precio: number;
    promedio_precio_productos: number;
    total_piezas_inventario: number;
    valor_promedio_por_pieza: number;
    productos_alto_valor: number; // Productos con valor > $10,000
  }> {
    try {
      const paisNormalizado = normalizarPais(pais);
      const db = getSupabaseClient(paisNormalizado);
      
      // 1. Obtener stock general por producto
      const { data: stockData, error: stockError } = await db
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
        const { data: precioData } = await db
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

  // ==========================================
  // VALIDAR IMPORTACIÓN DE PRECIOS (antes de insertar)
  // ==========================================
  static async validarImportacionPrecios(
    pais: string,
    datos: Array<{ sku: string; precio: number; observaciones?: string; fecha_registro?: string; accion?: string }>
  ): Promise<{
    valido: boolean;
    total: number;
    datos_procesados: Array<{
      fila: number;
      sku: string;
      id_producto?: number;
      precio: number;
      observaciones?: string;
      fecha_registro?: string;
      accion: string;
      estado: 'ok' | 'error';
      mensaje?: string;
    }>;
    errores: Array<{ fila: number; sku: string; error: string }>;
  }> {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const datosProcessados: any[] = [];
    const errores: Array<{ fila: number; sku: string; error: string }> = [];

    console.log(`🔍 [VALIDAR IMPORTACIÓN] Validando ${datos.length} registros para ${pais}...`);

    for (let i = 0; i < datos.length; i++) {
      const fila = i + 2;
      const dato = datos[i];
      let estado: 'ok' | 'error' = 'ok';
      let mensaje = '';

      try {
        // 1. Validar SKU
        if (!dato.sku || dato.sku.trim() === '') {
          errores.push({ fila, sku: 'N/A', error: 'El SKU está vacío' });
          datosProcessados.push({ fila, sku: dato.sku, estado: 'error', mensaje: 'SKU vacío' });
          continue;
        }

        // 2. Validar precio
        if (!dato.precio || isNaN(dato.precio) || dato.precio <= 0) {
          errores.push({ fila, sku: dato.sku, error: 'El precio debe ser un número mayor a 0' });
          datosProcessados.push({ fila, sku: dato.sku, precio: dato.precio, estado: 'error', mensaje: 'Precio inválido' });
          continue;
        }

        // 3. Validar acción (si viene)
        const accionesValidas = ['registro', 'actualizacion', 'correccion'];
        const accion = dato.accion?.toLowerCase() || 'registro';
        
        if (!accionesValidas.includes(accion)) {
          errores.push({ fila, sku: dato.sku, error: `Acción inválida. Debe ser: ${accionesValidas.join(', ')}` });
          datosProcessados.push({ fila, sku: dato.sku, estado: 'error', mensaje: 'Acción no permitida' });
          continue;
        }

        // 4. Buscar producto por SKU
        const { data: producto, error: errorProducto } = await db
          .from('productos')
          .select('id_producto')
          .eq('sku', dato.sku)
          .single();

        if (errorProducto || !producto) {
          errores.push({ fila, sku: dato.sku, error: 'Producto no encontrado. Verifica que el SKU exista en la base de datos' });
          datosProcessados.push({ fila, sku: dato.sku, estado: 'error', mensaje: 'Producto no existe' });
          continue;
        }

        // 5. Validar fecha (si viene)
        let fechaRegistro = dato.fecha_registro;
        if (fechaRegistro) {
          const fecha = new Date(fechaRegistro);
          if (isNaN(fecha.getTime())) {
            errores.push({ fila, sku: dato.sku, error: 'Fecha inválida. Formato esperado: YYYY-MM-DD HH:MM:SS' });
            datosProcessados.push({ fila, sku: dato.sku, estado: 'error', mensaje: 'Fecha incorrecta' });
            continue;
          }
        }

        // Todo OK
        datosProcessados.push({
          fila,
          sku: dato.sku,
          id_producto: producto.id_producto,
          precio: dato.precio,
          observaciones: dato.observaciones,
          fecha_registro: fechaRegistro,
          accion,
          estado: 'ok',
          mensaje: '✓ Listo para importar'
        });

      } catch (error) {
        errores.push({
          fila,
          sku: dato.sku || 'N/A',
          error: 'Error inesperado al validar'
        });
        datosProcessados.push({ fila, sku: dato.sku, estado: 'error', mensaje: 'Error de sistema' });
      }
    }

    const valido = errores.length === 0;

    console.log(`${valido ? '✅' : '⚠️'} [VALIDAR] ${datosProcessados.filter(d => d.estado === 'ok').length} OK, ${errores.length} errores`);

    return {
      valido,
      total: datos.length,
      datos_procesados: datosProcessados,
      errores
    };
  }

  // ==========================================
  // IMPORTACIÓN MASIVA DE PRECIOS (TRANSACCIONAL)
  // ==========================================
  static async importarPreciosMasivo(
    pais: string,
    datos: Array<{ sku: string; precio: number; observaciones?: string; fecha_registro?: string; accion?: string }>,
    idUsuario: string
  ): Promise<{
    exitosos: number;
    total: number;
    errores: Array<{ fila: number; sku: string; error: string }>;
  }> {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);

    console.log(`📊 [IMPORTAR PRECIOS] Iniciando importación TRANSACCIONAL de ${datos.length} registros para ${pais}...`);

    // ==========================================
    // FASE 1: VALIDAR TODO PRIMERO (All-or-Nothing)
    // ==========================================
    const validacion = await this.validarImportacionPrecios(pais, datos);

    if (!validacion.valido) {
      console.log(`❌ [IMPORTAR] Validación falló. ${validacion.errores.length} errores encontrados. NO SE INSERTÓ NADA.`);
      return {
        exitosos: 0,
        total: validacion.total,
        errores: validacion.errores
      };
    }

    // ==========================================
    // FASE 2: PREPARAR DATOS PARA INSERCIÓN EN BATCH
    // ==========================================
    const registrosParaInsertar = validacion.datos_procesados
      .filter(d => d.estado === 'ok')
      .map(dato => ({
        id_producto: dato.id_producto!,
        precio: dato.precio,
        observaciones: dato.observaciones || null,
        fecha_registro: dato.fecha_registro || new Date().toISOString(),
        id_usuario: idUsuario,
        accion: dato.accion
      }));

    console.log(`📤 [IMPORTAR] Insertando ${registrosParaInsertar.length} registros en batch...`);

    // ==========================================
    // FASE 3: INSERCIÓN EN BATCH (TRANSACCIONAL)
    // ==========================================
    try {
      const { data, error } = await db
        .from('historial_precios')
        .insert(registrosParaInsertar);

      if (error) {
        // Si falla UNO, falla TODO
        console.error(`❌ [IMPORTAR] Error en batch insert:`, error);
        throw new Error(`Error en la importación: ${error.message}. NO SE INSERTÓ NINGÚN REGISTRO.`);
      }

      console.log(`✅ [IMPORTAR] ${registrosParaInsertar.length} registros insertados exitosamente`);

      return {
        exitosos: registrosParaInsertar.length,
        total: datos.length,
        errores: []
      };

    } catch (error) {
      console.error(`❌ [IMPORTAR] Error fatal:`, error);
      
      return {
        exitosos: 0,
        total: datos.length,
        errores: [{
          fila: 0,
          sku: 'SISTEMA',
          error: error instanceof Error ? error.message : 'Error al insertar en la base de datos'
        }]
      };
    }
  }
}