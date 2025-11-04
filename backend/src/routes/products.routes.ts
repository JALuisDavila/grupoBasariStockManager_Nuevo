import { Router } from 'express';
import multer from 'multer';
import {
  getAllProductsController,
  getProductsPaginatedController,
  getProductByIdController,
  getProductBySkuController,
  createProductController,
  updateProductController,
  deleteProductController,
  getAllCategoriesController,
  createCategoryController,
  getAllSuppliersController,
  createSupplierController,
  getAllChannelsController,
  getAllBrandsController,
  createBrandController,
  downloadProductTemplateController,
  importProductsController
} from '../controllers/products.controller.js';
import { validateWritePermission } from '../middlewares/permissions.middleware.js';
import { verifyAuth } from '../middlewares/auth.middleware.js';

// Configurar multer para manejar archivos
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB por archivo
    files: 10 // Máximo 10 archivos
  },
  fileFilter: (req, file, cb) => {
    // Solo permitir imágenes
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten archivos de imagen'));
    }
  }
});

const router = Router();

// ==========================================
// RUTAS DE PRODUCTOS
// ==========================================

// Descargar plantilla de importación (debe ir antes de /:id para evitar conflictos)
router.get('/template/download', downloadProductTemplateController);

// Importar productos desde Excel
router.post('/import', verifyAuth, validateWritePermission, upload.single('file'), importProductsController);

// Obtener productos con paginación (debe ir antes de /:id)
router.get('/paginated', getProductsPaginatedController);

// Obtener todos los productos
router.get('/', getAllProductsController);

// Obtener producto por ID
router.get('/:id', getProductByIdController);

// Obtener producto por SKU
router.get('/sku/:sku', getProductBySkuController);

// Crear nuevo producto (con soporte para archivos)
router.post('/', verifyAuth, validateWritePermission, upload.array('imagenes', 10), createProductController);

// Actualizar producto (con soporte para archivos)
router.put('/:id', verifyAuth, validateWritePermission, upload.array('imagenes', 10), updateProductController);

// Eliminar producto
router.delete('/:id', verifyAuth, validateWritePermission, deleteProductController);

// ==========================================
// RUTAS DE CATEGORÍAS
// ==========================================

// Obtener todas las categorías
router.get('/categories/all', getAllCategoriesController);

// Crear nueva categoría
router.post('/categories', verifyAuth, validateWritePermission, createCategoryController);

// ==========================================
// RUTAS DE PROVEEDORES
// ==========================================

// Obtener todos los proveedores
router.get('/suppliers/all', getAllSuppliersController);

// Crear nuevo proveedor
router.post('/suppliers', verifyAuth, validateWritePermission, createSupplierController);

// ==========================================
// RUTAS DE CANALES
// ==========================================

// Obtener todos los canales
router.get('/channels/all', getAllChannelsController);

// ==========================================
// RUTAS DE MARCAS
// ==========================================

// Obtener todas las marcas
router.get('/brands/all', getAllBrandsController);

// Crear nueva marca
router.post('/brands', verifyAuth, validateWritePermission, createBrandController);

export default router;
