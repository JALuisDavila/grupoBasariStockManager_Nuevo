import { apiClient } from './client';
import type {
  ProductoCompleto,
  CreateProductoData,
  UpdateProductoData,
  Categoria,
  CreateCategoriaData,
  Proveedor,
  CreateProveedorData,
  Canal,
  Marca,
  CreateMarcaData,
  ProductsResponse,
  ProductResponse,
  CategoriesResponse,
  SuppliersResponse,
  ChannelsResponse,
  BrandsResponse
} from '../types/products';

// Tipo genérico de respuesta API
interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}

// ==========================================
// API DE PRODUCTOS
// ==========================================

/**
 * Obtener todos los productos
 */
export async function getAllProducts(): Promise<ProductsResponse> {
  try {
    const response = await apiClient.get('/products');
    return response as unknown as ProductsResponse;
  } catch (error) {
    console.error('Error al obtener productos:', error);
    return {
      success: false,
      message: 'Error al obtener productos',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

/**
 * Obtener producto por ID
 */
export async function getProductById(id: number): Promise<ProductResponse> {
  try {
    const response = await apiClient.get(`/products/${id}`);
    return response as unknown as ProductResponse;
  } catch (error) {
    console.error('Error al obtener producto:', error);
    return {
      success: false,
      message: 'Error al obtener producto',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

/**
 * Obtener producto por SKU
 */
export async function getProductBySku(sku: string): Promise<ProductResponse> {
  try {
    const response = await apiClient.get(`/products/sku/${sku}`);
    return response as unknown as ProductResponse;
  } catch (error) {
    console.error('Error al obtener producto por SKU:', error);
    return {
      success: false,
      message: 'Error al obtener producto por SKU',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

/**
 * Crear nuevo producto
 */
export async function createProduct(productData: CreateProductoData): Promise<ProductResponse> {
  try {
    const response = await apiClient.post('/products', productData);
    return response as unknown as ProductResponse;
  } catch (error) {
    console.error('Error al crear producto:', error);
    return {
      success: false,
      message: 'Error al crear producto',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

/**
 * Actualizar producto
 */
export async function updateProduct(id: number, updateData: UpdateProductoData): Promise<ProductResponse> {
  try {
    
    // Si hay imágenes, usar FormData
    if (updateData.imagenes && updateData.imagenes.length > 0) {
      
      const formData = new FormData();
      
      // Agregar todos los campos excepto imágenes
      Object.entries(updateData).forEach(([key, value]) => {
        if (key === 'imagenes') {
          // Agregar archivos de imágenes
          updateData.imagenes?.forEach((file, index) => {
            formData.append('imagenes', file);
          });
        } else if (key === 'canales' && Array.isArray(value)) {
          // Agregar canales como JSON string
          formData.append('canales', JSON.stringify(value));
        } else if (key === 'dimensiones' && value) {
          // Agregar dimensiones como JSON string
          formData.append('dimensiones', JSON.stringify(value));
        } else if (value !== undefined && value !== null) {
          formData.append(key, String(value));
        }
      });
      
      const response = await apiClient.put(`/products/${id}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      return response as unknown as ProductResponse;
    } else {
      const response = await apiClient.put(`/products/${id}`, updateData);
      return response as unknown as ProductResponse;
    }
  } catch (error) {
    console.error('Error al actualizar producto:', error);
    return {
      success: false,
      message: 'Error al actualizar producto',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

/**
 * Eliminar producto
 */
export async function deleteProduct(id: number): Promise<ApiResponse<void>> {
  try {
    const response = await apiClient.delete(`/products/${id}`);
    return response as unknown as ApiResponse<void>;
  } catch (error) {
    console.error('Error al eliminar producto:', error);
    return {
      success: false,
      message: 'Error al eliminar producto',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

// ==========================================
// API DE CATEGORÍAS
// ==========================================

/**
 * Obtener todas las categorías
 */
export async function getAllCategories(): Promise<CategoriesResponse> {
  try {
    const response = await apiClient.get('/products/categories/all');
    return response as unknown as CategoriesResponse;
  } catch (error) {
    console.error('Error al obtener categorías:', error);
    return {
      success: false,
      message: 'Error al obtener categorías',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

/**
 * Crear nueva categoría
 */
export async function createCategory(categoryData: CreateCategoriaData): Promise<ApiResponse<Categoria>> {
  try {
    const response = await apiClient.post('/products/categories', categoryData);
    return response as unknown as ApiResponse<Categoria>;
  } catch (error) {
    console.error('Error al crear categoría:', error);
    return {
      success: false,
      message: 'Error al crear categoría',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

// ==========================================
// API DE PROVEEDORES
// ==========================================

/**
 * Obtener todos los proveedores
 */
export async function getAllSuppliers(): Promise<SuppliersResponse> {
  try {
    const response = await apiClient.get('/products/suppliers/all');
    return response as unknown as SuppliersResponse;
  } catch (error) {
    console.error('Error al obtener proveedores:', error);
    return {
      success: false,
      message: 'Error al obtener proveedores',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

/**
 * Crear nuevo proveedor
 */
export async function createSupplier(supplierData: CreateProveedorData): Promise<ApiResponse<Proveedor>> {
  try {
    const response = await apiClient.post('/products/suppliers', supplierData);
    return response as unknown as ApiResponse<Proveedor>;
  } catch (error) {
    console.error('Error al crear proveedor:', error);
    return {
      success: false,
      message: 'Error al crear proveedor',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

// ==========================================
// API DE CANALES
// ==========================================

/**
 * Obtener todos los canales
 */
export async function getAllChannels(): Promise<ChannelsResponse> {
  try {
    const response = await apiClient.get('/products/channels/all');
    return response as unknown as ChannelsResponse;
  } catch (error) {
    console.error('Error al obtener canales:', error);
    return {
      success: false,
      message: 'Error al obtener canales',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

// ==========================================
// API DE MARCAS
// ==========================================

/**
 * Obtener todas las marcas
 */
export async function getAllBrands(): Promise<BrandsResponse> {
  try {
    const response = await apiClient.get('/products/brands/all');
    return response as unknown as BrandsResponse;
  } catch (error) {
    console.error('Error al obtener marcas:', error);
    return {
      success: false,
      message: 'Error al obtener marcas',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}

/**
 * Crear nueva marca
 */
export async function createBrand(brandData: CreateMarcaData): Promise<ApiResponse<Marca>> {
  try {
    const response = await apiClient.post('/products/brands', brandData);
    return response as unknown as ApiResponse<Marca>;
  } catch (error) {
    console.error('Error al crear marca:', error);
    return {
      success: false,
      message: 'Error al crear marca',
      error: error instanceof Error ? error.message : 'Error desconocido'
    };
  }
}
