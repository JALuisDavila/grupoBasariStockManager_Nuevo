import { supabase } from '../config/supabase.js';
import { getSupabaseClient, normalizarPais } from '../utils/db-selector.js';
import type {
  Producto,
  ProductoCompleto,
  CreateProductoData,
  UpdateProductoData,
  Categoria,
  CreateCategoriaData,
  UpdateCategoriaData,
  Proveedor,
  CreateProveedorData,
  UpdateProveedorData,
  Canal,
  Marca,
  CreateMarcaData,
  ApiResponse
} from '../types/index.js';

// ==========================================
// SERVICIO DE PRODUCTOS
// Lógica de negocio para gestión de productos
// ==========================================

/**
 * Obtener todos los productos con relaciones (sin paginación)
 */
export async function getAllProducts(pais: string): Promise<ApiResponse<ProductoCompleto[]>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('productos')
      .select(`
        *,
        categoria:categorias(*),
        proveedor_principal:proveedores!id_proveedor_principal(*),
        marca_info:marcas(id_marca, nombre, descripcion, logo_url),
        proveedores_adicionales:productos_proveedores(*, proveedor:proveedores(*)),
        canales:productos_canales(id_canal, canales(id_canal, nombre, tipo, activo)),
        imagenes:imagenes_productos(*),
        stock_real:stock(*)
      `)
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    return {
      success: true,
      message: 'Productos obtenidos exitosamente',
      data: data as ProductoCompleto[]
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al obtener productos',
      error: errorMessage
    };
  }
}

/**
 * Interfaz para filtros de productos
 */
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

/**
 * Respuesta paginada de productos
 */
export interface ProductosPaginados {
  productos: ProductoCompleto[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

/**
 * Obtener productos con paginación y filtros
 */
export async function getProductsPaginated(pais: string, filtros: ProductosFiltros = {}): Promise<ApiResponse<ProductosPaginados>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const {
      page = 1,
      limit = 50, // Reducido de 200 a 50 para mejor rendimiento con miles de productos
      search = '',
      marca_id,
      categoria_id,
      proveedor_id,
      canal_id,
      estado,
      order_by = 'sku', // Cambiado a 'sku' por defecto para mostrar productos en orden
      order_direction = 'asc' // Cambiado a 'asc' para ordenar de menor a mayor
    } = filtros;

    // Calcular offset para paginación
    const offset = (page - 1) * limit;

    // Construir query base
    let query = db
      .from('productos')
      .select(`
        *,
        categoria:categorias(*),
        proveedor_principal:proveedores!id_proveedor_principal(*),
        marca_info:marcas(id_marca, nombre, descripcion, logo_url),
        proveedores_adicionales:productos_proveedores(*, proveedor:proveedores(*)),
        canales:productos_canales(id_canal, canales(id_canal, nombre, tipo, activo)),
        imagenes:imagenes_productos(*),
        stock_real:stock(*)
      `, { count: 'exact' });

    // Aplicar filtros
    if (search) {
      query = query.or(`sku.ilike.%${search}%,ean.ilike.%${search}%,descripcion.ilike.%${search}%`);
    }

    if (marca_id) {
      query = query.eq('marca_id', marca_id);
    }

    if (categoria_id) {
      query = query.eq('categoria_id', categoria_id);
    }

    if (proveedor_id) {
      query = query.eq('id_proveedor_principal', proveedor_id);
    }

    if (canal_id) {
      // Filtrar por canal en la tabla intermedia productos_canales
      query = query.eq('productos_canales.id_canal', canal_id);
    }

    if (estado) {
      query = query.eq('estatus', estado);
    }

    // Ordenar y paginar
    // Para SKUs alfanuméricos (S-O_00001, S-O_00002, etc.), ordenar correctamente
    if (order_by === 'sku') {
      // Supabase ordenará alfabéticamente, pero funciona bien si los números tienen padding (00001, 00002)
      query = query.order('sku', { ascending: order_direction === 'asc' });
    } else {
      query = query.order(order_by, { ascending: order_direction === 'asc' });
    }
    
    query = query.range(offset, offset + limit - 1);

    const { data, error, count } = await query;

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    const total = count || 0;
    const total_pages = Math.ceil(total / limit);

    return {
      success: true,
      message: 'Productos obtenidos exitosamente',
      data: {
        productos: data as ProductoCompleto[],
        total,
        page,
        limit,
        total_pages
      }
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al obtener productos paginados',
      error: errorMessage
    };
  }
}

/**
 * Obtener un producto por ID
 */
export async function getProductById(pais: string, id: number): Promise<ApiResponse<ProductoCompleto | null>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('productos')
      .select(`
        *,
        categoria:categorias(*),
        proveedor_principal:proveedores!id_proveedor_principal(*),
        marca_info:marcas(id_marca, nombre, descripcion, logo_url),
        canales:productos_canales(id_canal, canales(id_canal, nombre, tipo, activo)),
        imagenes:imagenes_productos(*),
        stock_real:stock(*)
      `)
      .eq('id_producto', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return {
          success: true,
          message: 'Producto no encontrado',
          data: null
        };
      }
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    return {
      success: true,
      message: 'Producto obtenido exitosamente',
      data: data as ProductoCompleto
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al obtener producto',
      error: errorMessage
    };
  }
}

/**
 * Obtener producto por SKU
 */
export async function getProductBySku(pais: string, sku: string): Promise<ApiResponse<ProductoCompleto | null>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('productos')
      .select(`
        *,
        categoria:categorias(*),
        proveedor_principal:proveedores!id_proveedor_principal(*),
        marca_info:marcas(id_marca, nombre, descripcion, logo_url),
        canales:productos_canales(id_canal, canales(id_canal, nombre, tipo, activo)),
        imagenes:imagenes_productos(*),
        stock_real:stock(*)
      `)
      .eq('sku', sku)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return {
          success: true,
          message: 'Producto no encontrado',
          data: null
        };
      }
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    return {
      success: true,
      message: 'Producto obtenido exitosamente',
      data: data as ProductoCompleto
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al obtener producto',
      error: errorMessage
    };
  }
}

/**
 * Crear nuevo producto
 */
export async function createProduct(pais: string, productData: CreateProductoData): Promise<ApiResponse<Producto>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Verificar que el SKU no exista
    const existingProduct = await getProductBySku(pais, productData.sku);
    if (existingProduct.success && existingProduct.data) {
      return {
        success: false,
        message: 'Ya existe un producto con este SKU',
        error: 'SKU_DUPLICADO'
      };
    }

    // Verificar que el EAN no exista si se proporciona
    if (productData.ean) {
      const { data: existingEan } = await db
        .from('productos')
        .select('id_producto')
        .eq('ean', productData.ean)
        .single();

      if (existingEan) {
        return {
          success: false,
          message: 'Ya existe un producto con este EAN',
          error: 'EAN_DUPLICADO'
        };
      }
    }

    // Extraer canales, imagenes y proveedores adicionales antes de insertar
    const { canales, imagenes, proveedores_adicionales, ...productoBase } = productData;

    // Crear el producto
    const { data, error } = await db
      .from('productos')
      .insert(productoBase)
      .select()
      .single();

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    const productoCreado = data as Producto;

    // Guardar proveedores adicionales en la tabla intermedia si se proporcionaron
    if (proveedores_adicionales && proveedores_adicionales.length > 0) {
      const proveedoresData = proveedores_adicionales.map(p => ({
        id_producto: productoCreado.id_producto,
        id_proveedor: p.id_proveedor,
        costo_unitario: p.costo_unitario || null,
        tiempo_entrega_dias: p.tiempo_entrega_dias || null,
        codigo_proveedor: p.codigo_proveedor || null,
        activo: p.activo !== undefined ? p.activo : true
      }));

      const { error: proveedoresError } = await db
        .from('productos_proveedores')
        .insert(proveedoresData);

      if (proveedoresError) {
        console.error('⚠️ Error al guardar proveedores adicionales:', proveedoresError.message);
      }
    }

    // Guardar canales en la tabla intermedia si se proporcionaron
    if (canales && canales.length > 0) {
      const canalesData = canales.map(id_canal => ({
        id_producto: productoCreado.id_producto,
        id_canal: id_canal,
        activo: true
      }));

      const { error: canalesError } = await db
        .from('productos_canales')
        .insert(canalesData);

      if (canalesError) {
        console.error('⚠️ Error al guardar canales:', canalesError.message);
      }
    }

    // Guardar imágenes si se proporcionaron
    if (imagenes && imagenes.length > 0) {
      
      // Subir imágenes a Supabase Storage y obtener URLs
      const imagenesUrls: string[] = [];
      
      for (let i = 0; i < imagenes.length; i++) {
        const file = imagenes[i];
        const fileExtension = file.originalname.split('.').pop() || 'jpg';
        const fileName = `producto-${productoCreado.id_producto}-${i + 1}-${Date.now()}.${fileExtension}`;
        
        try {
          // Convertir el buffer de multer a un formato compatible con Supabase
          const fileBuffer = Buffer.from(file.buffer);
          const { data: uploadData, error: uploadError } = await supabase.storage
            .from('Productos_Imagenes_Basari')
            .upload(fileName, fileBuffer, {
              contentType: file.mimetype
            });
          
          if (uploadError) {
            console.error('⚠️ Error al subir imagen:', uploadError.message);
            continue;
          }
          
          // Obtener URL pública de la imagen
          const { data: { publicUrl } } = supabase.storage
            .from('Productos_Imagenes_Basari')
            .getPublicUrl(fileName);
          
          imagenesUrls.push(publicUrl);
          console.log(`✅ Imagen subida: ${fileName} -> ${publicUrl}`);
          
        } catch (error) {
          console.error('⚠️ Error al procesar imagen:', error);
        }
      }
      
      // Guardar URLs de imágenes en la base de datos
      if (imagenesUrls.length > 0) {
        const imagenesData = imagenesUrls.map((url, index) => ({
          id_producto: productoCreado.id_producto,
          url: url,
          tipo: index === 0 ? 'principal' : 'secundaria',
          orden: index,
          activa: true
        }));

        const { error: imagenesError} = await db
          .from('imagenes_productos')
          .insert(imagenesData);

        if (imagenesError) {
          console.error('⚠️ Error al guardar imágenes:', imagenesError.message);
        } else {
        }
      }
    }

    return {
      success: true,
      message: 'Producto creado exitosamente',
      data: productoCreado
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al crear producto',
      error: errorMessage
    };
  }
}

/**
 * Actualizar producto
 */
export async function updateProduct(pais: string, id: number, updateData: UpdateProductoData): Promise<ApiResponse<Producto>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Verificar que el producto existe
    const existingProduct = await getProductById(pais, id);
    if (!existingProduct.success || !existingProduct.data) {
      return {
        success: false,
        message: 'Producto no encontrado',
        error: 'PRODUCTO_NO_ENCONTRADO'
      };
    }

    // Verificar SKU duplicado si se está actualizando
    if (updateData.sku && updateData.sku !== existingProduct.data.sku) {
      const existingSku = await getProductBySku(pais, updateData.sku);
      if (existingSku.success && existingSku.data) {
        return {
          success: false,
          message: 'Ya existe un producto con este SKU',
          error: 'SKU_DUPLICADO'
        };
      }
    }

    // Extraer canales, imagenes y proveedores adicionales antes de actualizar
    const { canales, imagenes, proveedores_adicionales, ...productoBase } = updateData;

    // Actualizar el producto
    const { data, error } = await db
      .from('productos')
      .update({
        ...productoBase,
        updated_at: new Date().toISOString()
      })
      .eq('id_producto', id)
      .select()
      .single();

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    // Actualizar proveedores adicionales si se proporcionaron
    if (proveedores_adicionales !== undefined) {
      // Eliminar proveedores adicionales existentes
      await db
        .from('productos_proveedores')
        .delete()
        .eq('id_producto', id);

      // Insertar nuevos proveedores adicionales si hay alguno
      if (proveedores_adicionales.length > 0) {
        const proveedoresData = proveedores_adicionales.map(p => ({
          id_producto: id,
          id_proveedor: p.id_proveedor,
          costo_unitario: p.costo_unitario || null,
          tiempo_entrega_dias: p.tiempo_entrega_dias || null,
          codigo_proveedor: p.codigo_proveedor || null,
          activo: p.activo !== undefined ? p.activo : true
        }));

        const { error: proveedoresError } = await db
          .from('productos_proveedores')
          .insert(proveedoresData);

        if (proveedoresError) {
          console.error('⚠️ Error al actualizar proveedores adicionales:', proveedoresError.message);
        }
      }
    }

    // Actualizar canales si se proporcionaron
    if (canales !== undefined) {
      // Eliminar canales existentes
      await db
        .from('productos_canales')
        .delete()
        .eq('id_producto', id);

      // Insertar nuevos canales si hay alguno
      if (canales.length > 0) {
        const canalesData = canales.map(id_canal => ({
          id_producto: id,
          id_canal: id_canal,
          activo: true
        }));

        const { error: canalesError } = await db
          .from('productos_canales')
          .insert(canalesData);

        if (canalesError) {
          console.error('⚠️ Error al actualizar canales:', canalesError.message);
        }
      }
    }

    // Actualizar imágenes si se proporcionaron
    if (imagenes !== undefined) {
      // Eliminar imágenes existentes
      await db
        .from('imagenes_productos')
        .delete()
        .eq('id_producto', id);

      // Insertar nuevas imágenes si hay alguna
      if (imagenes.length > 0) {
        
        // Subir imágenes a Supabase Storage y obtener URLs
        const imagenesUrls: string[] = [];
        
        for (let i = 0; i < imagenes.length; i++) {
          const file = imagenes[i];
          const fileExtension = file.originalname.split('.').pop() || 'jpg';
          const fileName = `producto-${id}-${i + 1}-${Date.now()}.${fileExtension}`;
          
          try {
            // Convertir el buffer de multer a un formato compatible con Supabase
            const fileBuffer = Buffer.from(file.buffer);
            
            const { data: uploadData, error: uploadError } = await supabase.storage
              .from('Productos_Imagenes_Basari')
              .upload(fileName, fileBuffer, {
                contentType: file.mimetype
              });
            
            if (uploadError) {
              console.error('⚠️ Error al subir imagen:', uploadError);
              console.error('⚠️ Detalles del error:', uploadError.message);
              continue;
            }
            
            // Obtener URL pública de la imagen
            const { data: { publicUrl } } = supabase.storage
              .from('Productos_Imagenes_Basari')
              .getPublicUrl(fileName);
            
            imagenesUrls.push(publicUrl);
            
          } catch (error) {
            console.error('⚠️ Error al procesar imagen:', error);
            if (error instanceof Error) {
              console.error('⚠️ Stack trace:', error.stack);
            }
          }
        }
        
        // Guardar URLs de imágenes en la base de datos
        if (imagenesUrls.length > 0) {
          const imagenesData = imagenesUrls.map((url, index) => ({
            id_producto: id,
            url: url,
            tipo: index === 0 ? 'principal' : 'secundaria',
            orden: index,
            activa: true
          }));

          const { error: imagenesError } = await db
            .from('imagenes_productos')
            .insert(imagenesData);

          if (imagenesError) {
            console.error('⚠️ Error al actualizar imágenes:', imagenesError.message);
          } else {
          }
        }
      }
    }

    return {
      success: true,
      message: 'Producto actualizado exitosamente',
      data: data as Producto
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al actualizar producto',
      error: errorMessage
    };
  }
}

/**
 * Eliminar producto
 */
export async function deleteProduct(pais: string, id: number): Promise<ApiResponse<void>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Verificar que el producto existe
    const existingProduct = await getProductById(pais, id);
    if (!existingProduct.success || !existingProduct.data) {
      return {
        success: false,
        message: 'Producto no encontrado',
        error: 'PRODUCTO_NO_ENCONTRADO'
      };
    }

    // Eliminar el producto (las relaciones se eliminan por CASCADE)
    const { error } = await db
      .from('productos')
      .delete()
      .eq('id_producto', id);

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    return {
      success: true,
      message: 'Producto eliminado exitosamente'
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al eliminar producto',
      error: errorMessage
    };
  }
}

// ==========================================
// SERVICIO DE CATEGORÍAS
// ==========================================

/**
 * Obtener todas las categorías
 */
export async function getAllCategories(pais: string): Promise<ApiResponse<Categoria[]>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('categorias')
      .select('*')
      .eq('activa', true)
      .order('nombre');

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    return {
      success: true,
      message: 'Categorías obtenidas exitosamente',
      data: data as Categoria[]
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al obtener categorías',
      error: errorMessage
    };
  }
}

/**
 * Crear nueva categoría
 */
export async function createCategory(pais: string, categoryData: CreateCategoriaData): Promise<ApiResponse<Categoria>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Verificar que el nombre no exista
    const { data: existingCategory } = await db
      .from('categorias')
      .select('id_categoria')
      .eq('nombre', categoryData.nombre)
      .single();

    if (existingCategory) {
      return {
        success: false,
        message: 'Ya existe una categoría con este nombre',
        error: 'NOMBRE_DUPLICADO'
      };
    }

    // Crear la categoría
    const { data, error } = await db
      .from('categorias')
      .insert(categoryData)
      .select()
      .single();

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    return {
      success: true,
      message: 'Categoría creada exitosamente',
      data: data as Categoria
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al crear categoría',
      error: errorMessage
    };
  }
}

// ==========================================
// SERVICIO DE PROVEEDORES
// ==========================================

/**
 * Obtener todos los proveedores
 */
export async function getAllSuppliers(pais: string): Promise<ApiResponse<Proveedor[]>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('proveedores')
      .select('*')
      .eq('activo', true)
      .order('nombre');

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    return {
      success: true,
      message: 'Proveedores obtenidos exitosamente',
      data: data as Proveedor[]
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al obtener proveedores',
      error: errorMessage
    };
  }
}

/**
 * Crear nuevo proveedor
 */
export async function createSupplier(pais: string, supplierData: CreateProveedorData): Promise<ApiResponse<Proveedor>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Crear el proveedor
    const { data, error } = await db
      .from('proveedores')
      .insert(supplierData)
      .select()
      .single();

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    return {
      success: true,
      message: 'Proveedor creado exitosamente',
      data: data as Proveedor
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al crear proveedor',
      error: errorMessage
    };
  }
}

// ==========================================
// SERVICIO DE CANALES
// ==========================================

/**
 * Obtener todos los canales
 */
export async function getAllChannels(pais: string): Promise<ApiResponse<Canal[]>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('canales')
      .select('*')
      .eq('activo', true)
      .order('nombre');

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    return {
      success: true,
      message: 'Canales obtenidos exitosamente',
      data: data as Canal[]
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al obtener canales',
      error: errorMessage
    };
  }
}

// ==========================================
// SERVICIO DE MARCAS
// ==========================================

/**
 * Obtener todas las marcas
 */
export async function getAllBrands(pais: string): Promise<ApiResponse<Marca[]>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    const { data, error } = await db
      .from('marcas')
      .select('*')
      .eq('activa', true)
      .order('nombre');

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    return {
      success: true,
      message: 'Marcas obtenidas exitosamente',
      data: data as Marca[]
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al obtener marcas',
      error: errorMessage
    };
  }
}

/**
 * Crear nueva marca
 */
export async function createBrand(pais: string, brandData: CreateMarcaData): Promise<ApiResponse<Marca>> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);
    
    // Verificar que el nombre no exista
    const { data: existingBrand } = await db
      .from('marcas')
      .select('id_marca')
      .eq('nombre', brandData.nombre)
      .single();

    if (existingBrand) {
      return {
        success: false,
        message: 'Ya existe una marca con este nombre',
        error: 'NOMBRE_DUPLICADO'
      };
    }

    // Crear la marca
    const { data, error } = await db
      .from('marcas')
      .insert(brandData)
      .select()
      .single();

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    return {
      success: true,
      message: 'Marca creada exitosamente',
      data: data as Marca
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return {
      success: false,
      message: 'Error al crear marca',
      error: errorMessage
    };
  }
}
