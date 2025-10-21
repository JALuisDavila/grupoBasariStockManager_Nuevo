// ==========================================
// TIPOS DE DATOS (TypeScript Interfaces)
// NO componentes UI - Solo definiciones de datos
// ==========================================

// Importar tipos de multer
import type { Express } from 'express-serve-static-core';

// Tipo para archivos de multer
export interface MulterFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

// ==========================================
// INVENTARIO - UBICACIONES
// ==========================================
export interface Ubicacion {
  id_ubicacion: number;
  nombre: string;
  descripcion: string | null;
  tipo: 'bodega' | 'estanteria' | 'otro';
  activa: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateUbicacionData {
  nombre: string;
  descripcion?: string | null;
  tipo?: 'bodega' | 'estanteria' | 'otro';
  activa?: boolean;
}

export interface UpdateUbicacionData {
  nombre?: string;
  descripcion?: string | null;
  tipo?: 'bodega' | 'estanteria' | 'otro';
  activa?: boolean;
}

// ==========================================
// INVENTARIO - CAJAS
// ==========================================
export interface Caja {
  id_caja: number;
  codigo_caja: string;
  id_ubicacion: number;
  estatus: 'activa' | 'cerrada' | 'inactiva';
  created_at: string;
  updated_at: string;
}

export interface CajaConUbicacion extends Caja {
  ubicacion_nombre?: string;
}

export interface CreateCajaData {
  codigo_caja: string;
  id_ubicacion: number;
  estatus?: 'activa' | 'cerrada' | 'inactiva';
}

export interface UpdateCajaData {
  codigo_caja?: string;
  id_ubicacion?: number;
  estatus?: 'activa' | 'cerrada' | 'inactiva';
}

// ==========================================
// INVENTARIO - STOCK
// ==========================================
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

// Stock con información completa (joined)
export interface StockCompleto extends Stock {
  producto_sku?: string;
  producto_descripcion?: string;
  ubicacion_nombre?: string;
  caja_codigo?: string;
}

export interface CreateStockData {
  id_producto: number;
  id_ubicacion: number;
  id_caja?: number | null;
  cantidad: number;
  tipo?: 'general' | 'reserva' | 'damaged';
}

export interface UpdateStockData {
  cantidad?: number;
  tipo?: 'general' | 'reserva' | 'damaged';
  id_ubicacion?: number;
  id_caja?: number | null;
}

// Vista de Stock General (suma total por producto)
export interface StockGeneral {
  id_producto: number;
  sku: string;
  descripcion: string;
  stock_total: number;
  ubicaciones: number;
  cajas_usadas: number;
  marca?: string;
  categoria?: string;
  ultimo_movimiento?: string;
}

// Vista de Stock por Ubicación
export interface StockPorUbicacion {
  id_ubicacion: number;
  ubicacion: string;
  id_producto: number;
  sku: string;
  descripcion: string;
  cantidad_en_ubicacion: number;
  num_cajas: number;
  tipo: 'general' | 'reserva' | 'damaged';
}

// Vista de Stock por Caja
export interface StockPorCaja {
  id_caja: number;
  codigo_caja: string;
  ubicacion: string;
  id_producto: number;
  sku: string;
  descripcion: string;
  cantidad: number;
  tipo: 'general' | 'reserva' | 'damaged';
  estatus: 'activa' | 'cerrada' | 'inactiva';
}

// Vista de Stock Suelto (sin caja)
export interface StockSuelto {
  id_ubicacion: number;
  ubicacion: string;
  id_producto: number;
  sku: string;
  descripcion: string;
  cantidad: number;
  tipo: 'general' | 'reserva' | 'damaged';
}

// Datos para ajuste de stock
export interface AjusteStockData {
  id_producto: number;
  id_ubicacion: number;
  id_caja?: number | null;
  tipo_movimiento: 'entrada' | 'salida' | 'ajuste';
  cantidad: number;
  tipo_stock?: 'general' | 'reserva' | 'damaged';
  motivo: string;
  usuario?: string;
}

// Enum para el status de la solicitud
export type RequestStatus = 'pending' | 'approved' | 'rejected';

// Proveedores OAuth2 permitidos
export type AuthProvider = 'google' | 'microsoft';

// ==========================================
// TABLA: solicitudes_acceso
// ==========================================

// Estructura completa de la tabla
export interface SolicitudAcceso {
  id: string;                          // UUID
  id_clerk_user: string;               // UUID del usuario en Clerk
  email: string;                       // Email del usuario
  provider: AuthProvider;              // 'google' o 'microsoft'
  status: RequestStatus;               // 'pending', 'approved', 'rejected'
  profile_image_url: string | null;    // URL de imagen de perfil desde Clerk o por defecto
  created_at: string;                  // Timestamp ISO
  approved_by: string | null;          // UUID del admin que aprobó (null si no hay)
  approved_at: string | null;          // Timestamp ISO (null si no aprobado)
  rejected_at: string | null;          // Timestamp ISO (null si no rechazado)
  reason: string | null;               // Razón de rechazo (null si no hay)
}

// Datos para CREAR una nueva solicitud (solo lo que enviamos al INSERT)
export interface CreateSolicitudData {
  id_clerk_user: string;
  email: string;
  provider: AuthProvider;
  profile_image_url?: string;
}

// Datos para ACTUALIZAR una solicitud
export interface UpdateSolicitudData {
  status?: RequestStatus;
  approved_by?: string;
  approved_at?: string;
  rejected_at?: string;
  reason?: string;
}

// ==========================================
// RESPUESTAS DEL API
// ==========================================

// Respuesta genérica exitosa
export interface ApiSuccessResponse<T = any> {
  success: true;
  message: string;
  data?: T;
}

// Respuesta genérica de error
export interface ApiErrorResponse {
  success: false;
  message: string;
  error?: string;
}

// Tipo combinado de respuesta
export type ApiResponse<T = any> = ApiSuccessResponse<T> | ApiErrorResponse;

// ==========================================
// REQUEST BODIES
// ==========================================

// Body del request para registrarse
export interface RegisterRequestBody {
  clerkUserId: string;      // ID del usuario de Clerk
  email: string;            // Email del usuario
  provider: AuthProvider;   // 'google' o 'microsoft'
}

// Body del request para verificar estado
export interface CheckStatusRequestBody {
  clerkUserId: string;
}

// ==========================================
// DATOS DEL USUARIO AUTENTICADO
// ==========================================

// Información del usuario que guardamos en el frontend
export interface UserAuthData {
  id: string;
  email: string;
  provider: AuthProvider;
  status: RequestStatus;
  createdAt: string;
}

// ==========================================
// TABLA: usuarios_aceptados
// ==========================================

// Roles disponibles
export type UserRole = 'admin' | 'manager' | 'empleado';

// Países disponibles
export type UserCountry = 'mexico' | 'colombia';

// Estados de sesión
export type SessionStatus = 'online' | 'offline' | 'idle';

// Estructura completa de usuario aceptado
export interface UsuarioAceptado {
  id: string;
  solicitud_id: string;
  id_clerk_user: string;
  email: string;
  provider: AuthProvider;
  nombre_completo: string;
  rol: UserRole;
  pais: UserCountry;
  password_hash: string;
  profile_image_url: string | null;
  created_at: string;
  created_by: string;
  is_active: boolean;
  estado_sesion: SessionStatus;
  ultima_conexion: string;
  tiempo_activo: string;
}

// Datos para CREAR un usuario aceptado
export interface CreateUsuarioAceptadoData {
  solicitud_id: string;
  nombre_completo: string;
  rol: UserRole;
  pais: UserCountry;
  password: string;
}

// Datos para ACTUALIZAR estado de sesión
export interface UpdateSessionData {
  estado_sesion?: SessionStatus;
  ultima_conexion?: string;
  tiempo_activo?: string;
}

// ==========================================
// LOGIN Y AUTENTICACIÓN
// ==========================================

// Body del request para login
export interface LoginRequestBody {
  email: string;
  password: string;
}

// Respuesta del login
export interface LoginResponse {
  success: boolean;
  message: string;
  data?: {
    usuario: UsuarioAceptado;
    token?: string; // Si usas JWT para sesiones
  };
}

// ==========================================
// ADMIN PANEL
// ==========================================

// Datos para aprobar solicitud
export interface ApproveRequestData {
  solicitud_id: string;
  nombre_completo: string;
  rol: UserRole;
  pais: UserCountry;
  password: string;
}

// Respuesta de solicitudes pendientes
export interface PendingRequestsResponse {
  success: boolean;
  message: string;
  data?: SolicitudAcceso[];
}

// ==========================================
// PRODUCTOS Y CATEGORÍAS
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
  imagenes?: MulterFile[]; // Array de archivos de imágenes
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
  imagenes?: MulterFile[]; // Array de archivos de imágenes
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
