// ==========================================
// SERVICE: MOVIMIENTOS DE INVENTARIO
// ==========================================
import { supabase } from '../config/supabase.js';
import { getSupabaseClient, getSupabaseUsuarios, normalizarPais } from '../utils/db-selector.js';
import { getUsersDataMap } from '../utils/user-helper.js';
import { buscarStockProducto, type StockDisponible } from './inventory.service.js';
import { getProductBySku } from './products.service.js';
import type {
  Movimiento,
  MovimientoCompleto,
  CreateMovimientoData,
  UpdateMovimientoData,
  CreateMovimientosLoteData,
  MovimientosFiltros,
  MovimientosCreatedResponse,
  TipoMovimiento
} from '../types/index.js';

// ==========================================
// MAPEO DE TIPOS DE MOVIMIENTO (COLOMBIA)
// ==========================================
/**
 * Mapea los tipos de movimiento específicos de Colombia a los tipos base
 * que tienen la lógica implementada. Esto permite usar nombres diferentes
 * sin duplicar código.
 * 
 * ALIAS DE COLOMBIA:
 * - ingreso_china       → ingreso_mercancia
 * - ingreso_mexico_col  → ingreso_mercancia
 * - compra_nacional     → ingreso_mercancia
 * - salida_mexico       → ventas (no pide número de guía)
 */
function mapearTipoMovimiento(tipo: TipoMovimiento): TipoMovimiento {
  // Tipos de Colombia que usan lógica de ingreso_mercancia
  if (['ingreso_china', 'ingreso_mexico_col', 'compra_nacional'].includes(tipo)) {
    return 'ingreso_mercancia';
  }
  
  // Tipo de Colombia que usa lógica de ventas (no pide número de guía)
  if (tipo === 'salida_mexico') {
    return 'ventas';
  }
  
  // El resto mantiene su tipo original
  return tipo;
}

// ==========================================
// OBTENER TODOS LOS MOVIMIENTOS
// ==========================================
export async function getAllMovimientos(pais: string, filtros?: MovimientosFiltros): Promise<MovimientoCompleto[]> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Query sin hints de FK (compatible con cualquier BD)
    let query = db
      .from('movimientos')
      .select('*')
      .order('fecha_creacion', { ascending: false });

    // Aplicar filtros
    if (filtros?.estado) {
      query = query.eq('estado', filtros.estado);
    }
    if (filtros?.tipo_movimiento) {
      query = query.eq('tipo_movimiento', filtros.tipo_movimiento);
    }
    if (filtros?.id_producto) {
      query = query.eq('id_producto', filtros.id_producto);
    }
    if (filtros?.id_ubicacion_origen) {
      query = query.eq('id_ubicacion_origen', filtros.id_ubicacion_origen);
    }
    if (filtros?.id_ubicacion_destino) {
      query = query.eq('id_ubicacion_destino', filtros.id_ubicacion_destino);
    }
    if (filtros?.fecha_desde) {
      query = query.gte('fecha_creacion', filtros.fecha_desde);
    }
    if (filtros?.fecha_hasta) {
      query = query.lte('fecha_creacion', filtros.fecha_hasta);
    }
    if (filtros?.creado_por) {
      query = query.eq('creado_por', filtros.creado_por);
    }
    if (filtros?.aprobado_por) {
      query = query.eq('aprobado_por', filtros.aprobado_por);
    }
    if (filtros?.numero_envio_full) {
      query = query.eq('numero_envio_full', filtros.numero_envio_full);
    }

    const { data: movimientos, error } = await query;

    if (error) throw error;
    if (!movimientos || movimientos.length === 0) {
      return [];
    }

    // Obtener IDs únicos para hacer queries manuales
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

    // Obtener datos relacionados en paralelo
    const [productosData, ubicacionesData, cajasData, proveedoresData, canalesData, usuariosData] = await Promise.all([
      productIds.size > 0 ? db.from('productos').select('id_producto, sku, descripcion').in('id_producto', Array.from(productIds)) : Promise.resolve({ data: [], error: null }),
      ubicacionIds.size > 0 ? db.from('ubicaciones').select('id_ubicacion, nombre').in('id_ubicacion', Array.from(ubicacionIds)) : Promise.resolve({ data: [], error: null }),
      cajaIds.size > 0 ? db.from('cajas').select('id_caja, codigo_caja').in('id_caja', Array.from(cajaIds)) : Promise.resolve({ data: [], error: null }),
      proveedorIds.size > 0 ? db.from('proveedores').select('id_proveedor, nombre').in('id_proveedor', Array.from(proveedorIds)) : Promise.resolve({ data: [], error: null }),
      canalIds.size > 0 ? db.from('canales').select('id_canal, nombre').in('id_canal', Array.from(canalIds)) : Promise.resolve({ data: [], error: null }),
      userIds.size > 0 ? getUsersDataMap(Array.from(userIds)) : Promise.resolve(new Map())
    ]);

    // Verificar errores en las consultas
    if (productosData.error) {
      console.error('❌ Error al obtener productos:', productosData.error);
      console.error('📋 IDs de productos buscados:', Array.from(productIds));
    }
    if (ubicacionesData.error) {
      console.error('❌ Error al obtener ubicaciones:', ubicacionesData.error);
    }
    if (cajasData.error) {
      console.error('❌ Error al obtener cajas:', cajasData.error);
    }
    if (proveedoresData.error) {
      console.error('❌ Error al obtener proveedores:', proveedoresData.error);
    }
    if (canalesData.error) {
      console.error('❌ Error al obtener canales:', canalesData.error);
    }

    // Logs de depuración
    if (productIds.size > 0) {
      console.log('🔍 [DEBUG] Buscando productos con IDs:', Array.from(productIds));
      console.log('📦 [DEBUG] Productos encontrados:', productosData.data?.length || 0);
      if (productosData.data && productosData.data.length > 0) {
        console.log('✅ [DEBUG] Primeros productos:', productosData.data.slice(0, 3).map((p: any) => ({ id: p.id_producto, sku: p.sku })));
      }
    }

    // Crear mapas para búsqueda rápida
    // IMPORTANTE: Asegurar que los tipos coincidan (convertir a número si es necesario)
    const productosMap = new Map((productosData.data || []).map((p: any) => {
      const id = typeof p.id_producto === 'string' ? parseInt(p.id_producto, 10) : p.id_producto;
      return [id, p];
    }));
    const ubicacionesMap = new Map((ubicacionesData.data || []).map((u: any) => [u.id_ubicacion, u]));
    const cajasMap = new Map((cajasData.data || []).map((c: any) => [c.id_caja, c]));
    const proveedoresMap = new Map((proveedoresData.data || []).map((p: any) => [p.id_proveedor, p]));
    const canalesMap = new Map((canalesData.data || []).map((c: any) => [c.id_canal, c]));
    
    // usuariosData ahora es un Map, no un array
    const datosUsuarios = usuariosData as Map<string, { email: string; nombre_completo: string | null }>;

    // Mapear movimientos con datos relacionados
    const movimientosCompletos: MovimientoCompleto[] = movimientos.map((mov: any) => {
      // Normalizar id_producto para búsqueda en el Map (asegurar tipo consistente)
      const idProductoNormalizado = mov.id_producto ? (typeof mov.id_producto === 'string' ? parseInt(mov.id_producto, 10) : mov.id_producto) : null;
      const producto = idProductoNormalizado ? productosMap.get(idProductoNormalizado) : null;
      
      // Log de depuración si no se encuentra el producto
      if (mov.id_producto && !producto) {
        console.warn(`⚠️ [DEBUG] Producto no encontrado para id_producto: ${mov.id_producto} (tipo: ${typeof mov.id_producto}, normalizado: ${idProductoNormalizado})`);
        console.warn(`📋 [DEBUG] IDs en el Map:`, Array.from(productosMap.keys()));
      }
      
      const ubicacionOrigen = ubicacionesMap.get(mov.id_ubicacion_origen);
      const ubicacionDestino = ubicacionesMap.get(mov.id_ubicacion_destino);
      const cajaOrigen = cajasMap.get(mov.id_caja_origen);
      const cajaDestino = cajasMap.get(mov.id_caja_destino);
      const proveedor = proveedoresMap.get(mov.id_proveedor);
      const canal = canalesMap.get(mov.id_canal);
      const usuarioCreador = datosUsuarios.get(mov.creado_por) || { email: '', nombre_completo: null };
      const usuarioAprobador = datosUsuarios.get(mov.aprobado_por) || { email: '', nombre_completo: null };
      
      return {
        ...mov,
        producto_sku: producto?.sku || null,
        producto_descripcion: producto?.descripcion || null,
        ubicacion_origen_nombre: ubicacionOrigen?.nombre,
        ubicacion_destino_nombre: ubicacionDestino?.nombre,
        caja_origen_codigo: cajaOrigen?.codigo_caja,
        caja_destino_codigo: cajaDestino?.codigo_caja,
        proveedor_nombre: proveedor?.nombre,
        canal_nombre: canal?.nombre,
        creado_por_email: usuarioCreador.email,
        creado_por_nombre: usuarioCreador.nombre_completo,
        aprobado_por_email: usuarioAprobador.email,
        aprobado_por_nombre: usuarioAprobador.nombre_completo
      };
    });

    return movimientosCompletos;
  } catch (error: any) {
    console.error('❌ Error al obtener movimientos:', error);
    throw error;
  }
}

// ==========================================
// OBTENER MOVIMIENTO POR ID
// ==========================================
export async function getMovimientoById(pais: string, id: number): Promise<MovimientoCompleto | null> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data: movimiento, error } = await db
      .from('movimientos')
      .select('*')
      .eq('id_movimiento', id)
      .single();

    if (error) throw error;
    if (!movimiento) return null;

    // Obtener datos relacionados en paralelo
    const [productoData, ubicOrigenData, ubicDestinoData, cajaOrigenData, cajaDestinoData, proveedorData, canalData, usuariosData] = await Promise.all([
      movimiento.id_producto ? db.from('productos').select('sku, descripcion').eq('id_producto', movimiento.id_producto).single() : Promise.resolve({ data: null }),
      movimiento.id_ubicacion_origen ? db.from('ubicaciones').select('nombre').eq('id_ubicacion', movimiento.id_ubicacion_origen).single() : Promise.resolve({ data: null }),
      movimiento.id_ubicacion_destino ? db.from('ubicaciones').select('nombre').eq('id_ubicacion', movimiento.id_ubicacion_destino).single() : Promise.resolve({ data: null }),
      movimiento.id_caja_origen ? db.from('cajas').select('codigo_caja').eq('id_caja', movimiento.id_caja_origen).single() : Promise.resolve({ data: null }),
      movimiento.id_caja_destino ? db.from('cajas').select('codigo_caja').eq('id_caja', movimiento.id_caja_destino).single() : Promise.resolve({ data: null }),
      movimiento.id_proveedor ? db.from('proveedores').select('nombre').eq('id_proveedor', movimiento.id_proveedor).single() : Promise.resolve({ data: null }),
      movimiento.id_canal ? db.from('canales').select('nombre').eq('id_canal', movimiento.id_canal).single() : Promise.resolve({ data: null }),
      (movimiento.creado_por || movimiento.aprobado_por) ? getUsersDataMap([movimiento.creado_por, movimiento.aprobado_por].filter(Boolean) as string[]) : Promise.resolve(new Map())
    ]);

    const usuariosMap = usuariosData as Map<string, { email: string; nombre_completo: string | null }>;
    const usuarioCreador = usuariosMap.get(movimiento.creado_por) || { email: '', nombre_completo: null };
    const usuarioAprobador = usuariosMap.get(movimiento.aprobado_por) || { email: '', nombre_completo: null };

    const movimientoCompleto: MovimientoCompleto = {
      ...movimiento,
      producto_sku: productoData.data?.sku,
      producto_descripcion: productoData.data?.descripcion,
      ubicacion_origen_nombre: ubicOrigenData.data?.nombre,
      ubicacion_destino_nombre: ubicDestinoData.data?.nombre,
      caja_origen_codigo: cajaOrigenData.data?.codigo_caja,
      caja_destino_codigo: cajaDestinoData.data?.codigo_caja,
      proveedor_nombre: proveedorData.data?.nombre,
      canal_nombre: canalData.data?.nombre,
      creado_por_email: usuarioCreador.email,
      creado_por_nombre: usuarioCreador.nombre_completo,
      aprobado_por_email: usuarioAprobador.email,
      aprobado_por_nombre: usuarioAprobador.nombre_completo
    };

    return movimientoCompleto;
  } catch (error) {
    console.error(`Error al obtener movimiento ${id}:`, error);
    throw error;
  }
}

// ==========================================
// CREAR UN SOLO MOVIMIENTO
// ==========================================
export async function createMovimiento(pais: string, movimientoData: CreateMovimientoData): Promise<Movimiento> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // El sistema siempre asigna automáticamente aprobado_por y fecha_aprobacion
    // aprobado_por = creado_por (el usuario que crea el movimiento es quien lo aprueba)
    // fecha_aprobacion = fecha actual
    movimientoData.aprobado_por = movimientoData.creado_por;
    movimientoData.fecha_aprobacion = new Date().toISOString();
    
    const { data, error } = await db
      .from('movimientos')
      .insert([movimientoData])
      .select()
      .single();

    if (error) throw error;

    return data;
  } catch (error) {
    console.error('Error al crear movimiento:', error);
    throw error;
  }
}

// ==========================================
// CREAR MÚLTIPLES MOVIMIENTOS (LOTE)
// ==========================================
export async function createMovimientosLote(
  pais: string,
  loteData: CreateMovimientosLoteData
): Promise<MovimientosCreatedResponse> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { 
      tipo_movimiento, 
      tipo_ajuste, 
      id_proveedor, 
      id_canal, 
      numero_envio_full, 
      motivo,
      items, 
      creado_por 
    } = loteData;

    // Mapear tipos de Colombia a tipos base (para validaciones y lógica)
    const tipoMapeado = mapearTipoMovimiento(tipo_movimiento);

    // VALIDACIÓN PREVIA PARA MOVIMIENTOS DE SALIDA
    // Verificar que el producto existe y tiene stock disponible
    const movimientosDeSalida = ['ventas', 'salida_full', 'salida_consigna', 'salida_consigna_bw'];
    if (movimientosDeSalida.includes(tipoMapeado)) {
      console.log('🔍 [VALIDACIÓN] Validando productos y stock para movimientos de salida...');
      
      for (const item of items) {
        // 1. Validar que el producto existe
        const { data: producto, error: errorProducto } = await db
          .from('productos')
          .select('id_producto, sku, ean, descripcion, estatus')
          .eq('id_producto', item.id_producto)
          .single();

        if (errorProducto || !producto) {
          throw new Error(`Producto con ID ${item.id_producto} no encontrado. Verifica el SKU o EAN.`);
        }

        if (producto.estatus !== 'activo') {
          throw new Error(`Producto ${producto.sku} está ${producto.estatus === 'inactivo' ? 'inactivo' : 'con estatus: ' + producto.estatus}`);
        }

        // 2. Validar que tiene ubicación de origen
        if (!item.id_ubicacion_origen) {
          throw new Error(`El producto ${producto.sku} requiere una ubicación de origen para movimientos de salida`);
        }

        // 3. Validar stock disponible (sumando todos los registros que coincidan)
        let queryStock = db
          .from('stock')
          .select('cantidad, id_caja')
          .eq('id_producto', item.id_producto)
          .eq('id_ubicacion', item.id_ubicacion_origen)
          .eq('tipo', 'general');

        // Si hay caja, filtrar por id_caja; si no, buscar sueltos (id_caja IS NULL)
        if (item.id_caja_origen) {
          queryStock = queryStock.eq('id_caja', item.id_caja_origen);
        } else {
          queryStock = queryStock.is('id_caja', null);
        }

        const { data: stockFilas, error: errorStock } = await queryStock;

        if (errorStock) {
          console.error('❌ [VALIDACIÓN] Error al consultar stock para salida:', {
            error: errorStock,
            id_producto: item.id_producto,
            id_ubicacion_origen: item.id_ubicacion_origen,
            id_caja_origen: item.id_caja_origen
          });
        }

        const totalDisponible = (stockFilas || []).reduce(
          (sum: number, row: any) => sum + (row?.cantidad || 0),
          0
        );

        if (!stockFilas || stockFilas.length === 0 || totalDisponible <= 0) {
          const cajaInfo = item.id_caja_origen ? ` en caja ${item.id_caja_origen}` : ' suelto';
          throw new Error(`No hay stock disponible para el producto ${producto.sku}${cajaInfo} en la ubicación especificada`);
        }

        // 4. Validar que hay suficiente cantidad
        if (totalDisponible < item.cantidad) {
          const cajaInfo = item.id_caja_origen ? ` en caja ${item.id_caja_origen}` : ' suelto';
          throw new Error(`Stock insuficiente para el producto ${producto.sku}${cajaInfo}. Disponible: ${totalDisponible}, Requerido: ${item.cantidad}`);
        }

        console.log(`✅ [VALIDACIÓN] Producto ${producto.sku}: Stock disponible ${totalDisponible}, Requerido: ${item.cantidad}`);
      }
      
      console.log('✅ [VALIDACIÓN] Todos los productos tienen stock suficiente');
    }

    // Validar que todos los items tengan id_producto antes de mapear
    const itemsSinIdProducto = items.filter(item => !item.id_producto);
    if (itemsSinIdProducto.length > 0) {
      const skusSinId = itemsSinIdProducto.map(item => item.producto_sku || 'SKU desconocido').join(', ');
      throw new Error(`Los siguientes productos no tienen ID válido: ${skusSinId}. Por favor, elimina estos items y agrégalos nuevamente.`);
    }

    // Mapear items a movimientos individuales
    const movimientos: CreateMovimientoData[] = items.map(item => {
      if (!item.id_producto) {
        throw new Error(`El producto ${item.producto_sku || 'desconocido'} no tiene ID válido`);
      }
      
      const movimiento: CreateMovimientoData = {
        id_producto: item.id_producto,
        id_ubicacion_origen: item.id_ubicacion_origen || null,
        id_caja_origen: item.id_caja_origen || null,
        tipo_stock_origen: item.tipo_stock_origen || null,
        id_ubicacion_destino: item.id_ubicacion_destino || null,
        id_caja_destino: item.id_caja_destino || null, // Se establecerá después de crear/buscar la caja si no existe
        tipo_stock_destino: item.tipo_stock_destino || null,
        tipo_movimiento,
        tipo_ajuste: tipo_ajuste || null,
        cantidad: item.cantidad,
        id_proveedor: id_proveedor || null,
        id_canal: id_canal || null,
        numero_envio_full: numero_envio_full || null,
        // Aplicar el mismo motivo a todos los movimientos del lote (si viene informado)
        motivo: motivo || null,
        estado: 'aprobado', // ✅ Cambio: Todos los movimientos se aprueban automáticamente
        creado_por,
        aprobado_por: creado_por, // ✅ Auto-aprobado por el creador
        fecha_aprobacion: new Date().toISOString(), // ✅ Fecha de aprobación inmediata
        // Guardar el código de caja (solo para destino en ingresos)
        caja_destino_codigo: item.caja_destino_codigo || null
      };

      return movimiento;
    });

    // Log para debug de vaciar_caja_abastecimiento
    if (tipo_ajuste === 'vaciar_caja_abastecimiento') {
      console.log('🔍 [VACIAR CAJA] Movimientos a insertar:', JSON.stringify(movimientos, null, 2));
    }

    // Insertar todos los movimientos
    console.log(`📝 [CREATE MOVIMIENTOS] Insertando ${movimientos.length} movimiento(s) en la base de datos...`);
    console.log(`📝 [CREATE MOVIMIENTOS] Primer movimiento a insertar:`, JSON.stringify(movimientos[0], null, 2));
    
    const { data, error } = await db
      .from('movimientos')
      .insert(movimientos)
      .select('*');

    if (error) {
      console.error('❌ [CREATE MOVIMIENTOS] Error al insertar movimientos:', error);
      throw error;
    }
    
    console.log(`✅ [CREATE MOVIMIENTOS] ${data?.length || 0} movimiento(s) insertado(s) exitosamente`);
    if (data && data.length > 0) {
      console.log(`✅ [CREATE MOVIMIENTOS] IDs de movimientos creados:`, data.map((m: any) => m.id_movimiento).join(', '));
    }

    // Si es INGRESO DE MERCANCIA con caja destino, crear las cajas temporales
    if (tipoMapeado === 'ingreso_mercancia' && data && data.length > 0) {
      console.log(`📦 Creando cajas temporales para ${data?.length} ingresos...`);
      
      // Agrupar todos los items por caja destino para manejar cajas mixeadas
      const cajasMap = new Map<string, { codigo_caja: string; id_ubicacion: number; items: any[] }>();
      
      items.forEach((item, index) => {
        if (item.caja_destino_codigo) {
          const codigoCaja = item.caja_destino_codigo;
          const idUbicacion = item.id_ubicacion_destino || data[0].id_ubicacion_destino;
          
          if (!cajasMap.has(codigoCaja)) {
            cajasMap.set(codigoCaja, {
              codigo_caja: codigoCaja,
              id_ubicacion: idUbicacion,
              items: []
            });
          }
          
          // Asociar el movimiento correspondiente con esta caja
          cajasMap.get(codigoCaja)!.items.push({
            ...item,
            id_movimiento: data[index]?.id_movimiento
          });
        }
      });
      
      console.log(`📊 Cajas únicas encontradas: ${cajasMap.size}`);
      
      // Procesar cada caja única
      for (const [codigoCaja, cajaInfo] of cajasMap) {
        console.log(`🔍 Procesando caja: ${codigoCaja} (${cajaInfo.items.length} productos)`);
        
        // Verificar si la caja ya existe
        const { data: cajaExistente } = await db
          .from('cajas')
          .select('id_caja')
          .eq('codigo_caja', codigoCaja)
          .maybeSingle();

        if (!cajaExistente) {
          console.log(`✨ Creando nueva caja mixeada: ${codigoCaja}`);
          
          // Crear caja temporal ligada al primer movimiento
          const { data: nuevaCaja, error: errorCaja } = await db
            .from('cajas')
            .insert([{
              codigo_caja: codigoCaja,
              id_ubicacion: cajaInfo.id_ubicacion,
              estatus: 'activa',
              id_movimiento: cajaInfo.items[0]?.id_movimiento || data[0]?.id_movimiento || null
            }])
            .select('id_caja')
            .single();

          if (errorCaja) {
            console.error(`❌ Error al crear caja temporal ${codigoCaja}:`, errorCaja);
            throw errorCaja;
          } else {
            console.log(`✅ Caja mixeada creada: ${codigoCaja} (ID: ${nuevaCaja.id_caja})`);
            
            // Actualizar TODOS los movimientos que usan esta caja con el id_caja_destino
            for (const item of cajaInfo.items) {
              if (item.id_movimiento) {
                await db
                  .from('movimientos')
                  .update({ id_caja_destino: nuevaCaja.id_caja })
                  .eq('id_movimiento', item.id_movimiento);
              }
            }
            
            console.log(`✅ ${cajaInfo.items.length} movimientos vinculados a la caja ${codigoCaja}`);
          }
        } else {
          console.log(`⚠️ La caja ${codigoCaja} ya existe (ID: ${cajaExistente.id_caja})`);
          
          // Actualizar TODOS los movimientos con el id_caja existente
          for (const item of cajaInfo.items) {
            if (item.id_movimiento) {
              await db
                .from('movimientos')
                .update({ id_caja_destino: cajaExistente.id_caja })
                .eq('id_movimiento', item.id_movimiento);
            }
          }
          
          console.log(`✅ ${cajaInfo.items.length} movimientos vinculados a la caja existente ${codigoCaja}`);
        }
      }
    }

    // ✅ CAMBIO: TODOS los movimientos se ejecutan inmediatamente (sin pasar por pendiente)
    // Ejecutar aprobarMovimiento para TODOS los tipos de movimientos
    if (data && data.length > 0) {
      console.log(`🚀 [EJECUCIÓN INMEDIATA] Ejecutando ${data.length} movimiento(s) de tipo "${tipo_movimiento}" inmediatamente...`);
      
      try {
        for (const movimiento of data) {
          try {
            // Ejecutar el movimiento inmediatamente (actualizar stock)
            await aprobarMovimiento(pais, movimiento);
            
            console.log(`✅ Movimiento ${movimiento.id_movimiento} ejecutado y aprobado correctamente`);
          } catch (error) {
            console.error(`❌ Error al ejecutar movimiento ${movimiento.id_movimiento}:`, error);
            // Si falla la ejecución, revertir el estado a 'pendiente' o 'rechazado'
            await db
              .from('movimientos')
              .update({
                estado: 'rechazado',
                fecha_aprobacion: null,
                aprobado_por: null
              })
              .eq('id_movimiento', movimiento.id_movimiento);
            
            throw error; // Lanzar el error para que se propague
          }
        }
        
        console.log(`✅ [EJECUCIÓN INMEDIATA] Todos los movimientos ejecutados correctamente`);
        
        return {
          success: true,
          message: `${data.length} movimiento(s) creado(s) y ejecutado(s) correctamente`,
          data: {
            movimientos_creados: data.length,
            ids: data.map(m => m.id_movimiento)
          }
        };
      } catch (error) {
        console.error('❌ [EJECUCIÓN INMEDIATA] Error al ejecutar movimientos:', error);
        throw error;
      }
    }

    return {
      success: true,
      message: `${data?.length || 0} movimientos creados exitosamente`,
      data: {
        movimientos_creados: data?.length || 0,
        ids: data?.map((m: any) => m.id_movimiento) || []
      }
    };
  } catch (error) {
    console.error('❌ [ERROR] Error al crear movimientos en lote:', error);
    console.error('❌ [ERROR] Stack:', error instanceof Error ? error.stack : 'No stack available');
    console.error('❌ [ERROR] Error completo:', JSON.stringify(error, null, 2));
    
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    
    // Si es un error de Supabase, extraer más información
    if (error && typeof error === 'object' && 'code' in error) {
      console.error('❌ [ERROR] Código de error Supabase:', (error as any).code);
      console.error('❌ [ERROR] Detalles Supabase:', (error as any).details);
      console.error('❌ [ERROR] Hint Supabase:', (error as any).hint);
    }
    
    return {
      success: false,
      message: errorMessage
    } as MovimientosCreatedResponse;
  }
}

// ==========================================
// CREAR RESERVA AUTOMÁTICA (al guardar como pendiente)
// ==========================================
async function crearReservaAutomatica(pais: string, movimiento: Movimiento): Promise<void> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const {
      id_producto,
      cantidad,
      id_ubicacion_origen,
      id_caja_origen,
      tipo_stock_origen
    } = movimiento;

    // Validar que tiene origen
    if (!id_ubicacion_origen || !tipo_stock_origen) {
      console.log('⚠️ Movimiento sin origen, no se crea reserva');
      return;
    }

    console.log(`🔒 Creando reserva: Producto ${id_producto}, Cantidad ${cantidad}, Ubicación ${id_ubicacion_origen}, Caja ${id_caja_origen || 'suelta'}`);

    // PASO 1: Buscar stock disponible (tipo 'general')
    let query = db
      .from('stock')
      .select('*')
      .eq('id_producto', id_producto)
      .eq('id_ubicacion', id_ubicacion_origen)
      .eq('tipo', 'general');

    // Si hay caja, filtrar por id_caja; si no, buscar sueltos (id_caja IS NULL)
    if (id_caja_origen) {
      query = query.eq('id_caja', id_caja_origen);
    } else {
      query = query.is('id_caja', null);
    }

    const { data: stockGeneral, error: errorBusqueda } = await query.single();

    if (errorBusqueda || !stockGeneral) {
      const cajaInfo = id_caja_origen ? `Caja: ${id_caja_origen}` : 'Suelto';
      throw new Error(`No se encontró stock general para reservar. Producto: ${id_producto}, Ubicación: ${id_ubicacion_origen}, ${cajaInfo}`);
    }

    // Validar que hay suficiente stock
    if (stockGeneral.cantidad < cantidad) {
      throw new Error(`Stock insuficiente. Disponible: ${stockGeneral.cantidad}, Requerido: ${cantidad}`);
    }

    // PASO 2: Restar del stock general
    const nuevaCantidadGeneral = stockGeneral.cantidad - cantidad;
    const { error: errorRestaGeneral } = await db
      .from('stock')
      .update({ 
        cantidad: nuevaCantidadGeneral,
        updated_at: new Date().toISOString()
      })
      .eq('id_stock', stockGeneral.id_stock);

    if (errorRestaGeneral) throw errorRestaGeneral;

    console.log(`✅ Stock general actualizado: ${stockGeneral.cantidad} → ${nuevaCantidadGeneral}`);

    // PASO 3: Crear o actualizar registro de reserva
    let queryReserva = db
      .from('stock')
      .select('*')
      .eq('id_producto', id_producto)
      .eq('id_ubicacion', id_ubicacion_origen)
      .eq('tipo', 'reserva');

    if (id_caja_origen) {
      queryReserva = queryReserva.eq('id_caja', id_caja_origen);
    } else {
      queryReserva = queryReserva.is('id_caja', null);
    }

    const { data: stockReserva, error: errorBusquedaReserva } = await queryReserva.single();

    if (stockReserva) {
      // Ya existe un registro de reserva, sumarle
      const nuevaCantidadReserva = stockReserva.cantidad + cantidad;
      const { error: errorUpdateReserva } = await db
        .from('stock')
        .update({ 
          cantidad: nuevaCantidadReserva,
          updated_at: new Date().toISOString()
        })
        .eq('id_stock', stockReserva.id_stock);

      if (errorUpdateReserva) throw errorUpdateReserva;
      console.log(`✅ Reserva actualizada: ${stockReserva.cantidad} → ${nuevaCantidadReserva}`);
    } else {
      // No existe, crear nuevo registro de reserva
      const { error: errorInsertReserva } = await db
        .from('stock')
        .insert([{
          id_producto,
          id_ubicacion: id_ubicacion_origen,
          id_caja: id_caja_origen,
          tipo: 'reserva',
          cantidad
        }]);

      if (errorInsertReserva) throw errorInsertReserva;
      console.log(`✅ Nueva reserva creada: ${cantidad} unidades`);
    }

    console.log(`🎉 Reserva automática completada para movimiento ${movimiento.id_movimiento}`);
  } catch (error) {
    console.error('❌ Error al crear reserva automática:', error);
    throw error;
  }
}

// ==========================================
// ACTUALIZAR MOVIMIENTO (APROBAR/RECHAZAR)
// ==========================================
export async function updateMovimiento(
  pais: string,
  id: number,
  updateData: UpdateMovimientoData
): Promise<Movimiento> {
  try {
    console.log(`🔍 [UPDATE MOVIMIENTO SERVICE] Actualizando movimiento ${id} en ${pais}`);
    console.log(`🔍 [UPDATE MOVIMIENTO SERVICE] Datos de actualización:`, JSON.stringify(updateData, null, 2));
    
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Obtener el movimiento actual antes de actualizarlo
    const { data: movimientoActual, error: errorGet } = await db
      .from('movimientos')
      .select('*')
      .eq('id_movimiento', id)
      .single();

    if (errorGet || !movimientoActual) {
      console.error(`❌ [UPDATE MOVIMIENTO SERVICE] Movimiento ${id} no encontrado:`, errorGet);
      throw new Error(`Movimiento ${id} no encontrado`);
    }

    console.log(`✅ [UPDATE MOVIMIENTO SERVICE] Movimiento encontrado:`, movimientoActual.id_movimiento);

    // Si se está aprobando o rechazando, agregar fecha
    if (updateData.estado && updateData.estado !== 'pendiente') {
      updateData.fecha_aprobacion = new Date().toISOString();
      console.log(`📅 [UPDATE MOVIMIENTO SERVICE] Fecha de aprobación/rechazo agregada`);
    }

    // Validar que aprobado_por sea un UUID válido si está presente
    if (updateData.aprobado_por) {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(updateData.aprobado_por)) {
        console.error(`❌ [UPDATE MOVIMIENTO SERVICE] aprobado_por no es un UUID válido:`, updateData.aprobado_por);
        throw new Error(`El campo aprobado_por debe ser un UUID válido`);
      }
    }

    console.log(`📝 [UPDATE MOVIMIENTO SERVICE] Actualizando movimiento en BD...`);
    const { data, error } = await db
      .from('movimientos')
      .update(updateData)
      .eq('id_movimiento', id)
      .select()
      .single();

    if (error) {
      console.error(`❌ [UPDATE MOVIMIENTO SERVICE] Error al actualizar en BD:`, error);
      throw error;
    }

    console.log(`✅ [UPDATE MOVIMIENTO SERVICE] Movimiento actualizado en BD:`, data.id_movimiento);

    // Si se aprobó, aplicar al stock
    if (updateData.estado === 'aprobado') {
      console.log(`✅ [UPDATE MOVIMIENTO SERVICE] Aprobando movimiento, aplicando cambios al stock...`);
      try {
        await aprobarMovimiento(pais, data);
        console.log(`✅ [UPDATE MOVIMIENTO SERVICE] Movimiento aprobado y cambios aplicados al stock`);
      } catch (error) {
        console.error(`❌ [UPDATE MOVIMIENTO SERVICE] Error al aprobar movimiento:`, error);
        throw error;
      }
    }

    // Si se rechazó, devolver reserva
    if (updateData.estado === 'rechazado') {
      console.log(`❌ [UPDATE MOVIMIENTO SERVICE] Rechazando movimiento, devolviendo reserva...`);
      try {
        await rechazarMovimiento(pais, data);
        console.log(`✅ [UPDATE MOVIMIENTO SERVICE] Movimiento rechazado y reserva devuelta`);
      } catch (error) {
        console.error(`❌ [UPDATE MOVIMIENTO SERVICE] Error al rechazar movimiento:`, error);
        throw error;
      }
    }

    return data;
  } catch (error) {
    console.error(`❌ [UPDATE MOVIMIENTO SERVICE] Error al actualizar movimiento ${id}:`, error);
    console.error(`❌ [UPDATE MOVIMIENTO SERVICE] Stack:`, error instanceof Error ? error.stack : 'No stack');
    throw error;
  }
}

// ==========================================
// APROBAR MOVIMIENTO (eliminar reserva y restar stock)
// ==========================================
async function aprobarMovimiento(pais: string, movimiento: Movimiento): Promise<void> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const {
      id_producto,
      tipo_movimiento,
      cantidad: cantidadOriginal,
      id_ubicacion_origen,
      id_caja_origen
    } = movimiento;

    // Usar una variable mutable para ir descontando (para no mutar la constante del destructuring)
    let cantidad = cantidadOriginal;

    // Mapear tipos de Colombia a tipos base (para reutilizar lógica)
    const tipoMapeado = mapearTipoMovimiento(tipo_movimiento);

    console.log(`✅ Aprobando movimiento ${movimiento.id_movimiento} de tipo "${tipo_movimiento}"`);
    if (tipoMapeado !== tipo_movimiento) {
      console.log(`🔄 Tipo mapeado: "${tipo_movimiento}" → "${tipoMapeado}"`);
    }

    // LÓGICA ESPECÍFICA PARA INGRESO DE MERCANCÍA
    if (tipoMapeado === 'ingreso_mercancia') {
      await manejarIngresoMercancia(pais, movimiento);
      return;
    }

    // LÓGICA ESPECÍFICA PARA RETIRO DE FULL Y DEVOLUCIONES (siempre a Bodega Oficina)
    if (tipoMapeado === 'retiro_full' || tipoMapeado === 'devolucion') {
      await manejarRetornoProductos(pais, movimiento);
      return;
    }

    // LÓGICA ESPECÍFICA PARA TRASLADO ENTRE BODEGAS
    if (tipoMapeado === 'traslado_bodegas') {
      console.log('🔄 Detectado traslado_bodegas, llamando aprobarTraslado...');
      await aprobarTraslado(pais, movimiento);
      console.log('✅ aprobarTraslado completado');
      return;
    }

    // LÓGICA ESPECÍFICA PARA AJUSTES
    if (tipoMapeado === 'ajuste') {
      await manejarAjuste(pais, movimiento);
      return;
    }

    // LÓGICA PARA MOVIMIENTOS DE SALIDA
    // ✅ Si hay reserva (movimiento antiguo), solo eliminarla (el stock general ya fue restado)
    // ✅ Si no hay reserva, restar directamente del stock general
    const movimientosDeSalida = ['ventas', 'salida_full', 'salida_consigna', 'salida_consigna_bw'];
    if (movimientosDeSalida.includes(tipoMapeado)) {
      console.log(`📤 Procesando salida: ${cantidad} unidades del producto ${id_producto}`);
      
      // PASO 1: Verificar si hay stock en reserva (movimientos antiguos)
      let queryReserva = db
        .from('stock')
        .select('*')
        .eq('id_producto', id_producto)
        .eq('id_ubicacion', id_ubicacion_origen!)
        .eq('tipo', 'reserva');

      if (id_caja_origen) {
        queryReserva = queryReserva.eq('id_caja', id_caja_origen);
      } else {
        queryReserva = queryReserva.is('id_caja', null);
      }

      const { data: stockReserva } = await queryReserva.single();

      // Si hay reserva, solo eliminarla (el stock general ya fue restado cuando se creó la reserva)
      if (stockReserva && stockReserva.cantidad > 0) {
        console.log(`⚠️ Eliminando reserva de ${stockReserva.cantidad} unidades (movimiento antiguo)`);
        
        const cantidadARestaurar = Math.min(stockReserva.cantidad, cantidad);
        const nuevaCantidadReserva = stockReserva.cantidad - cantidadARestaurar;
        
        if (nuevaCantidadReserva <= 0) {
          // Eliminar el registro de reserva
          const { error: errorDeleteReserva } = await db
          .from('stock')
          .delete()
          .eq('id_stock', stockReserva.id_stock);

          if (errorDeleteReserva) throw errorDeleteReserva;
          console.log(`🗑️ Reserva eliminada: ${stockReserva.cantidad} unidades`);
        } else {
          // Reducir la reserva restante
          const { error: errorUpdateReserva } = await db
            .from('stock')
            .update({ 
              cantidad: nuevaCantidadReserva,
              updated_at: new Date().toISOString()
            })
            .eq('id_stock', stockReserva.id_stock);
          
          if (errorUpdateReserva) throw errorUpdateReserva;
          console.log(`✅ Reserva reducida: ${stockReserva.cantidad} → ${nuevaCantidadReserva}`);
        }
        
        // Si la reserva cubrió toda la cantidad, ya está listo (NO restar del general)
        if (cantidadARestaurar >= cantidad) {
          console.log(`✅ Movimiento completado (reserva eliminada)`);
          return;
        }
        
        // Si falta cantidad, continuar y restar del stock general lo que falta
        cantidad -= cantidadARestaurar;
      }
      
      // PASO 2: Restar del stock general (solo si no hay reserva o si la reserva no cubrió todo)
      let queryStockGeneral = db
            .from('stock')
        .select('id_stock, id_caja, cantidad')
            .eq('id_producto', id_producto)
        .eq('id_ubicacion', id_ubicacion_origen!)
        .eq('tipo', 'general');

      if (id_caja_origen) {
        queryStockGeneral = queryStockGeneral.eq('id_caja', id_caja_origen);
        console.log(`📦 Buscando stock en CAJA ${id_caja_origen} para producto ${id_producto}`);
      } else {
        queryStockGeneral = queryStockGeneral.is('id_caja', null);
        console.log(`🔹 Buscando stock SUELTO para producto ${id_producto}`);
      }

      console.log(`📊 [APROBAR] Buscando stock general para salida`, { id_producto, id_ubicacion_origen, id_caja_origen, cantidad });

      const { data: stockGeneralFilas, error: errorBusqueda } = await queryStockGeneral;

      if (errorBusqueda) {
        console.error(`❌ Error al buscar stock general:`, {
          error: errorBusqueda,
          id_producto,
          id_ubicacion_origen,
          id_caja_origen
        });
      }

      if (!stockGeneralFilas || stockGeneralFilas.length === 0) {
        const cajaInfo = id_caja_origen ? ` en caja ${id_caja_origen}` : ' suelto';
        console.error(`❌ [APROBAR] No se encontraron filas de stock para el producto ${id_producto}${cajaInfo} en ubicación ${id_ubicacion_origen}`);
        throw new Error(`No hay stock disponible para el producto ${id_producto}${cajaInfo} en la ubicación ${id_ubicacion_origen}`);
      }

      const totalDisponibleGeneral = stockGeneralFilas.reduce(
        (sum: number, row: any) => sum + (row?.cantidad || 0),
        0
      );

      console.log(`📊 [APROBAR] Stock general total disponible para producto ${id_producto}: ${totalDisponibleGeneral} unidades (en ${stockGeneralFilas.length} fila(s))`);

      if (totalDisponibleGeneral < cantidad) {
        const cajaInfo = id_caja_origen ? ` en caja ${id_caja_origen}` : ' suelto';
        console.error(`❌ [APROBAR] Stock insuficiente para producto ${id_producto}: disponible ${totalDisponibleGeneral}, requerido ${cantidad}`);
        throw new Error(`Stock insuficiente. Disponible: ${totalDisponibleGeneral}, Requerido: ${cantidad} para el producto ${id_producto}${cajaInfo}`);
      }

      // Restar del stock general distribuyendo entre las filas disponibles
      let restante = cantidad;

      for (const fila of stockGeneralFilas) {
        if (restante <= 0) break;

        const disponibleFila = fila.cantidad || 0;
        if (disponibleFila <= 0) continue;

        const quitar = Math.min(disponibleFila, restante);
        const nuevaCantidadFila = disponibleFila - quitar;

        console.log(`↘️ [APROBAR] Fila ${fila.id_stock} - cantidad: ${disponibleFila} → ${nuevaCantidadFila} (quitando ${quitar})`);

        if (nuevaCantidadFila <= 0) {
          const { error: errorDelete } = await db
              .from('stock')
              .delete()
            .eq('id_stock', fila.id_stock);

          if (errorDelete) {
            console.error(`❌ Error al eliminar fila de stock ${fila.id_stock}:`, errorDelete);
            throw errorDelete;
          }
            } else {
          const { error: errorUpdate } = await db
            .from('stock')
            .update({
              cantidad: nuevaCantidadFila,
              updated_at: new Date().toISOString()
            })
            .eq('id_stock', fila.id_stock);

          if (errorUpdate) {
            console.error(`❌ Error al actualizar fila de stock ${fila.id_stock}:`, errorUpdate);
            throw errorUpdate;
          }
        }

        restante -= quitar;
      }

      if (restante > 0) {
        console.error('⚠️ [APROBAR] Inconsistencia en la resta de stock: no se pudo consumir toda la cantidad requerida', {
          id_producto,
          id_ubicacion_origen,
          id_caja_origen,
          cantidadSolicitada: cantidad,
          restante,
          stockFilas: stockGeneralFilas
        });
        throw new Error('No se pudo completar la salida por falta de stock disponible (inconsistencia de datos)');
      }

      // Verificar si la caja queda vacía (solo si es stock en caja)
      if (id_caja_origen) {
        const { data: stockRestanteCaja, error: errorStockCaja } = await db
          .from('stock')
          .select('id_stock')
          .eq('id_caja', id_caja_origen)
          .gt('cantidad', 0);

        if (!errorStockCaja && (!stockRestanteCaja || stockRestanteCaja.length === 0)) {
            const { error: errorUpdateCaja } = await db
              .from('cajas')
              .update({ 
                estatus: 'inactiva',
                updated_at: new Date().toISOString()
              })
              .eq('id_caja', id_caja_origen);
              
            if (errorUpdateCaja) {
              console.error('⚠️ Error al marcar caja como inactiva:', errorUpdateCaja);
            } else {
            console.log(`🔴 Caja ${id_caja_origen} marcada como inactiva (sin stock)`);
          }
        } else {
          console.log(`📦 Caja ${id_caja_origen} aún tiene productos, permanece activa`);
        }
      }

      console.log(`🎉 Movimiento ejecutado: ${cantidad} unidades eliminadas del stock`);
      return;
    }

    // Para otros tipos de movimientos, usar la lógica anterior
    console.log(`⚠️ Tipo de movimiento "${tipo_movimiento}" no maneja reservas automáticas`);
  } catch (error) {
    console.error('❌ Error al aprobar movimiento:', error);
    throw error;
  }
}

// ==========================================
// APROBAR TRASLADO ENTRE BODEGAS (mover ubicación, NO cantidad)
// ==========================================
async function aprobarTraslado(pais: string, movimiento: Movimiento): Promise<void> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const {
      id_producto,
      cantidad,
      id_ubicacion_origen,
      id_ubicacion_destino,
      id_caja_origen
    } = movimiento;

    console.log(`🔄 Trasladando producto ${id_producto}`);
    console.log(`   Origen: Ubicación ${id_ubicacion_origen}, Caja ${id_caja_origen || 'suelto'}`);
    console.log(`   Destino: Ubicación ${id_ubicacion_destino}`);

    // Validar que tiene origen y destino
    if (!id_ubicacion_origen || !id_ubicacion_destino) {
      throw new Error('El traslado debe tener ubicación de origen y destino');
    }

    // PASO 1: Si es CAJA, mover la caja y TODO su stock (NO solo el producto actual)
    if (id_caja_origen) {
      console.log(`📦 Trasladando CAJA completa: ${id_caja_origen}`);
      
      // 1.1. Obtener el código de la caja
      const { data: cajaInfo, error: errorCajaInfo } = await db
        .from('cajas')
        .select('codigo_caja')
        .eq('id_caja', id_caja_origen)
        .single();
      
      if (errorCajaInfo || !cajaInfo) {
        throw new Error(`No se encontró la caja ${id_caja_origen}`);
      }

      // 1.2. Actualizar la ubicación de la caja en tabla cajas
      const { error: errorUpdateCaja } = await db
        .from('cajas')
        .update({ 
          id_ubicacion: id_ubicacion_destino,
          updated_at: new Date().toISOString()
        })
        .eq('id_caja', id_caja_origen);

      if (errorUpdateCaja) throw errorUpdateCaja;
      console.log(`📦 Caja ${cajaInfo.codigo_caja} (ID: ${id_caja_origen}) movida a ubicación ${id_ubicacion_destino}`);

      // 1.3. Actualizar la ubicación de TODO el stock de esta caja (NO solo el producto del movimiento)
      const { data: todoStock, error: errorStock } = await db
        .from('stock')
        .select('id_stock, id_producto')
        .eq('id_caja', id_caja_origen);

      if (errorStock) throw errorStock;

      if (todoStock && todoStock.length > 0) {
        // Actualizar TODA la caja (todos los productos dentro)
        const { error: errorUpdateTodoStock } = await db
          .from('stock')
          .update({ 
            id_ubicacion: id_ubicacion_destino,
            updated_at: new Date().toISOString()
          })
          .eq('id_caja', id_caja_origen);

        if (errorUpdateTodoStock) throw errorUpdateTodoStock;
        console.log(`✅ ${todoStock.length} registros de stock de la caja actualizados a ubicación ${id_ubicacion_destino}`);
      }

      console.log(`🎉 Caja completa trasladada exitosamente`);
    } else {
      // PASO 2: SUELTO → TRASLADO PARCIAL POR CANTIDAD
      // Mover SOLO "cantidad" piezas desde origen a destino, dejando el resto en origen
      console.log(`🏷️ Trasladando stock SUELTO (parcial). Cantidad a mover: ${cantidad}`);

      // 2.1. Obtener todas las filas de stock suelto en la ubicación de origen
      const { data: filasOrigen, error: errorOrigen } = await db
        .from('stock')
        .select('id_stock, cantidad')
        .eq('id_producto', id_producto)
        .eq('id_ubicacion', id_ubicacion_origen)
        .eq('tipo', 'general')
        .is('id_caja', null);

      if (errorOrigen) {
        console.error('❌ Error al buscar stock suelto en origen para traslado:', errorOrigen);
        throw new Error('No se pudo obtener el stock suelto en la ubicación de origen');
      }

      if (!filasOrigen || filasOrigen.length === 0) {
        throw new Error(`No hay stock suelto disponible para el producto ${id_producto} en la ubicación ${id_ubicacion_origen}`);
      }

      const totalSueltoOrigen = filasOrigen.reduce(
        (sum: number, row: any) => sum + (row?.cantidad || 0),
        0
      );

      console.log(`📊 Stock suelto total en origen para producto ${id_producto}: ${totalSueltoOrigen} unidades`);

      if (totalSueltoOrigen < cantidad) {
        throw new Error(`Stock insuficiente para traslado. Disponible en origen: ${totalSueltoOrigen}, Requerido: ${cantidad}`);
      }

      // 2.2. Restar la cantidad a trasladar de las filas de origen (distribuyendo)
      let restante = cantidad;

      for (const fila of filasOrigen) {
        if (restante <= 0) break;

        const disponibleFila = fila.cantidad || 0;
        if (disponibleFila <= 0) continue;

        const quitar = Math.min(disponibleFila, restante);
        const nuevaCantidadFila = disponibleFila - quitar;

        console.log(`↘️ [TRASLADO SUELTO] Origen fila ${fila.id_stock}: ${disponibleFila} → ${nuevaCantidadFila} (moviendo ${quitar})`);

        if (nuevaCantidadFila <= 0) {
          const { error: errorDelete } = await db
            .from('stock')
            .delete()
            .eq('id_stock', fila.id_stock);

          if (errorDelete) {
            console.error(`❌ Error al eliminar fila de stock suelto en origen ${fila.id_stock}:`, errorDelete);
            throw errorDelete;
          }
        } else {
          const { error: errorUpdateFila } = await db
        .from('stock')
        .update({ 
              cantidad: nuevaCantidadFila,
          updated_at: new Date().toISOString()
        })
            .eq('id_stock', fila.id_stock);

          if (errorUpdateFila) {
            console.error(`❌ Error al actualizar fila de stock suelto en origen ${fila.id_stock}:`, errorUpdateFila);
            throw errorUpdateFila;
          }
        }

        restante -= quitar;
      }

      if (restante > 0) {
        console.error('⚠️ [TRASLADO SUELTO] Inconsistencia: no se pudo consumir toda la cantidad a trasladar', {
          id_producto,
          id_ubicacion_origen,
          id_ubicacion_destino,
          cantidadSolicitada: cantidad,
          restante,
          filasOrigen
        });
        throw new Error('No se pudo completar el traslado por falta de stock suelto disponible (inconsistencia de datos)');
      }

      // 2.3. Sumar la cantidad trasladada al stock suelto en la ubicación destino
      const { data: stockDestino, error: errorDestino } = await db
        .from('stock')
        .select('*')
        .eq('id_producto', id_producto)
        .eq('id_ubicacion', id_ubicacion_destino)
        .eq('tipo', 'general')
        .is('id_caja', null)
        .maybeSingle();

      if (errorDestino) {
        console.error('❌ Error al buscar stock suelto en destino para traslado:', errorDestino);
        throw new Error('No se pudo obtener el stock suelto en la ubicación de destino');
      }

      if (stockDestino) {
        const nuevaCantidadDestino = (stockDestino.cantidad || 0) + cantidad;
        const { error: errorUpdateDestino } = await db
          .from('stock')
          .update({
            cantidad: nuevaCantidadDestino,
            updated_at: new Date().toISOString()
          })
          .eq('id_stock', stockDestino.id_stock);

        if (errorUpdateDestino) {
          console.error('❌ Error al actualizar stock suelto en destino:', errorUpdateDestino);
          throw new Error('No se pudo actualizar el stock suelto en la ubicación de destino');
        }

        console.log(`✅ [TRASLADO SUELTO] Destino actualizado: ${stockDestino.cantidad} → ${nuevaCantidadDestino} en ubicación ${id_ubicacion_destino}`);
      } else {
        const { error: errorInsertDestino } = await db
          .from('stock')
          .insert([{
            id_producto,
            id_ubicacion: id_ubicacion_destino,
            id_caja: null,
            tipo: 'general',
            cantidad
          }]);

        if (errorInsertDestino) {
          console.error('❌ Error al crear stock suelto en destino:', errorInsertDestino);
          throw new Error('No se pudo crear el stock suelto en la ubicación de destino');
        }

        console.log(`✅ [TRASLADO SUELTO] Creado nuevo registro de stock suelto en ubicación ${id_ubicacion_destino} con ${cantidad} unidades`);
      }
    }

    console.log(`🎉 Traslado completado: de ubicación ${id_ubicacion_origen} → ${id_ubicacion_destino}`);
  } catch (error) {
    console.error('❌ Error al aprobar traslado:', error);
    throw error;
  }
}

// ==========================================
// RECHAZAR MOVIMIENTO (devolver reserva a stock general)
// ==========================================
async function rechazarMovimiento(pais: string, movimiento: Movimiento): Promise<void> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const {
      id_producto,
      tipo_movimiento,
      cantidad,
      id_ubicacion_origen,
      id_caja_origen
    } = movimiento;

    // Mapear tipos de Colombia a tipos base
    const tipoMapeado = mapearTipoMovimiento(tipo_movimiento);

    console.log(`❌ Rechazando movimiento ${movimiento.id_movimiento} de tipo "${tipo_movimiento}"`);

    // Si es INGRESO DE MERCANCIA, eliminar las cajas temporales creadas
    if (tipoMapeado === 'ingreso_mercancia') {
      // Buscar todas las cajas ligadas a este movimiento
      const { data: cajasMovimiento, error: errorBusquedaCajas } = await db
        .from('cajas')
        .select('id_caja, codigo_caja')
        .eq('id_movimiento', movimiento.id_movimiento);
        
      if (errorBusquedaCajas) {
        console.error(`⚠️ Error al buscar cajas del movimiento:`, errorBusquedaCajas);
      } else if (cajasMovimiento && cajasMovimiento.length > 0) {
        for (const caja of cajasMovimiento) {
          // Verificar si la caja tiene stock
          const { data: stockCaja } = await db
            .from('stock')
            .select('*')
            .eq('id_caja', caja.id_caja);
            
          if (!stockCaja || stockCaja.length === 0) {
            // La caja no tiene stock, eliminarla
            const { error: errorDeleteCaja } = await db
              .from('cajas')
              .delete()
              .eq('id_caja', caja.id_caja);
              
            if (errorDeleteCaja) {
              console.error(`⚠️ Error al eliminar caja temporal ${caja.codigo_caja}:`, errorDeleteCaja);
            } else {
              console.log(`🗑️ Caja temporal eliminada: ${caja.codigo_caja} (ID: ${caja.id_caja})`);
            }
          } else {
            console.log(`⚠️ La caja ${caja.codigo_caja} tiene stock, no se elimina`);
          }
        }
      }
      return; // No devolver reserva para ingresos
    }
    
    // Solo devolver reserva si es un movimiento de salida (NO traslado)
    const movimientosDeSalida = ['ventas', 'salida_full', 'salida_consigna', 'salida_consigna_bw'];
    
    // Si es traslado, no hacer nada (porque ya se ejecutó y no tiene reserva)
    if (tipoMapeado === 'traslado_bodegas') {
      console.log(`⚠️ Traslados no tienen reservas para devolver`);
      return;
    }
    
    if (!movimientosDeSalida.includes(tipoMapeado)) {
      console.log(`⚠️ Tipo de movimiento "${tipo_movimiento}" no maneja reservas automáticas`);
      return;
    }

    // PASO 1: Buscar el stock reservado
    let queryRechazoReserva = db
      .from('stock')
      .select('*')
      .eq('id_producto', id_producto)
      .eq('id_ubicacion', id_ubicacion_origen!)
      .eq('tipo', 'reserva');

    if (id_caja_origen) {
      queryRechazoReserva = queryRechazoReserva.eq('id_caja', id_caja_origen);
    } else {
      queryRechazoReserva = queryRechazoReserva.is('id_caja', null);
    }

    const { data: stockReserva, error: errorBusquedaReserva } = await queryRechazoReserva.single();

    if (!stockReserva) {
      console.log(`⚠️ No se encontró stock reservado para devolver (puede que ya se haya procesado)`);
      return;
    }

    // PASO 2: Devolver al stock general
    let queryRechazoGeneral = db
      .from('stock')
      .select('*')
      .eq('id_producto', id_producto)
      .eq('id_ubicacion', id_ubicacion_origen!)
      .eq('tipo', 'general');

    if (id_caja_origen) {
      queryRechazoGeneral = queryRechazoGeneral.eq('id_caja', id_caja_origen);
    } else {
      queryRechazoGeneral = queryRechazoGeneral.is('id_caja', null);
    }

    const { data: stockGeneral, error: errorBusquedaGeneral } = await queryRechazoGeneral.single();

    if (stockGeneral) {
      // Sumar de vuelta al stock general
      const nuevaCantidadGeneral = stockGeneral.cantidad + cantidad;
      const { error: errorUpdateGeneral } = await db
        .from('stock')
        .update({ 
          cantidad: nuevaCantidadGeneral,
          updated_at: new Date().toISOString()
        })
        .eq('id_stock', stockGeneral.id_stock);

      if (errorUpdateGeneral) throw errorUpdateGeneral;
      console.log(`✅ Stock general restaurado: ${stockGeneral.cantidad} → ${nuevaCantidadGeneral}`);
    } else {
      // Crear nuevo registro de stock general si no existe
      const { error: errorInsertGeneral } = await db
        .from('stock')
        .insert([{
          id_producto,
          id_ubicacion: id_ubicacion_origen!,
          id_caja: id_caja_origen,
          tipo: 'general',
          cantidad
        }]);

      if (errorInsertGeneral) throw errorInsertGeneral;
      console.log(`✅ Stock general creado: ${cantidad} unidades`);
    }

    // PASO 3: Restar de la reserva
    const nuevaCantidadReserva = stockReserva.cantidad - cantidad;

    if (nuevaCantidadReserva === 0) {
      // Eliminar el registro si se quedó en 0
      const { error: errorDelete } = await db
        .from('stock')
        .delete()
        .eq('id_stock', stockReserva.id_stock);

      if (errorDelete) throw errorDelete;
      console.log(`🗑️ Stock reservado eliminado (devuelto completamente)`);
    } else {
      // Actualizar la cantidad restante
      const { error: errorUpdate } = await db
        .from('stock')
        .update({ 
          cantidad: nuevaCantidadReserva,
          updated_at: new Date().toISOString()
        })
        .eq('id_stock', stockReserva.id_stock);

      if (errorUpdate) throw errorUpdate;
      console.log(`✅ Stock reservado actualizado: ${stockReserva.cantidad} → ${nuevaCantidadReserva}`);
    }

    console.log(`🎉 Movimiento rechazado: ${cantidad} unidades devueltas al stock general`);
  } catch (error) {
    console.error('❌ Error al rechazar movimiento:', error);
    throw error;
  }
}

// ==========================================
// MANEJAR AJUSTES
// ==========================================
async function manejarAjuste(pais: string, movimiento: Movimiento): Promise<void> {
  const { tipo_ajuste } = movimiento;

  console.log(`🔧 Procesando ajuste de tipo: ${tipo_ajuste}`);

  switch (tipo_ajuste) {
    case 'liberar_productos':
      await manejarLiberacionProductos(pais, movimiento);
      break;
    case 'cambiar_tipo':
      await manejarCambioTipoStock(pais, movimiento);
      break;
    case 'vaciar_caja_abastecimiento':
      await manejarVaciarCajaAbastecimiento(pais, movimiento);
      break;
    case 'editar_stock_directo':
      await manejarEdicionDirectaStock(pais, movimiento);
      break;
    default:
      throw new Error(`Tipo de ajuste "${tipo_ajuste}" no implementado`);
  }
}

// ==========================================
// CAMBIAR TIPO DE STOCK A DAMAGED (marcar como merma)
// ==========================================
async function manejarCambioTipoStock(pais: string, movimiento: Movimiento): Promise<void> {
  try {
    const {
      id_producto,
      cantidad,
      id_ubicacion_origen,
      id_caja_origen
    } = movimiento;

    console.log(`🏷️ Cambiando tipo de stock a DAMAGED: ${cantidad} unidades del producto ${id_producto}`);
    console.log(`   Ubicación: ${id_ubicacion_origen}, Caja: ${id_caja_origen || 'suelto'}`);

    if (!id_ubicacion_origen) {
      throw new Error('Se requiere ubicación de origen');
    }

    // PASO 1: RESTAR de stock "general"
    await actualizarStock(pais, {
      id_producto,
      id_ubicacion: id_ubicacion_origen,
      id_caja: id_caja_origen || null,
      tipo: 'general',
      cantidad: -cantidad // RESTAR
    });

    console.log(`✅ Stock general reducido en ${cantidad} unidades`);

    // PASO 2: SUMAR a stock "damaged" (en la MISMA ubicación)
    await actualizarStock(pais, {
      id_producto,
      id_ubicacion: id_ubicacion_origen,
      id_caja: id_caja_origen || null,
      tipo: 'damaged',
      cantidad: +cantidad // SUMAR
    });

    console.log(`✅ ${cantidad} unidades marcadas como DAMAGED (merma) en ubicación ${id_ubicacion_origen}`);
  } catch (error) {
    console.error('❌ Error al cambiar tipo de stock:', error);
    throw error;
  }
}

// ==========================================
// AJUSTE: EDICIÓN DIRECTA DE STOCK.GENERAL (MODO HISTÓRICO / TOGGLE)
// IMPORTANTE: ESTE AJUSTE **NO MODIFICA STOCK**.
// Solo registra en el historial que el usuario activó/desactivó
// el modo de edición directa de stock en la UI de inventario.
// La lógica de desbloquear/bloquear botones se maneja en el frontend.
// ==========================================
async function manejarEdicionDirectaStock(pais: string, movimiento: Movimiento): Promise<void> {
  try {
    console.log('🧮 [EDITAR_STOCK_DIRECTO] Ajuste registrado (sin cambios en stock)', {
      id_movimiento: movimiento.id_movimiento,
      id_producto: movimiento.id_producto,
      id_ubicacion_origen: movimiento.id_ubicacion_origen,
      id_caja_origen: movimiento.id_caja_origen,
      cantidad: movimiento.cantidad,
      creado_por: movimiento.creado_por
    });

    // No tocar la tabla de stock aquí. Solo historial.
    return;
  } catch (error) {
    console.error('❌ Error en ajuste de edición directa de stock:', error);
    throw error;
  }
}
// ==========================================
// LIBERAR PRODUCTOS DE CAJA (pasar de caja a sueltos)
// ==========================================
async function manejarLiberacionProductos(pais: string, movimiento: Movimiento): Promise<void> {
  try {
    const {
      id_producto,
      cantidad,
      id_ubicacion_origen,
      id_caja_origen,
      id_ubicacion_destino
    } = movimiento;

    console.log(`📦 Liberando ${cantidad} productos de caja ${id_caja_origen}`);
    console.log(`   Origen: Ubicación ${id_ubicacion_origen}, Caja ${id_caja_origen}`);
    console.log(`   Destino: Ubicación ${id_ubicacion_destino} (SUELTOS)`);

    // Validar que tiene caja de origen
    if (!id_caja_origen) {
      throw new Error('La liberación de productos requiere una caja de origen');
    }

    if (!id_ubicacion_destino) {
      throw new Error('La liberación de productos requiere una ubicación de destino');
    }

    // PASO 1: RESTAR de la caja
    await actualizarStock(pais, {
      id_producto,
      id_ubicacion: id_ubicacion_origen!,
      id_caja: id_caja_origen,
      tipo: 'general',
      cantidad: -cantidad // RESTAR
    });

    console.log(`✅ Stock de caja reducido en ${cantidad} unidades`);

    // PASO 2: SUMAR como sueltos en destino
    await actualizarStock(pais, {
      id_producto,
      id_ubicacion: id_ubicacion_destino,
      id_caja: null, // SUELTOS
      tipo: 'general',
      cantidad: +cantidad // SUMAR
    });

    console.log(`✅ ${cantidad} productos liberados como sueltos en ubicación ${id_ubicacion_destino}`);
  } catch (error) {
    console.error('❌ Error al liberar productos:', error);
    throw error;
  }
}

// ==========================================
// VACIAR CAJA POR ABASTECIMIENTO
// Vacia completamente una caja y la marca como inactiva
// NO requiere aprobación (se ejecuta automáticamente)
// ==========================================
async function manejarVaciarCajaAbastecimiento(pais: string, movimiento: Movimiento): Promise<void> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    console.log(`🔍 [VACIAR CAJA] Movimiento completo recibido:`, JSON.stringify(movimiento, null, 2));
    
    const { id_caja_origen } = movimiento;

    console.log(`🔍 [VACIAR CAJA] id_caja_origen extraído:`, id_caja_origen);

    if (!id_caja_origen) {
      console.error(`❌ [VACIAR CAJA] NO HAY id_caja_origen en el movimiento!`);
      throw new Error('Se requiere una caja de origen para vaciarla');
    }

    console.log(`📦 Vaciando caja ID: ${id_caja_origen}`);

    // PASO 1: Buscar todos los productos en esta caja
    const { data: stockEnCaja, error: errorStock } = await db
      .from('stock')
      .select(`
        id_stock,
        id_producto,
        cantidad,
        tipo,
        productos:id_producto (sku, descripcion)
      `)
      .eq('id_caja', id_caja_origen)
      .gt('cantidad', 0);

    if (errorStock) throw errorStock;

    if (!stockEnCaja || stockEnCaja.length === 0) {
      throw new Error('La caja ya está vacía o no existe');
    }

    console.log(`📋 Caja contiene ${stockEnCaja.length} producto(s) diferentes`);

    // PASO 2: Eliminar TODO el stock de la caja (restar todo)
    for (const item of stockEnCaja) {
      const { id_stock, cantidad, id_producto, tipo } = item;
      const producto = Array.isArray(item.productos) ? item.productos[0] : item.productos;
      
      console.log(`   - Producto ${producto?.sku || id_producto}: ${cantidad} unidades (tipo: ${tipo})`);

      // Eliminar el registro de stock (vaciar la caja)
      const { error: errorDelete } = await db
        .from('stock')
        .delete()
        .eq('id_stock', id_stock);

      if (errorDelete) throw errorDelete;

      console.log(`   ✅ Stock eliminado de la caja`);
    }

    // PASO 3: Marcar la caja como INACTIVA
    const { error: errorUpdateCaja } = await db
      .from('cajas')
      .update({ 
        estatus: 'inactiva',
        updated_at: new Date().toISOString()
      })
      .eq('id_caja', id_caja_origen);

    if (errorUpdateCaja) throw errorUpdateCaja;

    console.log(`🔒 Caja marcada como INACTIVA`);
    console.log(`✅ Caja vaciada completamente por abastecimiento`);

  } catch (error) {
    console.error('❌ Error al vaciar caja por abastecimiento:', error);
    throw error;
  }
}

// ==========================================
// MANEJAR RETORNO DE PRODUCTOS (retiro_full, devolucion)
// Siempre van a Bodega Oficina (id = 4), solo sueltos
// ==========================================
async function manejarRetornoProductos(pais: string, movimiento: Movimiento): Promise<void> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const {
      id_producto,
      cantidad,
      tipo_movimiento
    } = movimiento;

    const BODEGA_OFICINA_ID = 4;

    console.log(`📦 Procesando ${tipo_movimiento}: ${cantidad} unidades del producto ${id_producto}`);
    console.log(`📍 Destino: Bodega Oficina (id_ubicacion: ${BODEGA_OFICINA_ID})`);

    // Validar que el producto existe
    const { data: producto, error: errorProducto } = await db
      .from('productos')
      .select('id_producto, sku, descripcion')
      .eq('id_producto', id_producto)
      .single();

    if (errorProducto || !producto) {
      throw new Error(`Producto con ID ${id_producto} no encontrado`);
    }

    // Sumar al stock suelto en Bodega Oficina (tipo 'general', sin caja)
    await actualizarStock(pais, {
      id_producto,
      id_ubicacion: BODEGA_OFICINA_ID,
      id_caja: null, // Siempre suelto
      tipo: 'general',
      cantidad: +cantidad // Sumar
    });

    console.log(`✅ ${tipo_movimiento} aplicado: ${cantidad} unidades de ${producto.sku} agregadas a Bodega Oficina (sueltas)`);
  } catch (error) {
    console.error(`❌ Error al manejar ${movimiento.tipo_movimiento}:`, error);
    throw error;
  }
}

// ==========================================
// MANEJAR INGRESO DE MERCANCÍA
// ==========================================
async function manejarIngresoMercancia(pais: string, movimiento: Movimiento): Promise<void> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const {
      id_producto,
      cantidad,
      id_ubicacion_destino,
      tipo_stock_destino
    } = movimiento;

    // Obtener datos completos del movimiento desde la tabla movimientos
    // Incluimos caja_destino_codigo, id_caja_destino e id_proveedor para el stock
    const { data: movimientoCompleto, error: errorMovimiento } = await db
      .from('movimientos')
      .select('caja_destino_codigo, id_caja_destino, id_proveedor')
      .eq('id_movimiento', movimiento.id_movimiento)
      .single();

    if (errorMovimiento) {
      throw new Error(`Error al obtener movimiento completo: ${errorMovimiento.message}`);
    }

    const caja_destino_codigo = movimientoCompleto?.caja_destino_codigo;
    const id_proveedor_origen = movimientoCompleto?.id_proveedor || null;

    // Validar que el producto existe
    const { data: producto, error: errorProducto } = await db
      .from('productos')
      .select('id_producto, sku, descripcion')
      .eq('id_producto', id_producto)
      .single();

    if (errorProducto || !producto) {
      throw new Error(`Producto con ID ${id_producto} no encontrado`);
    }

    // Si es una caja, usar la caja que ya se creó/vinculó en la tabla movimientos
    // Preferimos el valor más reciente de BD (movimientoCompleto) sobre el objeto en memoria
    const movimientoCompletoTyped = movimientoCompleto as any;
    let id_caja_final = movimientoCompletoTyped?.id_caja_destino ?? movimiento.id_caja_destino ?? null;
    
    if (id_caja_final) {
      console.log(`✅ Usando caja existente: ${id_caja_final}`);
    }

    // Actualizar o crear registro de stock
    await actualizarStock(pais, {
      id_producto,
      id_ubicacion: id_ubicacion_destino!,
      id_caja: id_caja_final,
      tipo: tipo_stock_destino!,
      cantidad: +cantidad, // Sumar
      id_proveedor_origen: id_proveedor_origen // Incluir proveedor origen del movimiento
    });

    console.log(`✅ Ingreso de mercancía aplicado: ${cantidad} unidades de ${producto.sku} en ubicación ${id_ubicacion_destino}`);
  } catch (error) {
    console.error('Error al manejar ingreso de mercancía:', error);
    throw error;
  }
}

// ==========================================
// ACTUALIZAR STOCK (Helper)
// ==========================================
interface ActualizarStockParams {
  id_producto: number;
  id_ubicacion: number;
  id_caja: number | null;
  tipo: 'general' | 'reserva' | 'damaged';
  cantidad: number; // Positivo para sumar, negativo para restar
  id_proveedor_origen?: number | null; // Proveedor origen para ingresos de mercancía
}

async function actualizarStock(pais: string, params: ActualizarStockParams): Promise<void> {
  const paisNormalizado = normalizarPais(pais);
  const db = getSupabaseClient(paisNormalizado);
  const { id_producto, id_ubicacion, id_caja, tipo, cantidad, id_proveedor_origen } = params;

  try {
    // Verificar si existe el registro de stock
    let queryStock = db
      .from('stock')
      .select('*')
      .eq('id_producto', id_producto)
      .eq('id_ubicacion', id_ubicacion)
      .eq('tipo', tipo);

    if (id_caja) {
      queryStock = queryStock.eq('id_caja', id_caja);
    } else {
      queryStock = queryStock.is('id_caja', null);
    }

    const { data: stockExistente, error: errorBusqueda } = await queryStock.single();

    if (stockExistente) {
      // Actualizar stock existente
      const nuevaCantidad = stockExistente.cantidad + cantidad;

      if (nuevaCantidad < 0) {
        throw new Error(`Stock insuficiente. Disponible: ${stockExistente.cantidad}, Requerido: ${Math.abs(cantidad)}`);
      }

      const updateData: any = { 
        cantidad: nuevaCantidad,
        updated_at: new Date().toISOString()
      };
      
      // Si se proporciona id_proveedor_origen y el stock existente no lo tiene, actualizarlo
      if (id_proveedor_origen !== undefined && !stockExistente.id_proveedor_origen) {
        updateData.id_proveedor_origen = id_proveedor_origen;
      }
      
      const { error: errorUpdate } = await db
        .from('stock')
        .update(updateData)
        .eq('id_stock', stockExistente.id_stock);

      if (errorUpdate) throw errorUpdate;
    } else {
      // Crear nuevo registro de stock
      if (cantidad < 0) {
        throw new Error('No se puede restar stock de un registro que no existe');
      }

      const insertData: any = {
        id_producto,
        id_ubicacion,
        id_caja,
        tipo,
        cantidad
      };
      
      // Incluir id_proveedor_origen si se proporciona
      if (id_proveedor_origen !== undefined) {
        insertData.id_proveedor_origen = id_proveedor_origen;
      }
      
      const { error: errorInsert } = await db
        .from('stock')
        .insert([insertData]);

      if (errorInsert) throw errorInsert;
    }
  } catch (error) {
    console.error('Error al actualizar stock:', error);
    throw error;
  }
}

// ==========================================
// ELIMINAR MOVIMIENTO (Solo si está pendiente)
// ==========================================
export async function deleteMovimiento(pais: string, id: number): Promise<void> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Verificar que esté pendiente
    const { data: movimiento } = await db
      .from('movimientos')
      .select('estado')
      .eq('id_movimiento', id)
      .single();

    if (movimiento?.estado !== 'pendiente') {
      throw new Error('Solo se pueden eliminar movimientos pendientes');
    }

    const { error } = await db
      .from('movimientos')
      .delete()
      .eq('id_movimiento', id);

    if (error) throw error;
  } catch (error) {
    console.error(`Error al eliminar movimiento ${id}:`, error);
    throw error;
  }
}

// ==========================================
// OBTENER ESTADÍSTICAS DE MOVIMIENTOS
// ==========================================
export async function getEstadisticasMovimientos(pais: string) {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('movimientos')
      .select('estado, tipo_movimiento');

    if (error) throw error;

    const estadisticas = {
      total: data?.length || 0,
      pendientes: data?.filter(m => m.estado === 'pendiente').length || 0,
      aprobados: data?.filter(m => m.estado === 'aprobado').length || 0,
      rechazados: data?.filter(m => m.estado === 'rechazado').length || 0,
      por_tipo: {} as Record<string, number>
    };

    // Contar por tipo
    data?.forEach(m => {
      estadisticas.por_tipo[m.tipo_movimiento] = (estadisticas.por_tipo[m.tipo_movimiento] || 0) + 1;
    });

    return estadisticas;
  } catch (error) {
    console.error('Error al obtener estadísticas:', error);
    throw error;
  }
}

// ==========================================
// OBTENER RESUMEN DE MOVIMIENTOS PENDIENTES
// ==========================================
export async function getResumenPendientes(pais: string) {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('movimientos')
      .select('id_movimiento, tipo_movimiento, numero_envio_full')
      .eq('estado', 'pendiente');

    if (error) throw error;

    // Contar por tipo de movimiento
    const porTipo: Record<string, number> = {};
    data?.forEach(m => {
      porTipo[m.tipo_movimiento] = (porTipo[m.tipo_movimiento] || 0) + 1;
    });

    // Obtener números de envío full únicos (solo para salida_full)
    const numerosEnvioFull = new Set<string>();
    const pendientesPorEnvio: Record<string, number> = {};
    
    data?.forEach(m => {
      if (m.tipo_movimiento === 'salida_full' && m.numero_envio_full) {
        numerosEnvioFull.add(m.numero_envio_full);
        pendientesPorEnvio[m.numero_envio_full] = (pendientesPorEnvio[m.numero_envio_full] || 0) + 1;
      }
    });

    return {
      total_pendientes: data?.length || 0,
      por_tipo: porTipo,
      envios_full: {
        numeros_envio: Array.from(numerosEnvioFull),
        pendientes_por_envio: pendientesPorEnvio
      }
    };
  } catch (error) {
    console.error('Error al obtener resumen de pendientes:', error);
    throw error;
  }
}

// ==========================================
// APROBAR TODOS LOS MOVIMIENTOS PENDIENTES
// ==========================================
export async function aprobarTodosPendientes(pais: string, aprobadoPor: string) {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Obtener todos los movimientos pendientes
    const { data: pendientes, error: errorGet } = await db
      .from('movimientos')
      .select('*')
      .eq('estado', 'pendiente');

    if (errorGet) throw errorGet;

    if (!pendientes || pendientes.length === 0) {
      return {
        success: true,
        message: 'No hay movimientos pendientes para aprobar',
        aprobados: 0,
        errores: []
      };
    }

    console.log(`📋 Aprobando ${pendientes.length} movimientos pendientes...`);

    const resultados = {
      aprobados: 0,
      errores: [] as { id_movimiento: number; error: string }[]
    };

    // Aprobar cada movimiento individualmente
    for (const movimiento of pendientes) {
      try {
        await updateMovimiento(pais, movimiento.id_movimiento, {
          estado: 'aprobado',
          aprobado_por: aprobadoPor
        });
        resultados.aprobados++;
        console.log(`✅ Movimiento ${movimiento.id_movimiento} aprobado`);
      } catch (error) {
        console.error(`❌ Error al aprobar movimiento ${movimiento.id_movimiento}:`, error);
        resultados.errores.push({
          id_movimiento: movimiento.id_movimiento,
          error: error instanceof Error ? error.message : 'Error desconocido'
        });
      }
    }

    return {
      success: true,
      message: `${resultados.aprobados} movimientos aprobados`,
      aprobados: resultados.aprobados,
      errores: resultados.errores
    };
  } catch (error) {
    console.error('Error al aprobar todos los pendientes:', error);
    throw error;
  }
}

// ==========================================
// RECHAZAR TODOS LOS MOVIMIENTOS PENDIENTES
// ==========================================
export async function rechazarTodosPendientes(pais: string, aprobadoPor: string, motivo: string) {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Obtener todos los movimientos pendientes
    const { data: pendientes, error: errorGet } = await db
      .from('movimientos')
      .select('*')
      .eq('estado', 'pendiente');

    if (errorGet) throw errorGet;

    if (!pendientes || pendientes.length === 0) {
      return {
        success: true,
        message: 'No hay movimientos pendientes para rechazar',
        rechazados: 0,
        errores: []
      };
    }

    console.log(`📋 Rechazando ${pendientes.length} movimientos pendientes...`);

    const resultados = {
      rechazados: 0,
      errores: [] as { id_movimiento: number; error: string }[]
    };

    // Rechazar cada movimiento individualmente
    for (const movimiento of pendientes) {
      try {
        await updateMovimiento(pais, movimiento.id_movimiento, {
          estado: 'rechazado',
          aprobado_por: aprobadoPor,
          motivo
        });
        resultados.rechazados++;
        console.log(`✅ Movimiento ${movimiento.id_movimiento} rechazado`);
      } catch (error) {
        console.error(`❌ Error al rechazar movimiento ${movimiento.id_movimiento}:`, error);
        resultados.errores.push({
          id_movimiento: movimiento.id_movimiento,
          error: error instanceof Error ? error.message : 'Error desconocido'
        });
      }
    }

    return {
      success: true,
      message: `${resultados.rechazados} movimientos rechazados`,
      rechazados: resultados.rechazados,
      errores: resultados.errores
    };
  } catch (error) {
    console.error('Error al rechazar todos los pendientes:', error);
    throw error;
  }
}

// ==========================================
// APROBAR MOVIMIENTOS PENDIENTES POR TIPO
// ==========================================
export async function aprobarPendientesPorTipo(pais: string, tipoMovimiento: string, aprobadoPor: string) {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Obtener movimientos pendientes del tipo especificado
    const { data: pendientes, error: errorGet } = await db
      .from('movimientos')
      .select('*')
      .eq('estado', 'pendiente')
      .eq('tipo_movimiento', tipoMovimiento);

    if (errorGet) throw errorGet;

    if (!pendientes || pendientes.length === 0) {
      return {
        success: true,
        message: `No hay movimientos pendientes de tipo "${tipoMovimiento}" para aprobar`,
        aprobados: 0,
        errores: []
      };
    }

    console.log(`📋 Aprobando ${pendientes.length} movimientos de tipo "${tipoMovimiento}"...`);

    const resultados = {
      aprobados: 0,
      errores: [] as { id_movimiento: number; error: string }[]
    };

    // Aprobar cada movimiento individualmente
    for (const movimiento of pendientes) {
      try {
        await updateMovimiento(pais, movimiento.id_movimiento, {
          estado: 'aprobado',
          aprobado_por: aprobadoPor
        });
        resultados.aprobados++;
        console.log(`✅ Movimiento ${movimiento.id_movimiento} aprobado`);
      } catch (error) {
        console.error(`❌ Error al aprobar movimiento ${movimiento.id_movimiento}:`, error);
        resultados.errores.push({
          id_movimiento: movimiento.id_movimiento,
          error: error instanceof Error ? error.message : 'Error desconocido'
        });
      }
    }

    return {
      success: true,
      message: `${resultados.aprobados} movimientos de tipo "${tipoMovimiento}" aprobados`,
      aprobados: resultados.aprobados,
      errores: resultados.errores
    };
  } catch (error) {
    console.error(`Error al aprobar pendientes de tipo "${tipoMovimiento}":`, error);
    throw error;
  }
}

// ==========================================
// RECHAZAR MOVIMIENTOS PENDIENTES POR TIPO
// ==========================================
export async function rechazarPendientesPorTipo(pais: string, tipoMovimiento: string, aprobadoPor: string, motivo: string) {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Obtener movimientos pendientes del tipo especificado
    const { data: pendientes, error: errorGet } = await db
      .from('movimientos')
      .select('*')
      .eq('estado', 'pendiente')
      .eq('tipo_movimiento', tipoMovimiento);

    if (errorGet) throw errorGet;

    if (!pendientes || pendientes.length === 0) {
      return {
        success: true,
        message: `No hay movimientos pendientes de tipo "${tipoMovimiento}" para rechazar`,
        rechazados: 0,
        errores: []
      };
    }

    console.log(`📋 Rechazando ${pendientes.length} movimientos de tipo "${tipoMovimiento}"...`);

    const resultados = {
      rechazados: 0,
      errores: [] as { id_movimiento: number; error: string }[]
    };

    // Rechazar cada movimiento individualmente
    for (const movimiento of pendientes) {
      try {
        await updateMovimiento(pais, movimiento.id_movimiento, {
          estado: 'rechazado',
          aprobado_por: aprobadoPor,
          motivo
        });
        resultados.rechazados++;
        console.log(`✅ Movimiento ${movimiento.id_movimiento} rechazado`);
      } catch (error) {
        console.error(`❌ Error al rechazar movimiento ${movimiento.id_movimiento}:`, error);
        resultados.errores.push({
          id_movimiento: movimiento.id_movimiento,
          error: error instanceof Error ? error.message : 'Error desconocido'
        });
      }
    }

    return {
      success: true,
      message: `${resultados.rechazados} movimientos de tipo "${tipoMovimiento}" rechazados`,
      rechazados: resultados.rechazados,
      errores: resultados.errores
    };
  } catch (error) {
    console.error(`Error al rechazar pendientes de tipo "${tipoMovimiento}":`, error);
    throw error;
  }
}

// ==========================================
// APROBAR MOVIMIENTOS PENDIENTES POR NÚMERO DE ENVÍO FULL
// ==========================================
export async function aprobarPendientesPorNumeroEnvioFull(pais: string, numeroEnvioFull: string, aprobadoPor: string) {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Obtener movimientos pendientes con el número de envío especificado
    const { data: pendientes, error: errorGet } = await db
      .from('movimientos')
      .select('*')
      .eq('estado', 'pendiente')
      .eq('tipo_movimiento', 'salida_full')
      .eq('numero_envio_full', numeroEnvioFull);

    if (errorGet) throw errorGet;

    if (!pendientes || pendientes.length === 0) {
      return {
        success: true,
        message: `No hay movimientos pendientes con el número de envío "${numeroEnvioFull}"`,
        aprobados: 0,
        errores: []
      };
    }

    console.log(`📋 Aprobando ${pendientes.length} movimientos con número de envío "${numeroEnvioFull}"...`);

    const resultados = {
      aprobados: 0,
      errores: [] as { id_movimiento: number; error: string }[]
    };

    // Aprobar cada movimiento individualmente
    for (const movimiento of pendientes) {
      try {
        await updateMovimiento(pais, movimiento.id_movimiento, {
          estado: 'aprobado',
          aprobado_por: aprobadoPor
        });
        resultados.aprobados++;
        console.log(`✅ Movimiento ${movimiento.id_movimiento} aprobado`);
      } catch (error) {
        console.error(`❌ Error al aprobar movimiento ${movimiento.id_movimiento}:`, error);
        resultados.errores.push({
          id_movimiento: movimiento.id_movimiento,
          error: error instanceof Error ? error.message : 'Error desconocido'
        });
      }
    }

    return {
      success: true,
      message: `${resultados.aprobados} movimientos del envío "${numeroEnvioFull}" aprobados`,
      aprobados: resultados.aprobados,
      errores: resultados.errores
    };
  } catch (error) {
    console.error(`Error al aprobar pendientes del envío "${numeroEnvioFull}":`, error);
    throw error;
  }
}

// ==========================================
// RECHAZAR MOVIMIENTOS PENDIENTES POR NÚMERO DE ENVÍO FULL
// ==========================================
export async function rechazarPendientesPorNumeroEnvioFull(pais: string, numeroEnvioFull: string, aprobadoPor: string, motivo: string) {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Obtener movimientos pendientes con el número de envío especificado
    const { data: pendientes, error: errorGet } = await db
      .from('movimientos')
      .select('*')
      .eq('estado', 'pendiente')
      .eq('tipo_movimiento', 'salida_full')
      .eq('numero_envio_full', numeroEnvioFull);

    if (errorGet) throw errorGet;

    if (!pendientes || pendientes.length === 0) {
      return {
        success: true,
        message: `No hay movimientos pendientes con el número de envío "${numeroEnvioFull}"`,
        rechazados: 0,
        errores: []
      };
    }

    console.log(`📋 Rechazando ${pendientes.length} movimientos con número de envío "${numeroEnvioFull}"...`);

    const resultados = {
      rechazados: 0,
      errores: [] as { id_movimiento: number; error: string }[]
    };

    // Rechazar cada movimiento individualmente
    for (const movimiento of pendientes) {
      try {
        await updateMovimiento(pais, movimiento.id_movimiento, {
          estado: 'rechazado',
          aprobado_por: aprobadoPor,
          motivo
        });
        resultados.rechazados++;
        console.log(`✅ Movimiento ${movimiento.id_movimiento} rechazado`);
      } catch (error) {
        console.error(`❌ Error al rechazar movimiento ${movimiento.id_movimiento}:`, error);
        resultados.errores.push({
          id_movimiento: movimiento.id_movimiento,
          error: error instanceof Error ? error.message : 'Error desconocido'
        });
      }
    }

    return {
      success: true,
      message: `${resultados.rechazados} movimientos del envío "${numeroEnvioFull}" rechazados`,
      rechazados: resultados.rechazados,
      errores: resultados.errores
    };
  } catch (error) {
    console.error(`Error al rechazar pendientes del envío "${numeroEnvioFull}":`, error);
    throw error;
  }
}

// ==========================================
// AUTO-AGREGAR ITEM PARA INGRESOS/DEVOLUCIONES/RETIROS
// ==========================================

export interface AutoAddItemRequest {
  sku: string;
  tipo_movimiento: TipoMovimiento;
  id_proveedor?: number | null;
  id_canal?: number | null;
  id_ubicacion: number;
  tipo_ingreso: 'suelto' | 'caja';
  codigo_caja?: string | null;
  tipo_stock?: 'general' | 'reserva' | 'damaged';
  items_temporales?: Array<{ sku: string; id_ubicacion: number; codigo_caja?: string | null; tipo_stock: string }>; // Para verificar duplicados
}

export interface AutoAddItemResponse {
  success: boolean;
  message?: string;
  error?: string;
  item?: {
    id_producto: number;
    sku: string;
    ean?: string;
    descripcion: string;
    marca?: string;
    modelo?: string;
    cantidad: number;
    ubicacion_id: number;
    ubicacion_nombre: string;
    caja_codigo: string | null;
    caja_id: number | null;
    tipo_stock: 'general' | 'reserva' | 'damaged';
    stock_actual: number;
    disponibilidad_futura: number;
    es_duplicado: boolean; // Si ya existe en la lista temporal
    cantidad_anterior?: number; // Si es duplicado, cantidad anterior
  };
}

export async function autoAddItem(pais: string, request: AutoAddItemRequest): Promise<AutoAddItemResponse> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // 1. Validar campos requeridos
    const MOVIMIENTOS_INGRESO = ['ingreso_mercancia', 'ingreso_china', 'ingreso_mexico_col', 'compra_nacional'];
    const esIngreso = MOVIMIENTOS_INGRESO.includes(request.tipo_movimiento);
    const esDevolucionRetiro = request.tipo_movimiento === 'devolucion' || request.tipo_movimiento === 'retiro_full';
    
    if (esIngreso && !request.id_proveedor) {
      return {
        success: false,
        error: 'VALIDATION_ERROR',
        message: 'Selecciona un proveedor primero'
      };
    }
    
    if (esDevolucionRetiro && !request.id_canal) {
      return {
        success: false,
        error: 'VALIDATION_ERROR',
        message: 'Selecciona un canal primero'
      };
    }
    
    if (request.tipo_ingreso === 'caja' && !request.codigo_caja?.trim()) {
      return {
        success: false,
        error: 'VALIDATION_ERROR',
        message: 'Ingresa el código de caja primero'
      };
    }
    
    // 2. Buscar producto
    const stockResponse = await buscarStockProducto(pais, request.sku);
    if (!stockResponse.success || !stockResponse.data) {
      return {
        success: false,
        error: 'PRODUCT_NOT_FOUND',
        message: stockResponse.message || 'Producto no encontrado'
      };
    }
    
    const producto = stockResponse.data.producto;
    const stockTotal = stockResponse.data.stock_total || 0;
    
    // 3. Obtener información completa del producto (marca, modelo) - Solo si es necesario
    // Optimización: Solo buscar si realmente necesitamos marca/modelo
    let productoCompleto = null;
    try {
      const productoCompletoResponse = await getProductBySku(pais, producto.sku);
      productoCompleto = productoCompletoResponse.success ? productoCompletoResponse.data : null;
    } catch (err) {
      // Si falla, continuar sin marca/modelo (no es crítico)
      console.warn('No se pudo obtener información completa del producto:', err);
    }
    
    // 4. Validar ubicación
    const ubicacionEncontrada = stockResponse.data.stock_disponible.find(u => u.id_ubicacion === request.id_ubicacion);
    if (!ubicacionEncontrada) {
      return {
        success: false,
        error: 'LOCATION_NOT_FOUND',
        message: 'Ubicación no encontrada o sin stock disponible'
      };
    }
    
    // 5. Validar stock según tipo de ingreso
    if (request.tipo_ingreso === 'suelto') {
      if (ubicacionEncontrada.cantidad_suelto <= 0) {
        return {
          success: false,
          error: 'INSUFFICIENT_STOCK',
          message: 'No hay stock suelto disponible en esta ubicación'
        };
      }
    } else {
      // Para cajas, validar que exista la caja o se pueda crear
      // Por ahora, solo validamos que haya cajas disponibles si es necesario
    }
    
    // 6. Verificar si ya existe en items temporales (para sumar cantidad)
    const itemsTemporales = request.items_temporales || [];
    const itemExistente = itemsTemporales.find(item => 
      item.sku === producto.sku &&
      item.id_ubicacion === request.id_ubicacion &&
      item.codigo_caja === (request.codigo_caja || null) &&
      item.tipo_stock === (request.tipo_stock || 'general')
    );
    
    // 7. Calcular disponibilidad futura (simplificado)
    const cantidadNueva = 1;
    const impactoAcumulado = itemsTemporales
      .filter(item => item.sku === producto.sku)
      .reduce((acc, item) => {
        // Para ingresos, suma; para salidas, resta
        return esIngreso || esDevolucionRetiro ? acc + 1 : acc - 1;
      }, 0);
    
    const disponibilidadFutura = esIngreso || esDevolucionRetiro
      ? stockTotal + impactoAcumulado + cantidadNueva
      : stockTotal + impactoAcumulado - cantidadNueva;
    
    // 8. Obtener nombre de ubicación
    const ubicacionNombre = ubicacionEncontrada.ubicacion_nombre;
    
    // 9. Preparar respuesta
    return {
      success: true,
      message: itemExistente ? 'Item existente, incrementar cantidad' : 'Item preparado para agregar',
      item: {
        id_producto: producto.id_producto,
        sku: producto.sku,
        ean: producto.ean,
        descripcion: producto.descripcion,
        marca: productoCompleto?.marca_info?.nombre || productoCompleto?.marca,
        modelo: productoCompleto?.modelo,
        cantidad: cantidadNueva,
        ubicacion_id: request.id_ubicacion,
        ubicacion_nombre: ubicacionNombre,
        caja_codigo: request.tipo_ingreso === 'caja' ? (request.codigo_caja?.trim().toUpperCase() || null) : null,
        caja_id: null, // Se asignará al guardar si la caja ya existe
        tipo_stock: request.tipo_stock || 'general',
        stock_actual: stockTotal,
        disponibilidad_futura: disponibilidadFutura,
        es_duplicado: !!itemExistente,
        cantidad_anterior: itemExistente ? 1 : undefined // Simplificado, debería venir del frontend
      }
    };
  } catch (error) {
    console.error('Error en autoAddItem:', error);
    return {
      success: false,
      error: 'INTERNAL_ERROR',
      message: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

// ==========================================
// AUTO-AGREGAR ITEM PARA VENTAS (con priorización)
// ==========================================
export interface AutoAddSaleItemRequest {
  sku: string;
  id_canal: number;
  items_temporales?: Array<{ sku: string; id_ubicacion: number; codigo_caja?: string | null }>; // Para calcular disponibilidad futura
}

export interface AutoAddSaleItemResponse {
  success: boolean;
  message?: string;
  error?: string;
  tipo_resultado: 'suelto_agregado' | 'multiple_cajas' | 'otras_ubicaciones' | 'sin_stock' | 'stock_damaged';
  item?: {
    id_producto: number;
    sku: string;
    ean?: string;
    descripcion: string;
    marca?: string;
    modelo?: string;
    cantidad: number;
    ubicacion_id: number;
    ubicacion_nombre: string;
    caja_codigo: null;
    caja_id: null;
    tipo_stock: 'general' | 'damaged';
    stock_actual: number;
    disponibilidad_futura: number;
  };
  cajas_disponibles?: Array<{
    id_caja: number;
    codigo_caja: string;
    cantidad: number;
  }>;
  otras_ubicaciones?: StockDisponible[];
  stock_damaged?: StockDisponible[]; // Stock damaged disponible cuando no hay stock general
  tiene_stock_damaged?: boolean; // Flag para indicar si hay stock damaged
}

export async function autoAddSaleItem(pais: string, request: AutoAddSaleItemRequest): Promise<AutoAddSaleItemResponse> {
  try {
    const BODEGA_OFICINA_ID = 4;
    
    // 1. Validar canal
    if (!request.id_canal) {
      return {
        success: false,
        error: 'VALIDATION_ERROR',
        message: 'Selecciona un canal primero',
        tipo_resultado: 'sin_stock'
      };
    }
    
    // 2. Buscar producto y stock
    const stockResponse = await buscarStockProducto(pais, request.sku);
    if (!stockResponse.success || !stockResponse.data) {
      return {
        success: false,
        error: 'PRODUCT_NOT_FOUND',
        message: stockResponse.message || 'Producto no encontrado',
        tipo_resultado: 'sin_stock'
      };
    }
    
    const producto = stockResponse.data.producto;
    const stockTotal = stockResponse.data.stock_total || 0;
    
    // 3. Obtener información completa del producto - Solo si es necesario
    // Optimización: Solo buscar si realmente necesitamos marca/modelo
    let productoCompleto = null;
    try {
      const productoCompletoResponse = await getProductBySku(pais, producto.sku);
      productoCompleto = productoCompletoResponse.success ? productoCompletoResponse.data : null;
    } catch (err) {
      // Si falla, continuar sin marca/modelo (no es crítico)
      console.warn('No se pudo obtener información completa del producto:', err);
    }
    
    // 4. PRIORIDAD 1: Sueltos en Bodega Oficina (ID 4)
    const bodegaOficina = stockResponse.data.stock_disponible.find(u => u.id_ubicacion === BODEGA_OFICINA_ID);
    
    if (bodegaOficina && bodegaOficina.cantidad_suelto > 0) {
      // Calcular disponibilidad futura
      const itemsTemporales = request.items_temporales || [];
      const impactoAcumulado = itemsTemporales
        .filter(item => item.sku === producto.sku)
        .reduce((acc) => acc - 1, 0); // Ventas restan
      
      const disponibilidadFutura = stockTotal + impactoAcumulado - 1;
      
      return {
        success: true,
        message: 'Stock suelto disponible en Bodega Oficina',
        tipo_resultado: 'suelto_agregado',
        item: {
          id_producto: producto.id_producto,
          sku: producto.sku,
          ean: producto.ean,
          descripcion: producto.descripcion,
          marca: productoCompleto?.marca_info?.nombre || productoCompleto?.marca,
          modelo: productoCompleto?.modelo,
          cantidad: 1, // Siempre 1 para ventas (registros separados)
          ubicacion_id: BODEGA_OFICINA_ID,
          ubicacion_nombre: bodegaOficina.ubicacion_nombre,
          caja_codigo: null,
          caja_id: null,
          tipo_stock: 'general',
          stock_actual: stockTotal,
          disponibilidad_futura: disponibilidadFutura
        }
      };
    }
    
    // 5. PRIORIDAD 2: Cajas en Bodega Oficina
    if (bodegaOficina && bodegaOficina.cajas.length > 0) {
      if (bodegaOficina.cajas.length > 1) {
        // Múltiples cajas - retornar lista
        return {
          success: true,
          message: `Producto encontrado en ${bodegaOficina.cajas.length} cajas en Bodega Oficina`,
          tipo_resultado: 'multiple_cajas',
          cajas_disponibles: bodegaOficina.cajas.map(caja => ({
            id_caja: caja.id_caja,
            codigo_caja: caja.codigo_caja,
            cantidad: caja.cantidad
          }))
        };
      } else {
        // Una sola caja - retornar para escaneo de cantidad
        const caja = bodegaOficina.cajas[0];
        return {
          success: true,
          message: `Producto encontrado en caja ${caja.codigo_caja}. Escanea productos para contar cantidad.`,
          tipo_resultado: 'multiple_cajas', // Usar mismo tipo para manejar en frontend
          cajas_disponibles: [{
            id_caja: caja.id_caja,
            codigo_caja: caja.codigo_caja,
            cantidad: caja.cantidad
          }]
        };
      }
    }
    
    // 6. PRIORIDAD 3: Otras ubicaciones
    const otrasUbicaciones = stockResponse.data.stock_disponible.filter(u => u.id_ubicacion !== BODEGA_OFICINA_ID);
    const tieneStockOtras = otrasUbicaciones.some(u => u.cantidad_suelto > 0 || u.cajas.length > 0);
    
    if (tieneStockOtras) {
      return {
        success: true,
        message: 'No hay stock suelto ni en caja en Bodega Oficina, pero hay más piezas en otras ubicaciones',
        tipo_resultado: 'otras_ubicaciones',
        otras_ubicaciones: otrasUbicaciones
      };
    }
    
    // 7. Si NO hay stock general en ninguna ubicación (ni sueltos ni cajas), verificar stock damaged
    // IMPORTANTE: Verificar stock damaged ANTES de retornar "sin_stock"
    console.log('🔍 [VENTAS] Verificando stock damaged. Stock total:', stockTotal);
    console.log('🔍 [VENTAS] Stock disponible:', stockResponse.data.stock_disponible?.length || 0, 'ubicaciones');
    console.log('🔍 [VENTAS] Tiene stock damaged?', stockResponse.data.tiene_stock_damaged);
    console.log('🔍 [VENTAS] Stock damaged data:', stockResponse.data.stock_damaged);
    console.log('🔍 [VENTAS] Stock damaged length:', stockResponse.data.stock_damaged?.length || 0);
    
    // Si no hay stock general (stockTotal === 0), SIEMPRE verificar stock damaged
    if (stockTotal === 0) {
      console.log('⚠️ [VENTAS] Stock total es 0, verificando stock damaged...');
      
      // Verificar si hay stock damaged disponible
      if (stockResponse.data.tiene_stock_damaged && stockResponse.data.stock_damaged && stockResponse.data.stock_damaged.length > 0) {
        console.log('✅ [VENTAS] Stock damaged encontrado:', stockResponse.data.stock_damaged.length, 'ubicaciones');
        
        // Calcular total de stock damaged para el log
        const totalDamaged = stockResponse.data.stock_damaged.reduce((sum, ub) => {
          const sueltosTotal = ub.cantidad_suelto;
          const cajasTotal = ub.cajas.reduce((s, c) => s + c.cantidad, 0);
          return sum + sueltosTotal + cajasTotal;
        }, 0);
        console.log('✅ [VENTAS] Total stock damaged:', totalDamaged, 'unidades');
        
        return {
          success: true,
          message: `No hay stock general, pero hay ${totalDamaged} unidad(es) en merma (damaged) disponible`,
          tipo_resultado: 'stock_damaged',
          stock_damaged: stockResponse.data.stock_damaged,
          tiene_stock_damaged: true
        };
      } else {
        console.log('⚠️ [VENTAS] No hay stock general ni stock damaged disponible');
        console.log('⚠️ [VENTAS] tiene_stock_damaged:', stockResponse.data.tiene_stock_damaged);
        console.log('⚠️ [VENTAS] stock_damaged existe?', !!stockResponse.data.stock_damaged);
        console.log('⚠️ [VENTAS] stock_damaged length:', stockResponse.data.stock_damaged?.length || 0);
      }
    } else {
      console.log('ℹ️ [VENTAS] Hay stock general disponible, no se verifica stock damaged');
    }
    
    // 8. Sin stock disponible (ni general ni damaged)
    return {
      success: false,
      error: 'INSUFFICIENT_STOCK',
      message: 'No hay stock disponible para este producto en ninguna ubicación',
      tipo_resultado: 'sin_stock'
    };
  } catch (error) {
    console.error('Error en autoAddSaleItem:', error);
    return {
      success: false,
      error: 'INTERNAL_ERROR',
      message: error instanceof Error ? error.message : 'Error desconocido',
      tipo_resultado: 'sin_stock'
    };
  }
}