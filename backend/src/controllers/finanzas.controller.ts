import { Request, Response } from 'express';
import { FinanzasService } from '../services/finanzas.service.js';
import {
  CreatedHistorialPrecioResponse,
  UpdatedHistorialPrecioResponse,
  HistorialPreciosFiltros
} from '../types/index.js';

export class FinanzasController {
  // ==========================================
  // CREAR NUEVO PRECIO
  // ==========================================
  static async crearPrecio(req: Request, res: Response): Promise<void> {
    try {
      const { id_producto, precio, observaciones, id_usuario } = req.body;
      
      // Validar datos requeridos
      if (!id_producto || !precio || !id_usuario) {
        res.status(400).json({ 
          success: false, 
          message: 'id_producto, precio e id_usuario son requeridos' 
        });
        return;
      }

      const precioData = {
        id_producto,
        precio,
        observaciones,
        id_usuario
      };

      const nuevoPrecio = await FinanzasService.crearPrecio(precioData);
      
      res.status(201).json({ 
        success: true, 
        message: 'Precio registrado exitosamente', 
        data: nuevoPrecio 
      });
    } catch (error: any) {
      res.status(500).json({ 
        success: false, 
        message: error.message 
      });
    }
  }

  // ==========================================
  // OBTENER HISTORIAL POR PRODUCTO
  // ==========================================
  static async obtenerHistorialPorProducto(req: Request, res: Response): Promise<void> {
    try {
      const { idProducto } = req.params;
      const filtros: HistorialPreciosFiltros = req.query;

      const historial = await FinanzasService.obtenerHistorialPorProducto(
        parseInt(idProducto), 
        filtros
      );

      res.status(200).json({ 
        success: true, 
        data: historial 
      });
    } catch (error: any) {
      res.status(500).json({ 
        success: false, 
        message: error.message 
      });
    }
  }

  // ==========================================
  // OBTENER ESTADÍSTICAS DE PRECIO
  // ==========================================
  static async obtenerEstadisticasPrecio(req: Request, res: Response): Promise<void> {
    try {
      const { idProducto } = req.params;

      const estadisticas = await FinanzasService.obtenerEstadisticasPrecio(
        parseInt(idProducto)
      );

      if (!estadisticas) {
        res.status(404).json({ 
          success: false, 
          message: 'No se encontraron estadísticas para este producto' 
        });
        return;
      }

      res.status(200).json({ 
        success: true, 
        data: estadisticas 
      });
    } catch (error: any) {
      res.status(500).json({ 
        success: false, 
        message: error.message 
      });
    }
  }

  // ==========================================
  // ACTUALIZAR PRECIO
  // ==========================================
  static async actualizarPrecio(req: Request, res: Response): Promise<void> {
    try {
      const { idHistorial } = req.params;
      const data: UpdatedHistorialPrecioResponse = req.body;

      const precioActualizado = await FinanzasService.actualizarPrecio(
        parseInt(idHistorial), 
        data
      );

      res.status(200).json({ 
        success: true, 
        message: 'Precio actualizado exitosamente', 
        data: precioActualizado 
      });
    } catch (error: any) {
      res.status(500).json({ 
        success: false, 
        message: error.message 
      });
    }
  }

  // ==========================================
  // ELIMINAR PRECIO
  // ==========================================
  static async eliminarPrecio(req: Request, res: Response): Promise<void> {
    try {
      const { idHistorial } = req.params;

      await FinanzasService.eliminarPrecio(parseInt(idHistorial));

      res.status(200).json({ 
        success: true, 
        message: 'Precio eliminado exitosamente' 
      });
    } catch (error: any) {
      res.status(500).json({ 
        success: false, 
        message: error.message 
      });
    }
  }

  // ==========================================
  // OBTENER ESTADÍSTICAS FINANCIERAS DEL INVENTARIO
  // ==========================================
  static async obtenerEstadisticasFinancieras(req: Request, res: Response): Promise<void> {
    try {
      const estadisticas = await FinanzasService.obtenerEstadisticasFinancieras();

      res.status(200).json({ 
        success: true,
        message: 'Estadísticas financieras obtenidas exitosamente',
        data: estadisticas
      });
    } catch (error: any) {
      res.status(500).json({ 
        success: false, 
        message: error.message 
      });
    }
  }
}