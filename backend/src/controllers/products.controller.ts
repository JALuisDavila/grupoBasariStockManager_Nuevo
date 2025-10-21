import { Request, Response } from 'express';
import {
  getAllProducts,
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
} from '../services/products.service.js';
import type {
  CreateProductoData,
  UpdateProductoData,
  CreateCategoriaData,
  CreateProveedorData,
  CreateMarcaData
} from '../types/index.js';

// ==========================================
// CONTROLADOR DE PRODUCTOS
// Maneja las peticiones HTTP para productos
// ==========================================

/**
 * GET /api/products - Obtener todos los productos
 */
export async function getAllProductsController(req: Request, res: Response): Promise<void> {
  try {
    const result = await getAllProducts();

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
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
        message: 'ID de producto inválido',
        error: 'ID_INVALIDO'
      });
      return;
    }

    const result = await getProductById(id);

    if (result.success) {
      if (result.data) {
        res.status(200).json(result);
      } else {
        res.status(404).json({
          success: false,
          message: 'Producto no encontrado',
          error: 'PRODUCTO_NO_ENCONTRADO'
        });
      }
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * GET /api/products/sku/:sku - Obtener producto por SKU
 */
export async function getProductBySkuController(req: Request, res: Response): Promise<void> {
  try {
    const { sku } = req.params;

    if (!sku || sku.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'SKU es requerido',
        error: 'SKU_REQUERIDO'
      });
      return;
    }

    const result = await getProductBySku(sku);

    if (result.success) {
      if (result.data) {
        res.status(200).json(result);
      } else {
        res.status(404).json({
          success: false,
          message: 'Producto no encontrado',
          error: 'PRODUCTO_NO_ENCONTRADO'
        });
      }
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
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
        canales: req.body.canales ? JSON.parse(req.body.canales) : undefined,
        dimensiones: req.body.dimensiones ? JSON.parse(req.body.dimensiones) : undefined,
        peso: req.body.peso ? Number(req.body.peso) : undefined,
        id_categoria: req.body.id_categoria ? Number(req.body.id_categoria) : undefined,
        id_proveedor: req.body.id_proveedor ? Number(req.body.id_proveedor) : undefined,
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

    if (!productData.id_categoria) {
      res.status(400).json({
        success: false,
        message: 'Categoría es requerida',
        error: 'CATEGORIA_REQUERIDA'
      });
      return;
    }

    if (!productData.id_proveedor) {
      res.status(400).json({
        success: false,
        message: 'Proveedor es requerido',
        error: 'PROVEEDOR_REQUERIDO'
      });
      return;
    }

    if (!productData.canales || productData.canales.length === 0) {
      res.status(400).json({
        success: false,
        message: 'Debe seleccionar al menos un canal de venta',
        error: 'CANALES_REQUERIDOS'
      });
      return;
    }

    const result = await createProduct(productData);

    if (result.success) {
      res.status(201).json(result);
    } else {
      const statusCode = result.error === 'SKU_DUPLICADO' || result.error === 'EAN_DUPLICADO' || result.error === 'UPC_DUPLICADO' ? 409 : 400;
      res.status(statusCode).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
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
    
    
    // Procesar FormData si hay archivos
    let updateData: UpdateProductoData;
    
    if ((req as any).files && (req as any).files.length > 0) {
      
      updateData = {
        ...req.body,
        imagenes: (req as any).files,
        canales: req.body.canales ? JSON.parse(req.body.canales) : undefined,
        dimensiones: req.body.dimensiones ? JSON.parse(req.body.dimensiones) : undefined,
        peso: req.body.peso ? Number(req.body.peso) : undefined,
        id_categoria: req.body.id_categoria ? Number(req.body.id_categoria) : undefined,
        id_proveedor: req.body.id_proveedor ? Number(req.body.id_proveedor) : undefined,
        id_marca: req.body.id_marca ? Number(req.body.id_marca) : undefined
      };
    } else {
      updateData = req.body;
    }
    

    if (isNaN(id)) {
      res.status(400).json({
        success: false,
        message: 'ID de producto inválido',
        error: 'ID_INVALIDO'
      });
      return;
    }

    // Validaciones básicas
    if (updateData.sku && updateData.sku.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'SKU no puede estar vacío',
        error: 'SKU_VACIO'
      });
      return;
    }

    if (updateData.descripcion && updateData.descripcion.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'Descripción no puede estar vacía',
        error: 'DESCRIPCION_VACIA'
      });
      return;
    }

    const result = await updateProduct(id, updateData);

    if (result.success) {
      res.status(200).json(result);
    } else {
      const statusCode = result.error === 'PRODUCTO_NO_ENCONTRADO' ? 404 : 
                        result.error === 'SKU_DUPLICADO' ? 409 : 400;
      res.status(statusCode).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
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
        message: 'ID de producto inválido',
        error: 'ID_INVALIDO'
      });
      return;
    }

    const result = await deleteProduct(id);

    if (result.success) {
      res.status(200).json(result);
    } else {
      const statusCode = result.error === 'PRODUCTO_NO_ENCONTRADO' ? 404 : 400;
      res.status(statusCode).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// CONTROLADOR DE CATEGORÍAS
// ==========================================

/**
 * GET /api/categories - Obtener todas las categorías
 */
export async function getAllCategoriesController(req: Request, res: Response): Promise<void> {
  try {
    const result = await getAllCategories();

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * POST /api/categories - Crear nueva categoría
 */
export async function createCategoryController(req: Request, res: Response): Promise<void> {
  try {
    const categoryData: CreateCategoriaData = req.body;

    // Validaciones básicas
    if (!categoryData.nombre || categoryData.nombre.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'Nombre de categoría es requerido',
        error: 'NOMBRE_REQUERIDO'
      });
      return;
    }

    const result = await createCategory(categoryData);

    if (result.success) {
      res.status(201).json(result);
    } else {
      const statusCode = result.error === 'NOMBRE_DUPLICADO' ? 409 : 400;
      res.status(statusCode).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// CONTROLADOR DE PROVEEDORES
// ==========================================

/**
 * GET /api/suppliers - Obtener todos los proveedores
 */
export async function getAllSuppliersController(req: Request, res: Response): Promise<void> {
  try {
    const result = await getAllSuppliers();

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * POST /api/suppliers - Crear nuevo proveedor
 */
export async function createSupplierController(req: Request, res: Response): Promise<void> {
  try {
    const supplierData: CreateProveedorData = req.body;

    // Validaciones básicas
    if (!supplierData.nombre || supplierData.nombre.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'Nombre de proveedor es requerido',
        error: 'NOMBRE_REQUERIDO'
      });
      return;
    }

    const result = await createSupplier(supplierData);

    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// CONTROLADOR DE CANALES
// ==========================================

/**
 * GET /api/channels - Obtener todos los canales
 */
export async function getAllChannelsController(req: Request, res: Response): Promise<void> {
  try {
    const result = await getAllChannels();

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// CONTROLADOR DE MARCAS
// ==========================================

/**
 * GET /api/brands - Obtener todas las marcas
 */
export async function getAllBrandsController(req: Request, res: Response): Promise<void> {
  try {
    const result = await getAllBrands();

    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

/**
 * POST /api/brands - Crear nueva marca
 */
export async function createBrandController(req: Request, res: Response): Promise<void> {
  try {
    const brandData: CreateMarcaData = req.body;

    // Validaciones básicas
    if (!brandData.nombre || brandData.nombre.trim() === '') {
      res.status(400).json({
        success: false,
        message: 'Nombre de marca es requerido',
        error: 'NOMBRE_REQUERIDO'
      });
      return;
    }

    const result = await createBrand(brandData);

    if (result.success) {
      res.status(201).json(result);
    } else {
      const statusCode = result.error === 'NOMBRE_DUPLICADO' ? 409 : 400;
      res.status(statusCode).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}

// ==========================================
// CONTROLADOR DE PLANTILLA DE IMPORTACIÓN
// ==========================================

/**
 * GET /api/products/template - Descargar plantilla CSV para importación
 */
export async function downloadTemplateController(req: Request, res: Response): Promise<void> {
  try {
    // Encabezados CSV
    const headers = [
      'sku',
      'ean',
      'upc',
      'descripcion',
      'descripcion_corta',
      'id_marca',
      'modelo',
      'peso',
      'largo',
      'ancho',
      'alto',
      'color',
      'material',
      'garantia_meses',
      'id_categoria',
      'id_proveedor'
    ];

    // Ejemplos de datos
    const examples = [
      [
        'IPH15-FUNDA-001',
        '1234567890123',
        '9876543210987',
        'Funda protectora para iPhone 15 Pro Max',
        'Funda iPhone 15 Pro Max',
        '1',
        'iPhone 15 Pro Max',
        '0.15',
        '16.8',
        '8.5',
        '1.2',
        'Negro',
        'Silicona',
        '12',
        '1',
        '1'
      ],
      [
        'IPH15-CARG-001',
        '1234567890124',
        '9876543210988',
        'Cargador rápido USB-C 20W',
        'Cargador USB-C 20W',
        '2',
        'USB-C 20W',
        '0.08',
        '5.5',
        '5.5',
        '2.5',
        'Blanco',
        'Plástico',
        '24',
        '2',
        '1'
      ],
      [
        'WATCH-BAND-001',
        '1234567890126',
        '9876543210990',
        'Correa deportiva Apple Watch 45mm',
        'Correa Apple Watch 45mm',
        '1',
        'Apple Watch 45mm',
        '0.03',
        '45',
        '2.5',
        '0.8',
        'Negro',
        'Caucho',
        '6',
        '3',
        '1'
      ]
    ];

    // Crear CSV
    const csvLines = [
      headers.join(','),
      ...examples.map(row => row.join(','))
    ];

    const csvContent = csvLines.join('\n');

    // Configurar headers de respuesta
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename=plantilla_productos_grupo_basari.csv');
    res.status(200).send('\ufeff' + csvContent); // BOM para UTF-8

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al generar plantilla',
      error: error instanceof Error ? error.message : 'Error desconocido'
    });
  }
}
