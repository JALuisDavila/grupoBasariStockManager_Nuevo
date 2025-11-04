import { Router } from 'express';
import {
  getAllSuppliersController,
  getSupplierByIdController,
  createSupplierController,
  updateSupplierController,
  deleteSupplierController
} from '../controllers/suppliers.controller.js';
import { validateWritePermission } from '../middlewares/permissions.middleware.js';
import { verifyAuth } from '../middlewares/auth.middleware.js';

const router = Router();

// Obtener todos los proveedores
router.get('/all', getAllSuppliersController);

// Obtener proveedor por ID
router.get('/:id', getSupplierByIdController);

// Crear nuevo proveedor
router.post('/', verifyAuth, validateWritePermission, createSupplierController);

// Actualizar proveedor
router.put('/:id', verifyAuth, validateWritePermission, updateSupplierController);

// Eliminar proveedor
router.delete('/:id', verifyAuth, validateWritePermission, deleteSupplierController);

export default router;