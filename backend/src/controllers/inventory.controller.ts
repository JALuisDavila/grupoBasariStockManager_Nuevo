import { Request, Response } from 'express';
import {
  getStockGeneral,
  getResumenUbicaciones,
  getStockPorUbicacion,
  getStockIndividualPorUbicacion,
  getStockPorCaja,
  getStockSuelto,
  ajustarStock,
  getAllUbicaciones,
  createUbicacion,
  updateUbicacion,
  deleteUbicacion,
  getAllCajas,
  getCajasConContenido,
  createCaja,
  updateCaja,
  deleteCaja,
  buscarStockProducto,
  buscarCaja,
  getTopProductosPorStock
} from '../services/inventory.service.js';

// ==========================================
// VISTAS DE STOCK
// ==========================================

/**
 * Obtener stock general (consolidado por producto)
 */
export async function getStockGeneralController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const stock = await getStockGeneral(userPais);
    
    res.status(200).json({
      success: true,
      data: stock
    });
  } catch (error) {
    console.error('Error al obtener stock general:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener stock general',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * Obtener resumen por ubicaciones (para Dashboard)
 */
export async function getResumenUbicacionesController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const resumen = await getResumenUbicaciones(userPais);
    
    res.status(200).json({
      success: true,
      data: resumen
    });
  } catch (error) {
    console.error('Error al obtener resumen de ubicaciones:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener resumen de ubicaciones',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * Obtener stock por ubicación
 */
export async function getStockPorUbicacionController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const stock = await getStockPorUbicacion(userPais);
    
    res.status(200).json({
      success: true,
      data: stock
    });
  } catch (error) {
    console.error('Error al obtener stock por ubicación:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener stock por ubicación',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * Obtener stock individual por ubicación (sin agrupar)
 */
export async function getStockIndividualPorUbicacionController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const idUbicacion = req.query.id_ubicacion ? parseInt(req.query.id_ubicacion as string) : undefined;
    
    const stock = await getStockIndividualPorUbicacion(userPais, idUbicacion);
    
    res.status(200).json({
      success: true,
      data: stock
    });
  } catch (error) {
    console.error('Error al obtener stock individual por ubicación:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener stock individual por ubicación',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * Obtener stock por caja
 */
export async function getStockPorCajaController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const stock = await getStockPorCaja(userPais);
    
    res.status(200).json({
      success: true,
      data: stock
    });
  } catch (error) {
    console.error('Error al obtener stock por caja:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener stock por caja',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * Obtener stock suelto (sin caja)
 */
export async function getStockSueltoController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const stock = await getStockSuelto(userPais);
    
    res.status(200).json({
      success: true,
      data: stock
    });
  } catch (error) {
    console.error('Error al obtener stock suelto:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener stock suelto',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// AJUSTE DE STOCK
// ==========================================

/**
 * Ajustar stock (entrada, salida o ajuste manual)
 */
export async function ajustarStockController(req: Request, res: Response): Promise<void> {
  try {
    const {
      id_producto,
      id_ubicacion,
      id_caja,
      tipo_movimiento,
      cantidad,
      tipo_stock,
      motivo
    } = req.body;

    // Validaciones
    if (!id_producto || !id_ubicacion) {
      res.status(400).json({
        success: false,
        message: 'id_producto e id_ubicacion son requeridos'
      });
      return;
    }

    if (!tipo_movimiento || !['entrada', 'salida', 'ajuste'].includes(tipo_movimiento)) {
      res.status(400).json({
        success: false,
        message: 'tipo_movimiento debe ser "entrada", "salida" o "ajuste"'
      });
      return;
    }

    if (!cantidad || cantidad <= 0) {
      res.status(400).json({
        success: false,
        message: 'La cantidad debe ser mayor a 0'
      });
      return;
    }

    if (!motivo || motivo.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'El motivo es requerido'
      });
      return;
    }

    const stock = await ajustarStock({
      id_producto: Number(id_producto),
      id_ubicacion: Number(id_ubicacion),
      id_caja: id_caja ? Number(id_caja) : null,
      tipo_movimiento,
      cantidad: Number(cantidad),
      tipo_stock: tipo_stock || 'general',
      motivo
    });

    res.status(200).json({
      success: true,
      data: stock,
      message: `Stock ajustado exitosamente (${tipo_movimiento})`
    });
  } catch (error) {
    console.error('Error al ajustar stock:', error);
    res.status(500).json({
      success: false,
      message: 'Error al ajustar stock',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// GESTIÓN DE UBICACIONES
// ==========================================

/**
 * Obtener todas las ubicaciones
 */
export async function getAllUbicacionesController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const ubicaciones = await getAllUbicaciones(userPais);
    
    res.status(200).json({
      success: true,
      data: ubicaciones
    });
  } catch (error) {
    console.error('Error al obtener ubicaciones:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener ubicaciones',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * Crear nueva ubicación
 */
export async function createUbicacionController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const { nombre, descripcion, tipo, activa } = req.body;

    if (!nombre || nombre.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'El nombre es requerido'
      });
      return;
    }

    const ubicacion = await createUbicacion(userPais, {
      nombre: nombre.trim(),
      descripcion: descripcion || null,
      tipo: tipo || 'bodega',
      activa: activa !== undefined ? activa : true
    });

    res.status(201).json({
      success: true,
      data: ubicacion,
      message: 'Ubicación creada exitosamente'
    });
  } catch (error) {
    console.error('Error al crear ubicación:', error);
    res.status(500).json({
      success: false,
      message: 'Error al crear ubicación',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * Actualizar ubicación
 */
export async function updateUbicacionController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const id = parseInt(req.params.id);
    
    if (isNaN(id)) {
      res.status(400).json({
        success: false,
        message: 'ID inválido'
      });
      return;
    }

    const { nombre, descripcion, tipo, activa } = req.body;

    const ubicacion = await updateUbicacion(userPais, id, {
      nombre,
      descripcion,
      tipo,
      activa
    });

    res.status(200).json({
      success: true,
      data: ubicacion,
      message: 'Ubicación actualizada exitosamente'
    });
  } catch (error) {
    console.error('Error al actualizar ubicación:', error);
    res.status(500).json({
      success: false,
      message: 'Error al actualizar ubicación',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * Eliminar ubicación
 */
export async function deleteUbicacionController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const id = parseInt(req.params.id);
    
    if (isNaN(id)) {
      res.status(400).json({
        success: false,
        message: 'ID inválido'
      });
      return;
    }

    await deleteUbicacion(userPais, id);

    res.status(200).json({
      success: true,
      message: 'Ubicación eliminada exitosamente'
    });
  } catch (error) {
    console.error('Error al eliminar ubicación:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Error al eliminar ubicación',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// GESTIÓN DE CAJAS
// ==========================================

/**
 * Obtener todas las cajas
 */
export async function getAllCajasController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const cajas = await getAllCajas(userPais);
    
    res.status(200).json({
      success: true,
      data: cajas
    });
  } catch (error) {
    console.error('Error al obtener cajas:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener cajas',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * Obtener todas las cajas con su contenido (para el menú de gestión de cajas)
 */
export async function getCajasConContenidoController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const cajas = await getCajasConContenido(userPais);
    
    res.status(200).json({
      success: true,
      data: cajas
    });
  } catch (error) {
    console.error('Error al obtener cajas con contenido:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener cajas con contenido',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * Crear nueva caja
 */
export async function createCajaController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const { codigo_caja, id_ubicacion, estatus } = req.body;

    if (!codigo_caja || codigo_caja.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'El código de caja es requerido'
      });
      return;
    }

    if (!id_ubicacion) {
      res.status(400).json({
        success: false,
        message: 'La ubicación es requerida'
      });
      return;
    }

    const caja = await createCaja(userPais, {
      codigo_caja: codigo_caja.trim(),
      id_ubicacion: Number(id_ubicacion),
      estatus: estatus || 'activa'
    });

    res.status(201).json({
      success: true,
      data: caja,
      message: 'Caja creada exitosamente'
    });
  } catch (error) {
    console.error('Error al crear caja:', error);
    res.status(500).json({
      success: false,
      message: 'Error al crear caja',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * Actualizar caja
 * RESTRICCIÓN: Solo se puede modificar codigo_caja desde el menú de gestión de cajas
 * NO se permite modificar id_ubicacion ni estatus (eso lo manejan los movimientos)
 */
export async function updateCajaController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const id = parseInt(req.params.id);
    
    if (isNaN(id)) {
      res.status(400).json({
        success: false,
        message: 'ID inválido'
      });
      return;
    }

    const { codigo_caja, id_ubicacion, estatus } = req.body;

    // VALIDACIÓN: Solo permitir editar codigo_caja
    // Si se intenta modificar ubicación o estatus, rechazar
    if (id_ubicacion !== undefined || estatus !== undefined) {
      res.status(403).json({
        success: false,
        message: 'No se permite modificar la ubicación o estatus de la caja desde este endpoint. Solo se puede editar el código de la caja.'
      });
      return;
    }

    if (!codigo_caja || codigo_caja.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'El código de caja es requerido'
      });
      return;
    }

    const caja = await updateCaja(userPais, id, {
      codigo_caja: codigo_caja.trim()
    });

    res.status(200).json({
      success: true,
      data: caja,
      message: 'Código de caja actualizado exitosamente'
    });
  } catch (error) {
    console.error('Error al actualizar caja:', error);
    res.status(500).json({
      success: false,
      message: 'Error al actualizar caja',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * Eliminar caja
 */
export async function deleteCajaController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const id = parseInt(req.params.id);
    
    if (isNaN(id)) {
      res.status(400).json({
        success: false,
        message: 'ID inválido'
      });
      return;
    }

    await deleteCaja(userPais, id);

    res.status(200).json({
      success: true,
      message: 'Caja eliminada exitosamente'
    });
  } catch (error) {
    console.error('Error al eliminar caja:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Error al eliminar caja',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// BÚSQUEDA DE STOCK
// ==========================================

/**
 * Buscar stock disponible de un producto con prioridad en Bodega Oficina
 * GET /api/inventory/search/:sku
 */
export async function buscarStockProductoController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const { sku } = req.params;

    console.log('🚀 [BÚSQUEDA STOCK] Request recibida para SKU:', sku);

    if (!sku) {
      res.status(400).json({
        success: false,
        message: 'SKU o EAN requerido'
      });
      return;
    }

    const result = await buscarStockProducto(userPais, sku);

    console.log('📋 [BÚSQUEDA STOCK] Resultado:', result.success ? 'ÉXITO' : 'ERROR');

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    console.error('❌ [BÚSQUEDA STOCK] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error al buscar stock del producto',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * Buscar caja por código y listar productos dentro
 * GET /api/inventory/search-box/:codigo
 */
export async function buscarCajaController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const { codigo } = req.params;

    console.log('🚀 [BÚSQUEDA CAJA] Request recibida para código:', codigo);

    if (!codigo) {
      res.status(400).json({
        success: false,
        message: 'Código de caja requerido'
      });
      return;
    }

    const result = await buscarCaja(userPais, codigo);

    console.log('📋 [BÚSQUEDA CAJA] Resultado:', result.success ? 'ÉXITO' : 'ERROR');
    if (result.success && result.data) {
      console.log('📦 Es caja mixta:', result.data.es_mixta);
    }

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    console.error('❌ [BÚSQUEDA CAJA] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error al buscar la caja',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// TOP PRODUCTOS POR STOCK (Dashboard)
// ==========================================
export async function getTopProductosPorStockController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const topProductos = await getTopProductosPorStock(userPais);

    res.status(200).json({
      success: true,
      message: 'Top productos por stock obtenidos exitosamente',
      data: topProductos
    });
  } catch (error) {
    console.error('Error en getTopProductosPorStockController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener top productos por stock',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}
