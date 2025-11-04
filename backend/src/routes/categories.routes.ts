import { Router } from 'express';
import { 
  getAllCategoriesController, 
  getCategoryByIdController,
  createCategoryController,
  updateCategoryController,
  deleteCategoryController
} from '../controllers/categories.controller.js';
import { validateWritePermission } from '../middlewares/permissions.middleware.js';
import { verifyAuth } from '../middlewares/auth.middleware.js';

const router = Router();

// Obtener todas las categorías
router.get('/all', getAllCategoriesController);

// Obtener categoría por ID
router.get('/:id', getCategoryByIdController);

// Crear nueva categoría
router.post('/', verifyAuth, validateWritePermission, createCategoryController);

// Actualizar categoría
router.put('/:id', verifyAuth, validateWritePermission, updateCategoryController);

// Eliminar categoría
router.delete('/:id', verifyAuth, validateWritePermission, deleteCategoryController);

export default router;