import { apiClient } from './client';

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

export interface SuppliersResponse {
  success: boolean;
  data: Supplier[];
  message?: string;
}

export interface SupplierResponse {
  success: boolean;
  data: Supplier;
  message?: string;
}

// Obtener todos los proveedores
export async function getAllSuppliers(): Promise<SuppliersResponse> {
  try {
    const response = await apiClient.get('/products/suppliers/all');
    return response as unknown as SuppliersResponse;
  } catch (error: any) {
    console.error('Error al obtener proveedores:', error);
    throw error;
  }
}

// Obtener proveedor por ID
export async function getSupplierById(id: number): Promise<SupplierResponse> {
  try {
    const response = await apiClient.get(`/products/suppliers/${id}`);
    return response as unknown as SupplierResponse;
  } catch (error: any) {
    console.error('Error al obtener proveedor:', error);
    throw error;
  }
}

// Crear nuevo proveedor
export async function createSupplier(supplierData: CreateSupplierData): Promise<SupplierResponse> {
  try {
    const response = await apiClient.post('/products/suppliers/', supplierData);
    return response as unknown as SupplierResponse;
  } catch (error: any) {
    console.error('Error al crear proveedor:', error);
    throw error;
  }
}

// Actualizar proveedor
export async function updateSupplier(id: number, updateData: UpdateSupplierData): Promise<SupplierResponse> {
  try {
    const response = await apiClient.put(`/products/suppliers/${id}`, updateData);
    return response as unknown as SupplierResponse;
  } catch (error: any) {
    console.error('Error al actualizar proveedor:', error);
    throw error;
  }
}

// Eliminar proveedor
export async function deleteSupplier(id: number): Promise<{ success: boolean; message: string }> {
  try {
    const response = await apiClient.delete(`/products/suppliers/${id}`);
    return response as unknown as { success: boolean; message: string };
  } catch (error: any) {
    console.error('Error al eliminar proveedor:', error);
    throw error;
  }
}
