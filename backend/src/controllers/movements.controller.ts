// ==========================================
// CONTROLLER: MOVIMIENTOS DE INVENTARIO
// ==========================================
import { Request, Response } from 'express';
import {
  getAllMovimientos,
  getMovimientoById,
  createMovimiento,
  createMovimientosLote,
  updateMovimiento,
  deleteMovimiento,
  getEstadisticasMovimientos
} from '../services/movements.service.js';
import type {
  CreateMovimientoData,
  UpdateMovimientoData,
  CreateMovimientosLoteData,
  MovimientosFiltros
} from '../types';

// ==========================================
// GET /api/movements - Obtener todos los movimientos
// ==========================================
export async function getAllMovimientosController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    
    // Obtener filtros desde query params
    const filtros: MovimientosFiltros = {
      estado: req.query.estado as any,
      tipo_movimiento: req.query.tipo_movimiento as any,
      id_producto: req.query.id_producto ? parseInt(req.query.id_producto as string) : undefined,
      id_ubicacion_origen: req.query.id_ubicacion_origen ? parseInt(req.query.id_ubicacion_origen as string) : undefined,
      id_ubicacion_destino: req.query.id_ubicacion_destino ? parseInt(req.query.id_ubicacion_destino as string) : undefined,
      fecha_desde: req.query.fecha_desde as string,
      fecha_hasta: req.query.fecha_hasta as string,
      creado_por: req.query.creado_por as string,
      aprobado_por: req.query.aprobado_por as string,
      numero_envio_full: req.query.numero_envio_full as string
    };

    const movimientos = await getAllMovimientos(userPais, filtros);

    res.status(200).json({
      success: true,
      message: 'Movimientos obtenidos exitosamente',
      data: movimientos
    });
  } catch (error) {
    console.error('❌ Error en getAllMovimientosController:', error);
    console.error('❌ Detalles del error:', JSON.stringify(error, null, 2));
    res.status(500).json({
      success: false,
      message: 'Error al obtener movimientos',
      error: error instanceof Error ? error.message : String(error)
    });
  }
}

// ==========================================
// GET /api/movements/:id - Obtener movimiento por ID
// ==========================================
export async function getMovimientoByIdController(req: Request, res: Response): Promise<void> {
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

    const movimiento = await getMovimientoById(userPais, id);

    if (!movimiento) {
      res.status(404).json({
        success: false,
        message: 'Movimiento no encontrado'
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Movimiento obtenido exitosamente',
      data: movimiento
    });
  } catch (error) {
    console.error('Error en getMovimientoByIdController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener movimiento',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// POST /api/movements - Crear un solo movimiento
// ==========================================
export async function createMovimientoController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const movimientoData: CreateMovimientoData = req.body;

    // Validaciones básicas
    if (!movimientoData.id_producto || !movimientoData.tipo_movimiento || !movimientoData.cantidad) {
      res.status(400).json({
        success: false,
        message: 'Faltan campos obligatorios (id_producto, tipo_movimiento, cantidad)'
      });
      return;
    }

    if (movimientoData.cantidad <= 0) {
      res.status(400).json({
        success: false,
        message: 'La cantidad debe ser mayor a 0'
      });
      return;
    }

    // Validar que si es ajuste, tenga tipo_ajuste
    if (movimientoData.tipo_movimiento === 'ajuste' && !movimientoData.tipo_ajuste) {
      res.status(400).json({
        success: false,
        message: 'Los ajustes deben tener un tipo_ajuste especificado'
      });
      return;
    }

    const nuevoMovimiento = await createMovimiento(userPais, movimientoData);

    res.status(201).json({
      success: true,
      message: 'Movimiento creado exitosamente',
      data: nuevoMovimiento
    });
  } catch (error) {
    console.error('Error en createMovimientoController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al crear movimiento',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// POST /api/movements/batch - Crear múltiples movimientos (lote)
// ==========================================
export async function createMovimientosLoteController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const loteData: CreateMovimientosLoteData = req.body;

    // Validaciones
    if (!loteData.tipo_movimiento || !loteData.items || loteData.items.length === 0) {
      res.status(400).json({
        success: false,
        message: 'Faltan campos obligatorios (tipo_movimiento, items)'
      });
      return;
    }

    if (loteData.tipo_movimiento === 'ajuste' && !loteData.tipo_ajuste) {
      res.status(400).json({
        success: false,
        message: 'Los ajustes deben tener un tipo_ajuste especificado'
      });
      return;
    }

    // Validar que todos los items tengan cantidad > 0
    const itemsInvalidos = loteData.items.filter(item => item.cantidad <= 0);
    if (itemsInvalidos.length > 0) {
      res.status(400).json({
        success: false,
        message: 'Todos los items deben tener cantidad mayor a 0'
      });
      return;
    }

    const resultado = await createMovimientosLote(userPais, loteData);

    if (!resultado.success) {
      res.status(500).json(resultado);
      return;
    }

    res.status(201).json(resultado);
  } catch (error) {
    console.error('Error en createMovimientosLoteController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al crear movimientos en lote',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// PATCH /api/movements/:id - Actualizar movimiento (Aprobar/Rechazar)
// ==========================================
export async function updateMovimientoController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const id = parseInt(req.params.id);
    const updateData: UpdateMovimientoData = req.body;

    if (isNaN(id)) {
      res.status(400).json({
        success: false,
        message: 'ID inválido'
      });
      return;
    }

    // Validar que si se rechaza, tenga motivo
    if (updateData.estado === 'rechazado' && !updateData.motivo) {
      res.status(400).json({
        success: false,
        message: 'Los movimientos rechazados deben tener un motivo'
      });
      return;
    }

    // Validar que si se aprueba/rechaza, tenga aprobado_por
    if (updateData.estado && updateData.estado !== 'pendiente' && !updateData.aprobado_por) {
      res.status(400).json({
        success: false,
        message: 'Debe especificar quién aprueba o rechaza el movimiento'
      });
      return;
    }

    const movimientoActualizado = await updateMovimiento(userPais, id, updateData);

    res.status(200).json({
      success: true,
      message: `Movimiento ${updateData.estado === 'aprobado' ? 'aprobado' : updateData.estado === 'rechazado' ? 'rechazado' : 'actualizado'} exitosamente`,
      data: movimientoActualizado
    });
  } catch (error) {
    console.error('Error en updateMovimientoController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al actualizar movimiento',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// DELETE /api/movements/:id - Eliminar movimiento (solo pendientes)
// ==========================================
export async function deleteMovimientoController(req: Request, res: Response): Promise<void> {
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

    await deleteMovimiento(userPais, id);

    res.status(200).json({
      success: true,
      message: 'Movimiento eliminado exitosamente'
    });
  } catch (error) {
    console.error('Error en deleteMovimientoController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al eliminar movimiento',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// GET /api/movements/stats - Obtener estadísticas
// ==========================================
export async function getEstadisticasMovimientosController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const estadisticas = await getEstadisticasMovimientos(userPais);

    res.status(200).json({
      success: true,
      message: 'Estadísticas obtenidas exitosamente',
      data: estadisticas
    });
  } catch (error) {
    console.error('Error en getEstadisticasMovimientosController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener estadísticas',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

