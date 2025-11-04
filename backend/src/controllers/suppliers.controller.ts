import { Request, Response } from 'express';
import { getAllSuppliers, getSupplierById, createSupplier, updateSupplier, deleteSupplier } from '../services/suppliers.service.js';

export async function getAllSuppliersController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const suppliers = await getAllSuppliers(userPais);
    res.status(200).json({
      success: true,
      data: suppliers
    });
  } catch (error) {
    console.error('Error al obtener proveedores:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

export async function getSupplierByIdController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({
        success: false,
        message: 'ID de proveedor inválido'
      });
      return;
    }

    const supplier = await getSupplierById(userPais, id);
    if (!supplier) {
      res.status(404).json({
        success: false,
        message: 'Proveedor no encontrado'
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: supplier
    });
  } catch (error) {
    console.error('Error al obtener proveedor:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

export async function createSupplierController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const { nombre, email, telefono, direccion, rfc, activo } = req.body;

    if (!nombre || nombre.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'El nombre del proveedor es requerido'
      });
      return;
    }

    const supplierData = {
      nombre: nombre.trim(),
      email: email?.trim() || null,
      telefono: telefono?.trim() || null,
      direccion: direccion?.trim() || null,
      rfc: rfc?.trim() || null,
      activo: activo !== undefined ? activo : true
    };

    const newSupplier = await createSupplier(userPais, supplierData);
    res.status(201).json({
      success: true,
      data: newSupplier,
      message: 'Proveedor creado exitosamente'
    });
  } catch (error) {
    console.error('Error al crear proveedor:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

export async function updateSupplierController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({
        success: false,
        message: 'ID de proveedor inválido'
      });
      return;
    }

    const { nombre, email, telefono, direccion, rfc, activo } = req.body;

    if (!nombre || nombre.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'El nombre del proveedor es requerido'
      });
      return;
    }

    const updateData = {
      nombre: nombre.trim(),
      email: email?.trim() || null,
      telefono: telefono?.trim() || null,
      direccion: direccion?.trim() || null,
      rfc: rfc?.trim() || null,
      activo: activo !== undefined ? activo : true
    };

    const updatedSupplier = await updateSupplier(userPais, id, updateData);
    if (!updatedSupplier) {
      res.status(404).json({
        success: false,
        message: 'Proveedor no encontrado'
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: updatedSupplier,
      message: 'Proveedor actualizado exitosamente'
    });
  } catch (error) {
    console.error('Error al actualizar proveedor:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

export async function deleteSupplierController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({
        success: false,
        message: 'ID de proveedor inválido'
      });
      return;
    }

    const deleted = await deleteSupplier(userPais, id);
    if (!deleted) {
      res.status(404).json({
        success: false,
        message: 'Proveedor no encontrado'
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Proveedor eliminado exitosamente'
    });
  } catch (error) {
    console.error('Error al eliminar proveedor:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}