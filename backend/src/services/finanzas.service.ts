import { supabase } from '../config/supabase.js';
import { getSupabaseClient, getSupabaseUsuarios, normalizarPais } from '../utils/db-selector.js';
import { getUsersDataMap } from '../utils/user-helper.js';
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

    // 3. Obtener datos de usuarios (email desde auth.users, nombre_completo desde perfiles)
    const usuariosMap = await getUsersDataMap(userIds);

    // 4. Mapear historial con datos de usuario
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
    try {
      const paisNormalizado = normalizarPais(pais);
      const db = getSupabaseClient(paisNormalizado);
      
      const { data, error } = await db
        .rpc('obtener_estadisticas_precio', { producto_id: idProducto });

      if (error) {
        // Si la función RPC no existe o hay un error, retornar null en lugar de lanzar error
        if (error.code === 'P0001' || 
            error.code === '42883' || 
            error.message?.includes('does not exist') ||
            error.message?.includes('function') ||
            error.message?.includes('not found')) {
          console.warn(`⚠️ [FINANZAS-${paisNormalizado}] Función RPC obtener_estadisticas_precio no encontrada para producto ${idProducto}`);
          return null;
        }
        console.error(`❌ [FINANZAS-${paisNormalizado}] Error al obtener estadísticas:`, error);
        return null; // Retornar null en lugar de lanzar error
      }

      return data?.[0] || null;
    } catch (error: any) {
      console.error(`❌ [FINANZAS-${normalizarPais(pais)}] Excepción al obtener estadísticas:`, error);
      return null; // Retornar null en lugar de lanzar error
    }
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
      // NOTA: Simplificamos la query para evitar problemas con relaciones que pueden no existir
      let stockData: any[] | null = null;
      try {
        const stockResult = await db
          .from('stock')
          .select('id_producto, cantidad')
          .eq('tipo', 'general');

        if (stockResult.error) {
          console.error(`❌ [FINANZAS-${paisNormalizado}] Error al obtener stock:`, stockResult.error);
          // Si la tabla no existe o hay un error, retornar valores por defecto
          if (stockResult.error.code === 'PGRST116' || 
              stockResult.error.message?.includes('does not exist') ||
              stockResult.error.message?.includes('relation') ||
              stockResult.error.code === '42P01') {
            console.warn(`⚠️ [FINANZAS-${paisNormalizado}] Tabla stock no encontrada, retornando valores por defecto`);
            return {
              valor_total_inventario: 0,
              total_productos_con_precio: 0,
              total_productos_sin_precio: 0,
              promedio_precio_productos: 0,
              total_piezas_inventario: 0,
              valor_promedio_por_pieza: 0,
              productos_alto_valor: 0
            };
          }
          throw stockResult.error;
        }
        stockData = stockResult.data;
      } catch (error: any) {
        console.error(`❌ [FINANZAS-${paisNormalizado}] Excepción al obtener stock:`, error);
        // Si es un error de tabla no encontrada, retornar valores por defecto
        if (error?.code === 'PGRST116' || 
            error?.code === '42P01' ||
            error?.message?.includes('does not exist') ||
            error?.message?.includes('relation')) {
          console.warn(`⚠️ [FINANZAS-${paisNormalizado}] Tabla stock no encontrada (excepción), retornando valores por defecto`);
          return {
            valor_total_inventario: 0,
            total_productos_con_precio: 0,
            total_productos_sin_precio: 0,
            promedio_precio_productos: 0,
            total_piezas_inventario: 0,
            valor_promedio_por_pieza: 0,
            productos_alto_valor: 0
          };
        }
        throw error;
      }

      // 2. Agrupar stock por producto
      const stockPorProducto = new Map<number, number>();
      if (stockData && stockData.length > 0) {
        stockData.forEach((item: any) => {
          // Filtrar valores null/undefined/inválidos
          if (item.id_producto && typeof item.id_producto === 'number' && !isNaN(item.id_producto) && item.id_producto > 0) {
            const current = stockPorProducto.get(item.id_producto) || 0;
            stockPorProducto.set(item.id_producto, current + (item.cantidad || 0));
          }
        });
      }

      // 3. Obtener los precios actuales de TODOS los productos en UNA SOLA query (OPTIMIZADO)
      // Filtrar valores null/undefined/inválidos del array
      const productIds = Array.from(stockPorProducto.keys())
        .filter(id => id !== null && id !== undefined && typeof id === 'number' && !isNaN(id) && id > 0);
      
      // Si no hay productos válidos, retornar valores por defecto
      if (productIds.length === 0) {
        console.log(`ℹ️ [FINANZAS-${paisNormalizado}] No hay productos con stock válido, retornando valores por defecto`);
        return {
          valor_total_inventario: 0,
          total_productos_con_precio: 0,
          total_productos_sin_precio: 0,
          promedio_precio_productos: 0,
          total_piezas_inventario: 0,
          valor_promedio_por_pieza: 0,
          productos_alto_valor: 0
        };
      }

      // OPTIMIZACIÓN: Obtener el precio más reciente de todos los productos en una sola query
      // Usar RPC o una query optimizada con DISTINCT ON
      // Primero, obtener todos los precios más recientes usando una query con window function
      // Como Supabase no soporta directamente DISTINCT ON en queries simples,
      // obtenemos todos los precios ordenados y los procesamos en memoria
      let allPreciosData: any[] | null = null;
      try {
        // Asegurarse de que productIds solo contiene números válidos
        const validProductIds = productIds.filter(id => 
          id !== null && 
          id !== undefined && 
          typeof id === 'number' && 
          !isNaN(id) && 
          id > 0
        );
        
        if (validProductIds.length === 0) {
          console.warn(`⚠️ [FINANZAS-${paisNormalizado}] No hay IDs de productos válidos para buscar precios`);
          allPreciosData = [];
        } else {
          const preciosResult = await db
            .from('historial_precios')
            .select('id_producto, precio, fecha_registro')
            .in('id_producto', validProductIds)
            .order('fecha_registro', { ascending: false });

          if (preciosResult.error) {
            console.error(`❌ [FINANZAS-${paisNormalizado}] Error al obtener precios:`, preciosResult.error);
            // Si la tabla no existe o hay error de tipo, continuar sin precios
            if (preciosResult.error.code === 'PGRST116' || 
                preciosResult.error.code === '42P01' ||
                preciosResult.error.code === '22P02' || // Error de tipo inválido
                preciosResult.error.message?.includes('does not exist') ||
                preciosResult.error.message?.includes('relation') ||
                preciosResult.error.message?.includes('invalid input syntax')) {
              console.warn(`⚠️ [FINANZAS-${paisNormalizado}] Error al obtener precios (tabla no encontrada o tipo inválido), continuando sin precios`);
              allPreciosData = []; // Continuar sin precios
            } else {
              throw preciosResult.error;
            }
          } else {
            allPreciosData = preciosResult.data;
          }
        }
      } catch (error: any) {
        console.error(`❌ [FINANZAS-${paisNormalizado}] Excepción al obtener precios:`, error);
        // Si es un error de tabla no encontrada o tipo inválido, continuar sin precios
        if (error?.code === 'PGRST116' || 
            error?.code === '42P01' ||
            error?.code === '22P02' || // Error de tipo inválido (null en integer)
            error?.message?.includes('does not exist') ||
            error?.message?.includes('relation') ||
            error?.message?.includes('invalid input syntax')) {
          console.warn(`⚠️ [FINANZAS-${paisNormalizado}] Error al obtener precios (excepción), continuando sin precios`);
          allPreciosData = []; // Continuar sin precios
        } else {
          throw error;
        }
      }

      // Agrupar por producto y quedarse solo con el precio más reciente (primero en la lista ordenada)
      const precioMasRecientePorProducto = new Map<number, number>();
      
      if (allPreciosData && allPreciosData.length > 0) {
        // Como ya están ordenados por fecha_registro DESC, el primer precio de cada producto es el más reciente
        const productosVistos = new Set<number>();
        allPreciosData.forEach((precioItem: any) => {
          if (!productosVistos.has(precioItem.id_producto) && precioItem.precio) {
            precioMasRecientePorProducto.set(precioItem.id_producto, precioItem.precio);
            productosVistos.add(precioItem.id_producto);
          }
        });
      }

      // 4. Calcular estadísticas procesando los datos en memoria (mucho más rápido)
      let valorTotalInventario = 0;
      let productosConPrecio = 0;
      let productosSinPrecio = 0;
      let sumaPrecios = 0;
      let productosAltoValor = 0;
      let totalPiezas = 0;

      for (const [idProducto, stock] of stockPorProducto.entries()) {
        totalPiezas += stock;
        const precio = precioMasRecientePorProducto.get(idProducto);

        if (precio && precio > 0) {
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
    } catch (error: any) {
      const paisNormalizado = normalizarPais(pais);
      console.error(`❌ [FINANZAS-${paisNormalizado}] Error al calcular estadísticas financieras:`, error);
      console.error(`❌ [FINANZAS-${paisNormalizado}] Error code:`, error?.code);
      console.error(`❌ [FINANZAS-${paisNormalizado}] Error message:`, error?.message);
      console.error(`❌ [FINANZAS-${paisNormalizado}] Error stack:`, error?.stack);
      console.error(`❌ [FINANZAS-${paisNormalizado}] Error completo:`, JSON.stringify(error, null, 2));
      
      // SIEMPRE retornar valores por defecto en lugar de lanzar error
      // Esto evita que el controlador reciba un error y devuelva 500
      console.warn(`⚠️ [FINANZAS-${paisNormalizado}] Error capturado, retornando valores por defecto`);
      return {
        valor_total_inventario: 0,
        total_productos_con_precio: 0,
        total_productos_sin_precio: 0,
        promedio_precio_productos: 0,
        total_piezas_inventario: 0,
        valor_promedio_por_pieza: 0,
        productos_alto_valor: 0
      };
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