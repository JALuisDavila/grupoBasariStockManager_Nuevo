// ==========================================
// TIPOS DE PRODUCTOS PARA EL FRONTEND
// ==========================================

// Estados de productos
export type ProductStatus = 'activo' | 'inactivo' | 'descontinuado';

// Tipos de canales
export type ChannelType = 'marketplace' | 'tienda_propia' | 'distribuidor';

// Tipos de imágenes
export type ImageType = 'principal' | 'secundaria' | 'detalle';

// Tipos de atributos
export type AttributeType = 'texto' | 'numero' | 'booleano' | 'fecha';

// Estructura de dimensiones
export interface ProductDimensions {
  largo: number;
  ancho: number;
  alto: number;
}

// Marca
export interface Marca {
  id_marca: number;
  nombre: string;
  descripcion?: string;
  logo_url?: string;
  activa: boolean;
  created_at: string;
  updated_at: string;
}

// Categoría
export interface Categoria {
  id_categoria: number;
  nombre: string;
  descripcion?: string;
  categoria_padre_id?: number;
  nivel: number;
  activa: boolean;
  created_at: string;
  updated_at: string;
}

// Proveedor
export interface Proveedor {
  id_proveedor: number;
  nombre: string;
  email?: string;
  telefono?: string;
  direccion?: string;
  rfc?: string;
  activo: boolean;
  created_at: string;
  updated_at: string;
}

// Canal
export interface Canal {
  id_canal: number;
  nombre: string;
  tipo: ChannelType;
  activo: boolean;
  configuracion?: any; // JSONB
  created_at: string;
}

// Producto principal
export interface Producto {
  id_producto: number;
  sku: string;
  ean?: string;
  upc?: string;
  descripcion: string;
  descripcion_corta?: string;
  marca?: string; // Mantener por compatibilidad
  id_marca?: number; // Nueva relación con tabla marcas
  modelo?: string;
  peso?: number;
  dimensiones?: ProductDimensions;
  color?: string;
  material?: string;
  estatus: ProductStatus;
  id_categoria?: number;
  id_proveedor?: number;
  created_at: string;
  updated_at: string;
}

// Producto con relaciones
export interface ProductoCompleto extends Producto {
  categoria?: Categoria;
  proveedor?: Proveedor;
  marca_info?: Marca; // Información completa de la marca
  imagenes?: ImagenProducto[];
  canales?: ProductoCanal[];
}

// Producto por canal
export interface ProductoCanal {
  id_producto_canal: number;
  id_producto: number;
  id_canal: number;
  activo: boolean;
  precio?: number;
  stock_disponible: number;
  stock_reservado: number;
  id_externo?: string;
  configuracion?: any; // JSONB
  sincronizado_at?: string;
  created_at: string;
  updated_at: string;
  canal?: Canal;
}

// Imagen de producto
export interface ImagenProducto {
  id_imagen: number;
  id_producto: number;
  url: string;
  tipo: ImageType;
  orden: number;
  activa: boolean;
  created_at: string;
}

// Atributo de producto
export interface AtributoProducto {
  id_atributo: number;
  id_producto: number;
  id_canal: number;
  nombre_atributo: string;
  valor_atributo: string;
  tipo_atributo: AttributeType;
  created_at: string;
}

// ==========================================
// REQUEST/RESPONSE TYPES PARA PRODUCTOS
// ==========================================

// Crear producto
export interface CreateProductoData {
  sku: string;
  ean?: string;
  upc?: string;
  descripcion: string;
  descripcion_corta?: string;
  marca?: string; // Mantener por compatibilidad
  id_marca?: number; // Nueva relación
  modelo?: string;
  peso?: number;
  dimensiones?: ProductDimensions;
  color?: string;
  material?: string;
  id_categoria?: number;
  id_proveedor?: number;
  canales?: number[]; // Array de IDs de canales
  imagenes?: string[]; // Array de URLs de imágenes
}

// Actualizar producto
export interface UpdateProductoData {
  sku?: string;
  ean?: string;
  upc?: string;
  descripcion?: string;
  descripcion_corta?: string;
  marca?: string; // Mantener por compatibilidad
  id_marca?: number; // Nueva relación
  modelo?: string;
  peso?: number;
  dimensiones?: ProductDimensions;
  color?: string;
  material?: string;
  estatus?: ProductStatus;
  id_categoria?: number;
  id_proveedor?: number;
  canales?: number[]; // Array de IDs de canales
  imagenes?: string[]; // Array de URLs de imágenes
}

// Crear categoría
export interface CreateCategoriaData {
  nombre: string;
  descripcion?: string;
  categoria_padre_id?: number;
}

// Actualizar categoría
export interface UpdateCategoriaData {
  nombre?: string;
  descripcion?: string;
  categoria_padre_id?: number;
  activa?: boolean;
}

// Crear proveedor
export interface CreateProveedorData {
  nombre: string;
  email?: string;
  telefono?: string;
  direccion?: string;
  rfc?: string;
}

// Actualizar proveedor
export interface UpdateProveedorData {
  nombre?: string;
  email?: string;
  telefono?: string;
  direccion?: string;
  rfc?: string;
  activo?: boolean;
}

// Crear marca
export interface CreateMarcaData {
  nombre: string;
  descripcion?: string;
  logo_url?: string;
}

// Actualizar marca
export interface UpdateMarcaData {
  nombre?: string;
  descripcion?: string;
  logo_url?: string;
  activa?: boolean;
}

// ==========================================
// RESPONSE TYPES
// ==========================================

// Respuesta de productos
export interface ProductsResponse {
  success: boolean;
  message: string;
  data?: ProductoCompleto[];
  error?: string;
}

// Respuesta de producto individual
export interface ProductResponse {
  success: boolean;
  message: string;
  data?: ProductoCompleto | null;
  error?: string;
}

// Respuesta de categorías
export interface CategoriesResponse {
  success: boolean;
  message: string;
  data?: Categoria[];
  error?: string;
}

// Respuesta de proveedores
export interface SuppliersResponse {
  success: boolean;
  message: string;
  data?: Proveedor[];
  error?: string;
}

// Respuesta de canales
export interface ChannelsResponse {
  success: boolean;
  message: string;
  data?: Canal[];
  error?: string;
}

// Respuesta de marcas
export interface BrandsResponse {
  success: boolean;
  message: string;
  data?: Marca[];
  error?: string;
}

// ==========================================
// FORM TYPES
// ==========================================

// Formulario de producto
export interface ProductFormData {
  sku: string;
  ean: string;
  upc: string;
  descripcion: string;
  descripcion_corta: string;
  marca: string; // Mantener por compatibilidad
  id_marca: string; // Nueva relación
  modelo: string;
  peso: string;
  largo: string;
  ancho: string;
  alto: string;
  color: string;
  material: string;
  id_categoria: string;
  id_proveedor: string;
  canales: number[]; // Array de IDs de canales seleccionados
  imagenes: File[]; // Array de archivos de imagen
}

// Formulario de categoría
export interface CategoryFormData {
  nombre: string;
  descripcion: string;
}

// Formulario de proveedor
export interface SupplierFormData {
  nombre: string;
  email: string;
  telefono: string;
  direccion: string;
  rfc: string;
}
