import { Router } from 'express';
import {
  getAllSuppliersController,
  getSupplierByIdController,
  createSupplierController,
  updateSupplierController,
  deleteSupplierController
} from '../controllers/suppliers.controller.js';

const router = Router();

// Obtener todos los proveedores
router.get('/all', getAllSuppliersController);

// Obtener proveedor por ID
router.get('/:id', getSupplierByIdController);

// Crear nuevo proveedor
router.post('/', createSupplierController);

// Actualizar proveedor
router.put('/:id', updateSupplierController);

// Eliminar proveedor
router.delete('/:id', deleteSupplierController);

export default router;