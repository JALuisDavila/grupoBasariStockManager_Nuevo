// ==========================================
// TIPOS DE DATOS (TypeScript Interfaces)
// NO componentes UI - Solo definiciones de datos
// ==========================================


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

// Producto dentro de una caja (para gestión de cajas)
export interface ProductoEnCajaDetalle {
  id_producto: number;
  sku: string;
  descripcion: string;
  cantidad: number;
}

// Caja con su contenido completo
export interface CajaConContenido {
  id_caja: number;
  codigo_caja: string;
  id_ubicacion: number;
  ubicacion_nombre: string;
  estatus: 'activa' | 'cerrada' | 'inactiva';
  productos: ProductoEnCajaDetalle[];
  es_mixta: boolean; // true si tiene 2 o más productos diferentes
  total_productos: number; // cantidad de productos diferentes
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

// Proveedores detectados automáticamente por dominio de email
// Solo se aceptan dominios: gmail.com (google), outlook.com/hotmail.com/basariworld.com (microsoft)
export type AuthProvider = 'google' | 'microsoft';

// ==========================================
// TABLA: solicitudes_acceso
// ==========================================

// Estructura completa de la tabla
export interface SolicitudAcceso {
  id: string;                          // UUID
  nombre: string;                      // Nombre del usuario
  apellido: string;                    // Apellido del usuario
  email: string;                       // Email del usuario (UNIQUE)
  mensaje: string | null;              // Mensaje opcional del usuario
  estado: 'pendiente' | 'aprobado' | 'rechazado';  // Estado de la solicitud
  auth_supabase_id: string | null;     // UUID del usuario en Supabase Auth (NULL hasta que admin apruebe)
  aprobado_por: string | null;         // UUID del admin que aprobó (referencia a perfiles.id)
  created_at: string;                  // Timestamp ISO
  updated_at: string;                  // Timestamp ISO
}

// Datos para CREAR una nueva solicitud (solo lo que enviamos al INSERT)
export interface CreateSolicitudData {
  nombre: string;
  apellido: string;
  email: string;
  mensaje?: string | null;
}

// Datos para ACTUALIZAR una solicitud
export interface UpdateSolicitudData {
  estado?: 'pendiente' | 'aprobado' | 'rechazado';
  auth_supabase_id?: string | null;
  aprobado_por?: string | null;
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
  nombre: string;          // Nombre del usuario
  apellido: string;         // Apellido del usuario
  email: string;            // Email del usuario
  mensaje?: string;         // Mensaje opcional
}

// Body del request para verificar estado
export interface CheckStatusRequestBody {
  email: string;  // Email del usuario (ya no usamos id_auth porque no se crea hasta aprobación)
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
// TABLA: perfiles (reemplaza usuarios_aceptados)
// ==========================================

// Roles disponibles
export type UserRole = 'admin_global' | 'admin_regional' | 'gestor_inventario' | 'aprobador' | 'gestor_catalogo' | 'consultor' | 'usuario_externo';

// Países disponibles
export type UserCountry = 'mexico' | 'colombia';

// Estados de sesión
// Estados de sesión
// - online: Usuario activo
// - idle: Usuario inactivo pero con sesión abierta
// - offline_inactividad: Usuario en idle por más de 2 horas (no cierra sesión, solo se oculta del navbar)
// - offline: Usuario desconectado (cerró sesión, cerró pestaña/navegador, sin internet)
export type SessionStatus = 'online' | 'offline' | 'idle' | 'offline_inactividad';

// Estructura completa de perfil (reemplaza UsuarioAceptado)
// El id es el auth_supabase_id (referencia directa a auth.users(id))
// NOTA: email y provider están en auth.users, NO en perfiles
export interface Perfil {
  id: string;                          // UUID - Referencia directa a auth.users(id)
  nombre_completo: string | null;
  rol: UserRole;
  pais: UserCountry;                   // País de origen del usuario (para restricciones de escritura)
  avatar_url: string | null;
  aprobado_por: string | null;          // UUID del admin que aprobó (referencia a perfiles.id)
  estado_sesion: SessionStatus;
  ultima_conexion: string;
  tiempo_activo: string;
  acceso_finanzas: boolean;             // Permiso independiente para acceder al módulo de Finanzas
  created_at: string;
  updated_at: string;
}

// Perfil con datos extendidos (incluye email y provider desde auth.users)
export interface PerfilCompleto extends Perfil {
  email: string;                        // Desde auth.users
  provider?: AuthProvider;              // Desde auth.users.user_metadata o solicitudes_acceso
}

// Alias para compatibilidad durante la transición
export type UsuarioAceptado = Perfil;

// Datos para CREAR un perfil (cuando admin aprueba)
export interface CreateUsuarioAceptadoData {
  solicitud_id: string;
  nombre_completo: string;
  rol: UserRole;
  pais: UserCountry;
  password: string;
  acceso_finanzas?: boolean; // Permiso para acceder al módulo de Finanzas (opcional, por defecto false)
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
    usuario: PerfilCompleto;  // Incluye email y provider desde auth.users
    token?: string;           // Si usas JWT para sesiones (opcional)
    session?: any;            // Sesión de Supabase Auth (access_token, refresh_token, etc.)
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
  id_canal?: number[]; // Array de IDs de canales
  created_at: string;
  updated_at: string;
}

// Producto con relaciones
export interface ProductoCompleto extends Producto {
  categoria?: Categoria;
  proveedor?: Proveedor;
  marca_info?: Marca; // Información completa de la marca
  canales?: Canal[]; // Array de canales (si se hace JOIN)
  imagenes?: ImagenProducto[];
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
  id_proveedor_principal?: number;
  proveedores_adicionales?: ProductoProveedorData[]; // Array de proveedores con datos completos
  canales?: number[]; // Array de IDs de canales
  imagenes?: MulterFile[]; // Array de archivos de imágenes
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
  id_proveedor_principal?: number;
  proveedores_adicionales?: ProductoProveedorData[]; // Array de proveedores con datos completos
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

// ==========================================
// MOVIMIENTOS DE INVENTARIO
// ==========================================

// Tipos de movimiento
export type TipoMovimiento = 
  | 'ingreso_mercancia'
  | 'ingreso_china'        // COLOMBIA - Alias de ingreso_mercancia
  | 'ingreso_mexico_col'   // COLOMBIA - Alias de ingreso_mercancia
  | 'compra_nacional'      // COLOMBIA - Alias de ingreso_mercancia
  | 'ventas'
  | 'devolucion'
  | 'salida_full'
  | 'salida_mexico'        // COLOMBIA - Alias de ventas (no pide número de guía)
  | 'retiro_full'
  | 'salida_consigna'
  | 'salida_consigna_bw'
  | 'traslado_bodegas'
  | 'ajuste';

// Tipos de ajuste (solo para tipo_movimiento = 'ajuste')
export type TipoAjuste =
  | 'liberar_productos'
  | 'meter_productos'
  | 'cambiar_tipo'
  | 'vaciar_caja_abastecimiento'  // Vaciar caja sin aprobación
  | 'editar_stock_directo';       // Editar cantidad directa en stock.general (solo creador)

// Estados del movimiento
export type EstadoMovimiento = 'pendiente' | 'aprobado' | 'rechazado';

// Tipos de stock
export type TipoStock = 'general' | 'reserva' | 'damaged';

// Estructura completa de un movimiento
export interface Movimiento {
  id_movimiento: number;
  id_producto: number;
  
  // Origen
  id_ubicacion_origen: number | null;
  id_caja_origen: number | null;
  tipo_stock_origen: TipoStock | null;
  
  // Destino
  id_ubicacion_destino: number | null;
  id_caja_destino: number | null;
  tipo_stock_destino: TipoStock | null;
  caja_destino_codigo: string | null; // Código de caja de destino
  
  // Tipo de movimiento
  tipo_movimiento: TipoMovimiento;
  tipo_ajuste: TipoAjuste | null;
  
  // Cantidad
  cantidad: number;
  
  // Referencias externas
  id_proveedor: number | null;
  id_canal: number | null;
  numero_envio_full: string | null; // Número de envío Full (Amazon/ML)
  
  // Estado y motivo
  estado: EstadoMovimiento;
  motivo: string | null;
  
  // Auditoría
  creado_por: string;
  aprobado_por: string | null;
  fecha_creacion: string;
  fecha_aprobacion: string | null;
  
  // Relación con otros movimientos
  movimiento_cancelado_id: number | null;
}

// Movimiento con información completa (joined con otras tablas)
export interface MovimientoCompleto extends Movimiento {
  // Producto
  producto_sku?: string;
  producto_descripcion?: string;
  
  // Origen
  ubicacion_origen_nombre?: string;
  caja_origen_codigo?: string | null; // Código de caja de origen (joined)
  
  // Destino
  ubicacion_destino_nombre?: string;
  // caja_destino_codigo ya está en Movimiento base, pero también viene del join
  // Se mantiene por compatibilidad pero se sobrescribe con el join
  
  // Referencias
  proveedor_nombre?: string;
  canal_nombre?: string;
  
  // Usuarios
  creado_por_email?: string;
  creado_por_nombre?: string;
  aprobado_por_email?: string;
  aprobado_por_nombre?: string;
}

// Datos para CREAR un nuevo movimiento
export interface CreateMovimientoData {
  id_producto: number;
  
  // Origen
  id_ubicacion_origen?: number | null;
  id_caja_origen?: number | null;
  tipo_stock_origen?: TipoStock | null;
  
  // Destino
  id_ubicacion_destino?: number | null;
  id_caja_destino?: number | null;
  tipo_stock_destino?: TipoStock | null;
  caja_destino_codigo?: string | null; // Código de caja de destino
  
  // Tipo de movimiento
  tipo_movimiento: TipoMovimiento;
  tipo_ajuste?: TipoAjuste | null;
  
  // Cantidad
  cantidad: number;
  
  // Referencias externas
  id_proveedor?: number | null;
  id_canal?: number | null;
  numero_envio_full?: string | null; // Número de envío Full (Amazon/ML)
  
  // Estado y motivo
  estado?: EstadoMovimiento; // Default: 'pendiente'
  motivo?: string | null;
  
  // Usuario que crea (se obtiene del token/sesión)
  creado_por: string;
  
  // Aprobación (obligatorio cuando estado es 'aprobado', el sistema lo asigna automáticamente)
  aprobado_por: string;
  fecha_aprobacion: string;
  
  // Relación con otros movimientos
  movimiento_cancelado_id?: number | null;
}

// Datos para ACTUALIZAR un movimiento (solo se puede actualizar el estado)
export interface UpdateMovimientoData {
  estado?: EstadoMovimiento;
  motivo?: string | null;
  aprobado_por?: string;
  fecha_aprobacion?: string;
}

// Item temporal (frontend) antes de guardar
export interface ItemMovimientoTemporal {
  id_producto: number;
  producto_sku: string;
  producto_descripcion: string;
  cantidad: number;
  
  // Origen (si aplica)
  id_ubicacion_origen?: number | null;
  ubicacion_origen_nombre?: string;
  id_caja_origen?: number | null;
  tipo_stock_origen?: TipoStock | null;
  
  // Destino (si aplica)
  id_ubicacion_destino?: number | null;
  ubicacion_destino_nombre?: string;
  id_caja_destino?: number | null;
  caja_destino_codigo?: string;
  tipo_stock_destino?: TipoStock | null;
}

// Request body para crear múltiples movimientos (desde la lista temporal)
export interface CreateMovimientosLoteData {
  tipo_movimiento: TipoMovimiento;
  tipo_ajuste?: TipoAjuste | null;
  id_proveedor?: number | null;
  id_canal?: number | null;
  numero_envio_full?: string | null; // Número de envío Full (Amazon/ML)
  // Motivo general del movimiento (ej: motivo del traslado entre bodegas)
  motivo?: string | null;
  items: ItemMovimientoTemporal[];
  creado_por: string;
}

// Respuesta al crear movimientos
export interface MovimientosCreatedResponse {
  success: boolean;
  message: string;
  data?: {
    movimientos_creados: number;
    ids: number[];
  };
}

// Filtros para buscar movimientos
export interface MovimientosFiltros {
  estado?: EstadoMovimiento;
  tipo_movimiento?: TipoMovimiento;
  id_producto?: number;
  id_ubicacion_origen?: number;
  id_ubicacion_destino?: number;
  fecha_desde?: string;
  fecha_hasta?: string;
  creado_por?: string;
  aprobado_por?: string;
  numero_envio_full?: string; // Buscar por número de envío Full
}

// ==========================================
// TIPOS PARA FINANZAS - HISTORIAL DE PRECIOS
// ==========================================

export interface HistorialPrecio {
  id: number;
  id_producto: number;
  precio: number;
  fecha_registro: string;
  observaciones?: String;
  id_usuario: string;
  nombre_usuario?: string;
  accion: 'registro' | 'actualizacion' | 'eliminacion';
  created_at: string;
  updated_at: string;
}

export interface CreatedHistorialPrecioResponse {
  id_producto: number;
  precio: number;
  observaciones?: string;
  id_usuario: string;
  nombre_usuario?: string;
  accion?:  'registro' | 'actualizacion' | 'eliminacion';
}

export interface UpdatedHistorialPrecioResponse {
  precio?: number;
  observaciones?: string;
  accion?: 'registro' | 'actualizacion' | 'eliminacion';
}

export interface EstadisticasPrecio {
  id_producto: number;
  precio_maximo: number;
  precio_minimo: number;
  precio_promedio: number;
  precio_actual: number;
  total_registros: number;
  stock_general: number;
  valor_total_stock: number;
  ultima_actualizacion: string;
}

export interface HistorialPreciosFiltros {
  fecha_desde?: string;
  fecha_hasta?: string;
  accion?: 'registro' | 'actualizacion' | 'eliminacion';
  id_usuario?: string;
}

// ==========================================
// EXPORTAR TIPOS DE CONFIGURACIÓN
// ==========================================
export * from './config.js';