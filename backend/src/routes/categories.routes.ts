import { Router } from 'express';
import {
  getAllCategoriesController,
  getCategoryByIdController,
  createCategoryController,
  updateCategoryController,
  deleteCategoryController
} from '../controllers/categories.controller.js';

const router = Router();

// Obtener todas las categorías
router.get('/all', getAllCategoriesController);

// Obtener categoría por ID
router.get('/:id', getCategoryByIdController);

// Crear nueva categoría
router.post('/', createCategoryController);

// Actualizar categoría
router.put('/:id', updateCategoryController);

// Eliminar categoría
router.delete('/:id', deleteCategoryController);

export default router;