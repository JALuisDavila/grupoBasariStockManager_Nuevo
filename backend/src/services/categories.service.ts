import { supabase } from '../config/supabase.js';
import { getSupabaseClient, normalizarPais } from '../utils/db-selector.js';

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

export async function getAllCategories(pais: string): Promise<Category[]> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('categorias')
      .select(`
        *,
        productos_count:productos(count)
      `)
      .order('nombre');

    if (error) {
      console.error('Error al obtener categorías:', error);
      throw error;
    }

    return data?.map(category => ({
      ...category,
      productos_count: category.productos_count?.[0]?.count || 0
    })) || [];
  } catch (error) {
    console.error('Error en getAllCategories:', error);
    throw error;
  }
}

export async function getCategoryById(pais: string, id: number): Promise<Category | null> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('categorias')
      .select(`
        *,
        productos_count:productos(count)
      `)
      .eq('id_categoria', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // No encontrado
      }
      console.error('Error al obtener categoría:', error);
      throw error;
    }

    return {
      ...data,
      productos_count: data.productos_count?.[0]?.count || 0
    };
  } catch (error) {
    console.error('Error en getCategoryById:', error);
    throw error;
  }
}

export async function createCategory(pais: string, categoryData: CreateCategoryData): Promise<Category> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('categorias')
      .insert([categoryData])
      .select()
      .single();

    if (error) {
      console.error('Error al crear categoría:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error en createCategory:', error);
    throw error;
  }
}

export async function updateCategory(pais: string, id: number, updateData: UpdateCategoryData): Promise<Category | null> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('categorias')
      .update(updateData)
      .eq('id_categoria', id)
      .select()
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // No encontrado
      }
      console.error('Error al actualizar categoría:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error en updateCategory:', error);
    throw error;
  }
}

export async function deleteCategory(pais: string, id: number): Promise<boolean> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Verificar si hay productos asociados
    const { data: products, error: productsError } = await db
      .from('productos')
      .select('id_producto')
      .eq('id_categoria', id)
      .limit(1);

    if (productsError) {
      console.error('Error al verificar productos asociados:', productsError);
      throw productsError;
    }

    if (products && products.length > 0) {
      throw new Error('No se puede eliminar la categoría porque tiene productos asociados');
    }

    const { error } = await db
      .from('categorias')
      .delete()
      .eq('id_categoria', id);

    if (error) {
      console.error('Error al eliminar categoría:', error);
      throw error;
    }

    return true;
  } catch (error) {
    console.error('Error en deleteCategory:', error);
    throw error;
  }
}