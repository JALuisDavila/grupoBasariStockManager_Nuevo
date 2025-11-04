import { Request, Response } from 'express';
import { getAllCategories, getCategoryById, createCategory, updateCategory, deleteCategory } from '../services/categories.service.js';

export async function getAllCategoriesController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const categories = await getAllCategories(userPais);
    res.status(200).json({
      success: true,
      data: categories
    });
  } catch (error) {
    console.error('Error al obtener categorías:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

export async function getCategoryByIdController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({
        success: false,
        message: 'ID de categoría inválido'
      });
      return;
    }

    const category = await getCategoryById(userPais, id);
    if (!category) {
      res.status(404).json({
        success: false,
        message: 'Categoría no encontrada'
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: category
    });
  } catch (error) {
    console.error('Error al obtener categoría:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

export async function createCategoryController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const { nombre, descripcion, categoria_padre_id, activa } = req.body;

    if (!nombre || nombre.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'El nombre de la categoría es requerido'
      });
      return;
    }

    const categoryData = {
      nombre: nombre.trim(),
      descripcion: descripcion?.trim() || null,
      categoria_padre_id: categoria_padre_id ? parseInt(categoria_padre_id) : null,
      activa: activa !== undefined ? activa : true
    };

    const newCategory = await createCategory(userPais, categoryData);
    res.status(201).json({
      success: true,
      data: newCategory,
      message: 'Categoría creada exitosamente'
    });
  } catch (error) {
    console.error('Error al crear categoría:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

export async function updateCategoryController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({
        success: false,
        message: 'ID de categoría inválido'
      });
      return;
    }

    const { nombre, descripcion, categoria_padre_id, activa } = req.body;

    if (!nombre || nombre.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'El nombre de la categoría es requerido'
      });
      return;
    }

    const updateData = {
      nombre: nombre.trim(),
      descripcion: descripcion?.trim() || null,
      categoria_padre_id: categoria_padre_id ? parseInt(categoria_padre_id) : null,
      activa: activa !== undefined ? activa : true
    };

    const updatedCategory = await updateCategory(userPais, id, updateData);
    if (!updatedCategory) {
      res.status(404).json({
        success: false,
        message: 'Categoría no encontrada'
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: updatedCategory,
      message: 'Categoría actualizada exitosamente'
    });
  } catch (error) {
    console.error('Error al actualizar categoría:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

export async function deleteCategoryController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({
        success: false,
        message: 'ID de categoría inválido'
      });
      return;
    }

    const deleted = await deleteCategory(userPais, id);
    if (!deleted) {
      res.status(404).json({
        success: false,
        message: 'Categoría no encontrada'
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Categoría eliminada exitosamente'
    });
  } catch (error) {
    console.error('Error al eliminar categoría:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}