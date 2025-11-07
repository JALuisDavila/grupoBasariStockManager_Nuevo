import { Request, Response } from 'express';
import type { CreateProductoData, UpdateProductoData } from '../types/index.js';
import {
  getAllProducts,
  getProductsPaginated,
  getProductById,
  getProductBySku,
  createProduct,
  updateProduct,
  deleteProduct,
  getAllCategories,
  createCategory,
  getAllSuppliers,
  createSupplier,
  getAllChannels,
  getAllBrands,
  createBrand
  // TODO: Implementar estas funciones en el servicio
  // generateProductImportTemplate,
  // importProductsFromExcel
} from '../services/products.service.js';
import multer from 'multer';
import { supabase } from '../config/supabase.js';

// Configuración de multer para manejar archivos
const storage = multer.memoryStorage();
export const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Tipo de archivo no permitido. Solo se aceptan: JPEG, PNG, WEBP'));
    }
  }
});

// ==========================================
// CONTROLADORES DE PRODUCTOS
// ==========================================

/**
 * GET /api/products - Obtener todos los productos
 */
export async function getAllProductsController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const result = await getAllProducts(userPais);

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al obtener productos',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * GET /api/products/paginated - Obtener productos paginados
 */
export async function getProductsPaginatedController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const search = req.query.search as string || '';
    const marca_id = req.query.marca_id ? parseInt(req.query.marca_id as string) : undefined;
    const categoria_id = req.query.categoria_id ? parseInt(req.query.categoria_id as string) : undefined;
    const proveedor_id = req.query.proveedor_id ? parseInt(req.query.proveedor_id as string) : undefined;
    const canal_id = req.query.canal_id ? parseInt(req.query.canal_id as string) : undefined;
    const estado = req.query.estado as string || 'activo';

    const result = await getProductsPaginated(userPais, {
      page,
      limit,
      search,
      marca_id,
      categoria_id,
      proveedor_id,
      canal_id,
      estado
    });

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al obtener productos',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * GET /api/products/:id - Obtener producto por ID
 */
export async function getProductByIdController(req: Request, res: Response): Promise<void> {
  try {
    const id = parseInt(req.params.id);
    
    if (isNaN(id)) {
      res.status(400).json({
        success: false,
        message: 'ID inválido',
        error: 'INVALID_ID'
      });
      return;
    }

    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const result = await getProductById(userPais, id);

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al obtener producto',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * GET /api/products/sku/:sku - Obtener producto por SKU
 */
export async function getProductBySkuController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const sku = req.params.sku;
    const result = await getProductBySku(userPais, sku);

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al obtener producto',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * POST /api/products - Crear nuevo producto
 */
export async function createProductController(req: Request, res: Response): Promise<void> {
  try {
    
    // Procesar FormData si hay archivos
    let productData: CreateProductoData;
    
    if ((req as any).files && (req as any).files.length > 0) {
      
      productData = {
        ...req.body,
        imagenes: (req as any).files,
        canales: req.body.canales ? (typeof req.body.canales === 'string' ? JSON.parse(req.body.canales) : req.body.canales) : undefined,
        dimensiones: req.body.dimensiones ? (typeof req.body.dimensiones === 'string' ? JSON.parse(req.body.dimensiones) : req.body.dimensiones) : undefined,
        peso: req.body.peso ? Number(req.body.peso) : undefined,
        id_categoria: req.body.id_categoria ? Number(req.body.id_categoria) : undefined,
        id_proveedor_principal: req.body.id_proveedor_principal ? Number(req.body.id_proveedor_principal) : undefined,
        id_marca: req.body.id_marca ? Number(req.body.id_marca) : undefined
      };
    } else {
      productData = req.body;
    }
    

    // Validaciones básicas
    if (!productData.sku || productData.sku.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'SKU es requerido',
        error: 'SKU_REQUERIDO'
      });
      return;
    }

    if (!productData.ean || productData.ean.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'EAN es requerido',
        error: 'EAN_REQUERIDO'
      });
      return;
    }

    if (!productData.descripcion || productData.descripcion.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'Descripción es requerida',
        error: 'DESCRIPCION_REQUERIDA'
      });
      return;
    }

    if (!productData.id_marca) {
      res.status(400).json({
        success: false,
        message: 'Marca es requerida',
        error: 'MARCA_REQUERIDA'
      });
      return;
    }

    if (!productData.modelo || productData.modelo.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'Modelo es requerido',
        error: 'MODELO_REQUERIDO'
      });
      return;
    }

    // Llamar al servicio
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const result = await createProduct(userPais, productData);

    if (result.success) {
      res.status(201).json(result);
    } else {
      const statusCode = result.error === 'SKU_DUPLICADO' || result.error === 'EAN_DUPLICADO' ? 409 : 400;
      res.status(statusCode).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al crear producto',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * PUT /api/products/:id - Actualizar producto
 */
export async function updateProductController(req: Request, res: Response): Promise<void> {
  try {
    const id = parseInt(req.params.id);

    if (isNaN(id)) {
      res.status(400).json({
        success: false,
        message: 'ID inválido'
      });
      return;
    }

    let updateData: UpdateProductoData;

    // Procesar FormData si hay archivos
    if ((req as any).files && (req as any).files.length > 0) {
      updateData = {
        ...req.body,
        imagenes: (req as any).files,
        canales: req.body.canales ? (typeof req.body.canales === 'string' ? JSON.parse(req.body.canales) : req.body.canales) : undefined,
        dimensiones: req.body.dimensiones ? (typeof req.body.dimensiones === 'string' ? JSON.parse(req.body.dimensiones) : req.body.dimensiones) : undefined,
        peso: req.body.peso ? Number(req.body.peso) : undefined,
        id_categoria: req.body.id_categoria ? Number(req.body.id_categoria) : undefined,
        id_proveedor_principal: req.body.id_proveedor_principal ? Number(req.body.id_proveedor_principal) : undefined,
        id_marca: req.body.id_marca ? Number(req.body.id_marca) : undefined
      };
    } else {
      updateData = {
        ...req.body,
        canales: req.body.canales ? (Array.isArray(req.body.canales) ? req.body.canales.map((c: any) => typeof c === 'string' ? parseInt(c) : c) : req.body.canales) : undefined
      };
    }

    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const result = await updateProduct(userPais, id, updateData);

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al actualizar producto',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * DELETE /api/products/:id - Eliminar producto
 */
export async function deleteProductController(req: Request, res: Response): Promise<void> {
  try {
    const id = parseInt(req.params.id);

    if (isNaN(id)) {
      res.status(400).json({
        success: false,
        message: 'ID inválido'
      });
      return;
    }

    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const result = await deleteProduct(userPais, id);

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al eliminar producto',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * GET /api/products/template/download - Descargar plantilla Excel para importación
 * TODO: Implementar cuando se agreguen las funciones al servicio
 */
export async function downloadProductTemplateController(req: Request, res: Response): Promise<void> {
  res.status(501).json({
    success: false,
    message: 'Funcionalidad no implementada aún',
    error: 'NOT_IMPLEMENTED'
  });
}

/**
 * POST /api/products/import - Importar productos desde Excel
 * TODO: Implementar cuando se agreguen las funciones al servicio
 */
export async function importProductsController(req: Request, res: Response): Promise<void> {
  res.status(501).json({
    success: false,
    message: 'Funcionalidad no implementada aún',
    error: 'NOT_IMPLEMENTED'
  });
}

// ==========================================
// CONTROLADORES DE CATEGORÍAS
// ==========================================

/**
 * GET /api/products/categories/all - Obtener todas las categorías
 */
export async function getAllCategoriesController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const result = await getAllCategories(userPais);

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al obtener categorías',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * POST /api/products/categories - Crear nueva categoría
 */
export async function createCategoryController(req: Request, res: Response): Promise<void> {
  try {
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
      descripcion: descripcion?.trim(),
      categoria_padre_id: categoria_padre_id ? parseInt(categoria_padre_id) : undefined,
      activa: activa !== undefined ? activa : true
    };

    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const result = await createCategory(userPais, categoryData);

    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al crear categoría',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// CONTROLADORES DE PROVEEDORES
// ==========================================

/**
 * GET /api/products/suppliers/all - Obtener todos los proveedores
 */
export async function getAllSuppliersController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const result = await getAllSuppliers(userPais);

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al obtener proveedores',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * POST /api/products/suppliers - Crear nuevo proveedor
 */
export async function createSupplierController(req: Request, res: Response): Promise<void> {
  try {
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

    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const result = await createSupplier(userPais, supplierData);

    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al crear proveedor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// CONTROLADORES DE CANALES
// ==========================================

/**
 * GET /api/products/channels/all - Obtener todos los canales
 */
export async function getAllChannelsController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const result = await getAllChannels(userPais);

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al obtener canales',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// CONTROLADORES DE MARCAS
// ==========================================

/**
 * GET /api/products/brands/all - Obtener todas las marcas
 */
export async function getAllBrandsController(req: Request, res: Response): Promise<void> {
  try {
    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const result = await getAllBrands(userPais);

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al obtener marcas',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * POST /api/products/brands - Crear nueva marca
 */
export async function createBrandController(req: Request, res: Response): Promise<void> {
  try {
    const { nombre, descripcion } = req.body;

    if (!nombre || nombre.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'El nombre de la marca es requerido'
      });
      return;
    }

    const brandData = {
      nombre: nombre.trim(),
      descripcion: descripcion?.trim() || null
    };

    const userPais = req.headers['x-user-pais'] as string || 'mexico';
    const result = await createBrand(userPais, brandData);

    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al crear marca',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}
