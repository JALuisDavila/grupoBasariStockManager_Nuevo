import { apiClient } from './client';

export interface Category {
  id_categoria: number;
  nombre: string;
  descripcion: string | null;
  categoria_padre_id: number | null;
  nivel: number;
  activa: boolean;
  created_at: string;
  updated_at: string;
  productos_count?: number;
}

export interface CreateCategoryData {
  nombre: string;
  descripcion?: string | null;
  categoria_padre_id?: number | null;
  activa?: boolean;
}

export interface UpdateCategoryData {
  nombre?: string;
  descripcion?: string | null;
  categoria_padre_id?: number | null;
  activa?: boolean;
}

export interface CategoriesResponse {
  success: boolean;
  data: Category[];
  message?: string;
}

export interface CategoryResponse {
  success: boolean;
  data: Category;
  message?: string;
}

// Obtener todas las categorías
export async function getAllCategories(): Promise<CategoriesResponse> {
  try {
    const response = await apiClient.get('/products/categories/all');
    return response as unknown as CategoriesResponse;
  } catch (error: any) {
    console.error('Error al obtener categorías:', error);
    throw error;
  }
}

// Obtener categoría por ID
export async function getCategoryById(id: number): Promise<CategoryResponse> {
  try {
    const response = await apiClient.get(`/products/categories/${id}`);
    return response as unknown as CategoryResponse;
  } catch (error: any) {
    console.error('Error al obtener categoría:', error);
    throw error;
  }
}

// Crear nueva categoría
export async function createCategory(categoryData: CreateCategoryData): Promise<CategoryResponse> {
  try {
    const response = await apiClient.post('/products/categories/', categoryData);
    return response as unknown as CategoryResponse;
  } catch (error: any) {
    console.error('Error al crear categoría:', error);
    throw error;
  }
}

// Actualizar categoría
export async function updateCategory(id: number, updateData: UpdateCategoryData): Promise<CategoryResponse> {
  try {
    const response = await apiClient.put(`/products/categories/${id}`, updateData);
    return response as unknown as CategoryResponse;
  } catch (error: any) {
    console.error('Error al actualizar categoría:', error);
    throw error;
  }
}

// Eliminar categoría
export async function deleteCategory(id: number): Promise<{ success: boolean; message: string }> {
  try {
    const response = await apiClient.delete(`/products/categories/${id}`);
    return response as unknown as { success: boolean; message: string };
  } catch (error: any) {
    console.error('Error al eliminar categoría:', error);
    throw error;
  }
}
