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

// Stock
export interface Stock {
  id_stock: number;
  id_producto: number;
  id_ubicacion: number;
  id_caja: number | null;
  cantidad: number;
  tipo: 'general' | 'reserva' | 'damaged';
  created_at: string;
  updated_at: string;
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

// Producto-Proveedor (tabla intermedia)
export interface ProductoProveedorIntermedia {
  id_producto_proveedor: number;
  id_producto: number;
  id_proveedor: number;
  costo_unitario?: number;
  tiempo_entrega_dias?: number;
  codigo_proveedor?: string;
  activo: boolean;
  created_at: string;
  updated_at: string;
  proveedor?: Proveedor; // Info completa del proveedor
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
  id_proveedor_principal?: number;
  created_at: string;
  updated_at: string;
}

// Estructura para la tabla intermedia productos_canales
export interface ProductoCanalIntermedia {
  id_canal: number;
  canales: Canal;
}

// Producto con relaciones
export interface ProductoCompleto extends Producto {
  categoria?: Categoria;
  proveedor_principal?: Proveedor; // Proveedor principal
  proveedores_adicionales?: ProductoProveedorIntermedia[]; // Proveedores adicionales desde tabla intermedia
  marca_info?: Marca; // Información completa de la marca
  imagenes?: ImagenProducto[];
  canales?: ProductoCanalIntermedia[]; // Array desde tabla intermedia productos_canales
  stock_real?: Stock[];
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

// Datos de proveedor adicional (con información completa)
export interface ProductoProveedorData {
  id_proveedor: number;
  costo_unitario?: number;
  tiempo_entrega_dias?: number;
  codigo_proveedor?: string;
  activo?: boolean;
}

// Crear producto
export interface CreateProductoData {
  sku: string;
  ean?: string;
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
  id_proveedor_principal?: number; // Proveedor principal
  proveedores_adicionales?: ProductoProveedorData[]; // Array de proveedores con datos completos
  canales?: number[]; // Array de IDs de canales
  imagenes?: string[]; // Array de URLs de imágenes
}

// Actualizar producto
export interface UpdateProductoData {
  sku?: string;
  ean?: string;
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
  id_proveedor_principal?: number; // Proveedor principal
  proveedores_adicionales?: ProductoProveedorData[]; // Array de proveedores con datos completos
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
  id_proveedor_principal: string; // Proveedor principal
  costo_proveedor_principal: string; // Costo del proveedor principal
  tiempo_entrega_principal: string; // Tiempo de entrega del proveedor principal
  codigo_proveedor_principal: string; // Código del proveedor principal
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

// Filtros para productos paginados
export interface ProductosFiltros {
  page?: number;
  limit?: number;
  search?: string;
  marca_id?: number;
  categoria_id?: number;
  proveedor_id?: number;
  canal_id?: number;
  estado?: string;
  order_by?: string;
  order_direction?: 'asc' | 'desc';
}
// ==========================================
// FINANZAS - HISTORIAL DE PRECIOS
// ==========================================

// Monedas soportadas
export type Moneda = 'MXN' | 'USD' | 'EUR' | 'COP' | 'ARS';

// Estructura completa de historial de precios
export interface HistorialPrecio {
  id: number;
  id_producto: number;
  precio: number;
  fecha_registro: string;
  observaciones?: string;
  id_usuario: string;
  nombre_usuario?: string;
  accion?: 'registro' | 'actualizacion' | 'eliminacion';
  created_at: string;
  updated_at: string;
  usuario?: {
    id: string;
    nombre_completo: string;
    email: string;
  };
}

// Datos para CREAR un nuevo precio
export interface CreateHistorialPrecioData {
  id_producto: number;
  fecha: string;
  precio: number;
  moneda?: Moneda; // Default: 'MXN'
  comentario?: string;
}

// Estadísticas de precios por producto
export interface EstadisticasPrecio {
  id_producto: number;
  precio_actual: number;
  precio_maximo: number;
  precio_minimo: number;
  precio_promedio: number;
  total_registros: number;
  stock_general: number;
  valor_stock: number;
  moneda: Moneda;
  ultima_actualizacion: string;
}

// Producto con estadísticas de precio
export interface ProductoConPrecio {
  id_producto: number;
  sku: string;
  descripcion: string;
  stock_total: number;
  estadisticas_precio?: EstadisticasPrecio;
}

// Valor total del stock
export interface ValorTotalStock {
  valor_total: number;
  total_productos: number;
  productos_con_precio: number;
  productos_sin_precio: number;
  moneda: Moneda;
}
