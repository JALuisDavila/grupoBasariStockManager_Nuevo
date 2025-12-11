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
  getEstadisticasMovimientos,
  getResumenPendientes,
  aprobarTodosPendientes,
  rechazarTodosPendientes,
  aprobarPendientesPorTipo,
  rechazarPendientesPorTipo,
  aprobarPendientesPorNumeroEnvioFull,
  rechazarPendientesPorNumeroEnvioFull,
  autoAddItem,
  autoAddSaleItem,
  type AutoAddItemRequest,
  type AutoAddSaleItemRequest
} from '../services/movements.service.js';
import type {
  CreateMovimientoData,
  UpdateMovimientoData,
  CreateMovimientosLoteData,
  MovimientosFiltros,
  ItemMovimientoTemporal
} from '../types/index.js';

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
    const itemsInvalidos = loteData.items.filter((item: ItemMovimientoTemporal) => item.cantidad <= 0);
    if (itemsInvalidos.length > 0) {
      res.status(400).json({
        success: false,
        message: 'Todos los items deben tener cantidad mayor a 0'
      });
      return;
    }

    // Validar que creado_por esté presente y sea un UUID válido
    if (!loteData.creado_por || loteData.creado_por.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'El campo creado_por es obligatorio. Usuario no autenticado.'
      });
      return;
    }

    // Validar formato UUID básico (debe tener 36 caracteres con guiones)
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(loteData.creado_por)) {
      res.status(400).json({
        success: false,
        message: 'El campo creado_por debe ser un UUID válido'
      });
      return;
    }

    console.log('🔍 [CONTROLLER] Datos recibidos:', JSON.stringify(loteData, null, 2));
    console.log('🔍 [CONTROLLER] País:', userPais);
    console.log('🔍 [CONTROLLER] Tipo movimiento:', loteData.tipo_movimiento);
    console.log('🔍 [CONTROLLER] Items:', loteData.items?.length || 0);
    console.log('🔍 [CONTROLLER] Creado por:', loteData.creado_por);

    const resultado = await createMovimientosLote(userPais, loteData);

    console.log('🔍 [CONTROLLER] Resultado:', JSON.stringify(resultado, null, 2));

    if (!resultado.success) {
      // Si el resultado tiene un mensaje específico, usarlo
      const statusCode = resultado.message?.includes('no encontrado') || 
                        resultado.message?.includes('insuficiente') || 
                        resultado.message?.includes('Stock') ||
                        resultado.message?.includes('requiere')
                        ? 400 : 500;
      
      console.error('❌ [CONTROLLER] Error en resultado:', resultado.message);
      console.error('❌ [CONTROLLER] Status code:', statusCode);
      
      res.status(statusCode).json(resultado);
      return;
    }

    res.status(201).json(resultado);
  } catch (error) {
    console.error('❌ [CONTROLLER] Error capturado en catch:', error);
    console.error('❌ [CONTROLLER] Stack:', error instanceof Error ? error.stack : 'No stack');
    console.error('❌ [CONTROLLER] Error completo:', JSON.stringify(error, null, 2));
    
    // Determinar código de estado según el tipo de error
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    const isValidationError = errorMessage.includes('no encontrado') || 
                              errorMessage.includes('insuficiente') || 
                              errorMessage.includes('Stock') ||
                              errorMessage.includes('requiere') ||
                              errorMessage.includes('está');
    
    res.status(isValidationError ? 400 : 500).json({
      success: false,
      message: errorMessage,
      error: errorMessage
    });
  }
}

// ==========================================
// PATCH /api/movements/:id - Actualizar movimiento (Aprobar/Rechazar)
// ==========================================
export async function updateMovimientoController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const userId = req.headers['x-user-id'] as string;
    const id = parseInt(req.params.id);
    const updateData: UpdateMovimientoData = req.body;

    console.log('🔍 [UPDATE MOVIMIENTO] Datos recibidos:', {
      id,
      userPais,
      userId,
      estado: updateData.estado,
      aprobado_por: updateData.aprobado_por,
      updateData: JSON.stringify(updateData, null, 2)
    });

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

    // Si se está aprobando o rechazando, usar el userId del header si no viene en el body
    if (updateData.estado && updateData.estado !== 'pendiente') {
      if (!updateData.aprobado_por) {
        if (userId) {
          updateData.aprobado_por = userId;
          console.log('✅ [UPDATE MOVIMIENTO] aprobado_por obtenido del header:', userId);
        } else {
          res.status(400).json({
            success: false,
            message: 'Debe especificar quién aprueba o rechaza el movimiento (x-user-id en headers o aprobado_por en body)'
          });
          return;
        }
      } else {
        console.log('✅ [UPDATE MOVIMIENTO] aprobado_por viene en el body:', updateData.aprobado_por);
      }
    }

    console.log('🔍 [UPDATE MOVIMIENTO] Llamando a updateMovimiento con:', {
      pais: userPais,
      id,
      updateData: JSON.stringify(updateData, null, 2)
    });

    const movimientoActualizado = await updateMovimiento(userPais, id, updateData);

    console.log('✅ [UPDATE MOVIMIENTO] Movimiento actualizado exitosamente:', movimientoActualizado.id_movimiento);

    res.status(200).json({
      success: true,
      message: `Movimiento ${updateData.estado === 'aprobado' ? 'aprobado' : updateData.estado === 'rechazado' ? 'rechazado' : 'actualizado'} exitosamente`,
      data: movimientoActualizado
    });
  } catch (error) {
    console.error('❌ [UPDATE MOVIMIENTO] Error capturado:', error);
    console.error('❌ [UPDATE MOVIMIENTO] Stack:', error instanceof Error ? error.stack : 'No stack');
    console.error('❌ [UPDATE MOVIMIENTO] Error completo:', JSON.stringify(error, null, 2));
    
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    
    res.status(500).json({
      success: false,
      message: 'Error al actualizar movimiento',
      error: errorMessage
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

// ==========================================
// GET /api/movements/pending-summary - Obtener resumen de pendientes
// ==========================================
export async function getResumenPendientesController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const resumen = await getResumenPendientes(userPais);

    res.status(200).json({
      success: true,
      message: 'Resumen de pendientes obtenido exitosamente',
      data: resumen
    });
  } catch (error) {
    console.error('Error en getResumenPendientesController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener resumen de pendientes',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// POST /api/movements/approve-all - Aprobar todos los pendientes
// ==========================================
export async function aprobarTodosPendientesController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const { aprobado_por } = req.body;

    if (!aprobado_por) {
      res.status(400).json({
        success: false,
        message: 'Debe especificar quién aprueba los movimientos (aprobado_por)'
      });
      return;
    }

    const resultado = await aprobarTodosPendientes(userPais, aprobado_por);

    res.status(200).json({
      success: true,
      message: resultado.message,
      data: resultado
    });
  } catch (error) {
    console.error('Error en aprobarTodosPendientesController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al aprobar todos los movimientos pendientes',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// POST /api/movements/reject-all - Rechazar todos los pendientes
// ==========================================
export async function rechazarTodosPendientesController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const { aprobado_por, motivo } = req.body;

    if (!aprobado_por) {
      res.status(400).json({
        success: false,
        message: 'Debe especificar quién rechaza los movimientos (aprobado_por)'
      });
      return;
    }

    if (!motivo) {
      res.status(400).json({
        success: false,
        message: 'Debe especificar el motivo del rechazo masivo'
      });
      return;
    }

    const resultado = await rechazarTodosPendientes(userPais, aprobado_por, motivo);

    res.status(200).json({
      success: true,
      message: resultado.message,
      data: resultado
    });
  } catch (error) {
    console.error('Error en rechazarTodosPendientesController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al rechazar todos los movimientos pendientes',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// POST /api/movements/approve-by-type - Aprobar pendientes por tipo
// ==========================================
export async function aprobarPendientesPorTipoController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const { tipo_movimiento, aprobado_por } = req.body;

    if (!tipo_movimiento) {
      res.status(400).json({
        success: false,
        message: 'Debe especificar el tipo de movimiento'
      });
      return;
    }

    if (!aprobado_por) {
      res.status(400).json({
        success: false,
        message: 'Debe especificar quién aprueba los movimientos (aprobado_por)'
      });
      return;
    }

    const resultado = await aprobarPendientesPorTipo(userPais, tipo_movimiento, aprobado_por);

    res.status(200).json({
      success: true,
      message: resultado.message,
      data: resultado
    });
  } catch (error) {
    console.error('Error en aprobarPendientesPorTipoController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al aprobar movimientos pendientes por tipo',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// POST /api/movements/reject-by-type - Rechazar pendientes por tipo
// ==========================================
export async function rechazarPendientesPorTipoController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const { tipo_movimiento, aprobado_por, motivo } = req.body;

    if (!tipo_movimiento) {
      res.status(400).json({
        success: false,
        message: 'Debe especificar el tipo de movimiento'
      });
      return;
    }

    if (!aprobado_por) {
      res.status(400).json({
        success: false,
        message: 'Debe especificar quién rechaza los movimientos (aprobado_por)'
      });
      return;
    }

    if (!motivo) {
      res.status(400).json({
        success: false,
        message: 'Debe especificar el motivo del rechazo'
      });
      return;
    }

    const resultado = await rechazarPendientesPorTipo(userPais, tipo_movimiento, aprobado_por, motivo);

    res.status(200).json({
      success: true,
      message: resultado.message,
      data: resultado
    });
  } catch (error) {
    console.error('Error en rechazarPendientesPorTipoController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al rechazar movimientos pendientes por tipo',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// POST /api/movements/approve-by-envio - Aprobar pendientes por número de envío full
// ==========================================
export async function aprobarPendientesPorEnvioController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const { numero_envio_full, aprobado_por } = req.body;

    if (!numero_envio_full) {
      res.status(400).json({
        success: false,
        message: 'Debe especificar el número de envío full'
      });
      return;
    }

    if (!aprobado_por) {
      res.status(400).json({
        success: false,
        message: 'Debe especificar quién aprueba los movimientos (aprobado_por)'
      });
      return;
    }

    const resultado = await aprobarPendientesPorNumeroEnvioFull(userPais, numero_envio_full, aprobado_por);

    res.status(200).json({
      success: true,
      message: resultado.message,
      data: resultado
    });
  } catch (error) {
    console.error('Error en aprobarPendientesPorEnvioController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al aprobar movimientos pendientes por número de envío',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// POST /api/movements/reject-by-envio - Rechazar pendientes por número de envío full
// ==========================================
export async function rechazarPendientesPorEnvioController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const { numero_envio_full, aprobado_por, motivo } = req.body;

    if (!numero_envio_full) {
      res.status(400).json({
        success: false,
        message: 'Debe especificar el número de envío full'
      });
      return;
    }

    if (!aprobado_por) {
      res.status(400).json({
        success: false,
        message: 'Debe especificar quién rechaza los movimientos (aprobado_por)'
      });
      return;
    }

    if (!motivo) {
      res.status(400).json({
        success: false,
        message: 'Debe especificar el motivo del rechazo'
      });
      return;
    }

    const resultado = await rechazarPendientesPorNumeroEnvioFull(userPais, numero_envio_full, aprobado_por, motivo);

    res.status(200).json({
      success: true,
      message: resultado.message,
      data: resultado
    });
  } catch (error) {
    console.error('Error en rechazarPendientesPorEnvioController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al rechazar movimientos pendientes por número de envío',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// POST /api/movements/auto-add-item - Auto-agregar item para ingresos/devoluciones/retiros
// ==========================================
export async function autoAddItemController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const request: AutoAddItemRequest = req.body;
    
    // Validaciones básicas
    if (!request.sku || !request.tipo_movimiento || !request.id_ubicacion) {
      res.status(400).json({
        success: false,
        message: 'Faltan campos obligatorios (sku, tipo_movimiento, id_ubicacion)'
      });
      return;
    }
    
    const result = await autoAddItem(userPais, request);
    
    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error en autoAddItemController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al procesar auto-agregar item',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// POST /api/movements/auto-add-sale-item - Auto-agregar item para ventas (con priorización)
// ==========================================
export async function autoAddSaleItemController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const request: AutoAddSaleItemRequest = req.body;
    
    // Validaciones básicas
    if (!request.sku || !request.id_canal) {
      res.status(400).json({
        success: false,
        message: 'Faltan campos obligatorios (sku, id_canal)'
      });
      return;
    }
    
    const result = await autoAddSaleItem(userPais, request);
    
    if (result.success || result.tipo_resultado === 'multiple_cajas' || result.tipo_resultado === 'otras_ubicaciones') {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error en autoAddSaleItemController:', error);
    res.status(500).json({
      success: false,
      message: 'Error al procesar auto-agregar item de venta',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

