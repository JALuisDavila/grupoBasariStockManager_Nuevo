import { supabase } from '../config/supabase.js';
import { getSupabaseClient, normalizarPais } from '../utils/db-selector.js';

export interface Supplier {
  id_proveedor: number;
  nombre: string;
  email: string | null;
  telefono: string | null;
  direccion: string | null;
  rfc: string | null;
  activo: boolean;
  created_at: string;
  updated_at: string;
  productos_count?: number;
}

export interface CreateSupplierData {
  nombre: string;
  email?: string | null;
  telefono?: string | null;
  direccion?: string | null;
  rfc?: string | null;
  activo?: boolean;
}

export interface UpdateSupplierData {
  nombre?: string;
  email?: string | null;
  telefono?: string | null;
  direccion?: string | null;
  rfc?: string | null;
  activo?: boolean;
}

export async function getAllSuppliers(pais: string): Promise<Supplier[]> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('proveedores')
      .select(`
        *,
        productos_count:productos(count)
      `)
      .order('nombre');

    if (error) {
      console.error('Error al obtener proveedores:', error);
      throw error;
    }

    return data?.map(supplier => ({
      ...supplier,
      productos_count: supplier.productos_count?.[0]?.count || 0
    })) || [];
  } catch (error) {
    console.error('Error en getAllSuppliers:', error);
    throw error;
  }
}

export async function getSupplierById(pais: string, id: number): Promise<Supplier | null> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('proveedores')
      .select(`
        *,
        productos_count:productos(count)
      `)
      .eq('id_proveedor', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // No encontrado
      }
      console.error('Error al obtener proveedor:', error);
      throw error;
    }

    return {
      ...data,
      productos_count: data.productos_count?.[0]?.count || 0
    };
  } catch (error) {
    console.error('Error en getSupplierById:', error);
    throw error;
  }
}

export async function createSupplier(pais: string, supplierData: CreateSupplierData): Promise<Supplier> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('proveedores')
      .insert([supplierData])
      .select()
      .single();

    if (error) {
      console.error('Error al crear proveedor:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error en createSupplier:', error);
    throw error;
  }
}

export async function updateSupplier(pais: string, id: number, updateData: UpdateSupplierData): Promise<Supplier | null> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('proveedores')
      .update(updateData)
      .eq('id_proveedor', id)
      .select()
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // No encontrado
      }
      console.error('Error al actualizar proveedor:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error en updateSupplier:', error);
    throw error;
  }
}

export async function deleteSupplier(pais: string, id: number): Promise<boolean> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Verificar si hay productos asociados
    const { data: products, error: productsError } = await db
      .from('productos')
      .select('id_producto')
      .eq('id_proveedor', id)
      .limit(1);

    if (productsError) {
      console.error('Error al verificar productos asociados:', productsError);
      throw productsError;
    }

    if (products && products.length > 0) {
      throw new Error('No se puede eliminar el proveedor porque tiene productos asociados');
    }

    const { error } = await db
      .from('proveedores')
      .delete()
      .eq('id_proveedor', id);

    if (error) {
      console.error('Error al eliminar proveedor:', error);
      throw error;
    }

    return true;
  } catch (error) {
    console.error('Error en deleteSupplier:', error);
    throw error;
  }
}