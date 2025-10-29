import { supabase } from '../config/supabase.js';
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
export async function getAllProducts(): Promise<ApiResponse<ProductoCompleto[]>> {
  try {
    const { data, error } = await supabase
      .from('productos')
      .select(`
        *,
        categoria:categorias(*),
        proveedor:proveedores(*),
        marca_info:marcas(id_marca, nombre, descripcion, logo_url),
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
export async function getProductsPaginated(filtros: ProductosFiltros = {}): Promise<ApiResponse<ProductosPaginados>> {
  try {
    const {
      page = 1,
      limit = 200,
      search = '',
      marca_id,
      categoria_id,
      proveedor_id,
      canal_id,
      estado,
      order_by = 'created_at',
      order_direction = 'desc'
    } = filtros;

    // Calcular offset para paginación
    const offset = (page - 1) * limit;

    // Construir query base
    let query = supabase
      .from('productos')
      .select(`
        *,
        categoria:categorias(*),
        proveedor:proveedores(*),
        marca_info:marcas(id_marca, nombre, descripcion, logo_url),
        canales:productos_canales(id_canal, canales(id_canal, nombre, tipo, activo)),
        imagenes:imagenes_productos(*),
        stock_real:stock(*)
      `, { count: 'exact' });

    // Aplicar filtros
    if (search) {
      query = query.or(`sku.ilike.%${search}%,ean.ilike.%${search}%,upc.ilike.%${search}%,descripcion.ilike.%${search}%`);
    }

    if (marca_id) {
      query = query.eq('marca_id', marca_id);
    }

    if (categoria_id) {
      query = query.eq('categoria_id', categoria_id);
    }

    if (proveedor_id) {
      query = query.eq('proveedor_id', proveedor_id);
    }

    if (canal_id) {
      // Filtrar por canal en la tabla intermedia productos_canales
      query = query.eq('productos_canales.id_canal', canal_id);
    }

    if (estado) {
      query = query.eq('estatus', estado);
    }

    // Ordenar y paginar
    query = query
      .order(order_by, { ascending: order_direction === 'asc' })
      .range(offset, offset + limit - 1);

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
export async function getProductById(id: number): Promise<ApiResponse<ProductoCompleto | null>> {
  try {
    const { data, error } = await supabase
      .from('productos')
      .select(`
        *,
        categoria:categorias(*),
        proveedor:proveedores(*),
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
export async function getProductBySku(sku: string): Promise<ApiResponse<ProductoCompleto | null>> {
  try {
    const { data, error } = await supabase
      .from('productos')
      .select(`
        *,
        categoria:categorias(*),
        proveedor:proveedores(*),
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
 * Generar UPC desde EAN si es aplicable
 * Si el EAN-13 empieza con "0", el UPC-A es el EAN sin el primer dígito
 */
function generateUpcFromEan(ean: string): string | undefined {
  if (!ean || ean.length !== 13) {
    return undefined;
  }
  
  // Si el EAN empieza con "0", generar UPC quitando el primer dígito
  if (ean.startsWith('0')) {
    return ean.substring(1); // UPC-A de 12 dígitos
  }
  
  return undefined;
}

/**
 * Crear nuevo producto
 */
export async function createProduct(productData: CreateProductoData): Promise<ApiResponse<Producto>> {
  try {
    // Verificar que el SKU no exista
    const existingProduct = await getProductBySku(productData.sku);
    if (existingProduct.success && existingProduct.data) {
      return {
        success: false,
        message: 'Ya existe un producto con este SKU',
        error: 'SKU_DUPLICADO'
      };
    }

    // Verificar que el EAN no exista si se proporciona
    if (productData.ean) {
      const { data: existingEan } = await supabase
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

    // 🔥 GENERAR UPC AUTOMÁTICAMENTE SI EL EAN EMPIEZA CON "0"
    if (productData.ean && !productData.upc) {
      const generatedUpc = generateUpcFromEan(productData.ean);
      if (generatedUpc) {
        productData.upc = generatedUpc;
        console.log(`✅ UPC generado automáticamente: ${generatedUpc} (desde EAN: ${productData.ean})`);
      }
    }

    // Verificar que el UPC no exista si se proporciona
    if (productData.upc) {
      const { data: existingUpc } = await supabase
        .from('productos')
        .select('id_producto')
        .eq('upc', productData.upc)
        .single();

      if (existingUpc) {
        return {
          success: false,
          message: 'Ya existe un producto con este UPC',
          error: 'UPC_DUPLICADO'
        };
      }
    }

    // Extraer canales e imágenes antes de insertar
    const { canales, imagenes, ...productoBase } = productData;

    // Crear el producto
    const { data, error } = await supabase
      .from('productos')
      .insert(productoBase)
      .select()
      .single();

    if (error) {
      throw new Error(`Error en Supabase: ${error.message}`);
    }

    const productoCreado = data as Producto;

    // Guardar canales en la tabla intermedia si se proporcionaron
    if (canales && canales.length > 0) {
      const canalesData = canales.map(id_canal => ({
        id_producto: productoCreado.id_producto,
        id_canal: id_canal,
        activo: true
      }));

      const { error: canalesError } = await supabase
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

        const { error: imagenesError } = await supabase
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
export async function updateProduct(id: number, updateData: UpdateProductoData): Promise<ApiResponse<Producto>> {
  try {
    // Verificar que el producto existe
    const existingProduct = await getProductById(id);
    if (!existingProduct.success || !existingProduct.data) {
      return {
        success: false,
        message: 'Producto no encontrado',
        error: 'PRODUCTO_NO_ENCONTRADO'
      };
    }

    // Verificar SKU duplicado si se está actualizando
    if (updateData.sku && updateData.sku !== existingProduct.data.sku) {
      const existingSku = await getProductBySku(updateData.sku);
      if (existingSku.success && existingSku.data) {
        return {
          success: false,
          message: 'Ya existe un producto con este SKU',
          error: 'SKU_DUPLICADO'
        };
      }
    }

    // 🔥 GENERAR UPC AUTOMÁTICAMENTE SI SE ACTUALIZA EL EAN Y EMPIEZA CON "0"
    if (updateData.ean && !updateData.upc) {
      const generatedUpc = generateUpcFromEan(updateData.ean);
      if (generatedUpc) {
        updateData.upc = generatedUpc;
        console.log(`✅ UPC actualizado automáticamente: ${generatedUpc} (desde EAN: ${updateData.ean})`);
      }
    }

    // Extraer canales e imágenes antes de actualizar
    const { canales, imagenes, ...productoBase } = updateData;

    // Actualizar el producto
    const { data, error } = await supabase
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

    // Actualizar canales si se proporcionaron
    if (canales !== undefined) {
      // Eliminar canales existentes
      await supabase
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

        const { error: canalesError } = await supabase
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
      await supabase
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

          const { error: imagenesError } = await supabase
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
export async function deleteProduct(id: number): Promise<ApiResponse<void>> {
  try {
    // Verificar que el producto existe
    const existingProduct = await getProductById(id);
    if (!existingProduct.success || !existingProduct.data) {
      return {
        success: false,
        message: 'Producto no encontrado',
        error: 'PRODUCTO_NO_ENCONTRADO'
      };
    }

    // Eliminar el producto (las relaciones se eliminan por CASCADE)
    const { error } = await supabase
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
export async function getAllCategories(): Promise<ApiResponse<Categoria[]>> {
  try {
    const { data, error } = await supabase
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
export async function createCategory(categoryData: CreateCategoriaData): Promise<ApiResponse<Categoria>> {
  try {
    // Verificar que el nombre no exista
    const { data: existingCategory } = await supabase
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
    const { data, error } = await supabase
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
export async function getAllSuppliers(): Promise<ApiResponse<Proveedor[]>> {
  try {
    const { data, error } = await supabase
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
export async function createSupplier(supplierData: CreateProveedorData): Promise<ApiResponse<Proveedor>> {
  try {
    // Crear el proveedor
    const { data, error } = await supabase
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
export async function getAllChannels(): Promise<ApiResponse<Canal[]>> {
  try {
    const { data, error } = await supabase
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
export async function getAllBrands(): Promise<ApiResponse<Marca[]>> {
  try {
    const { data, error } = await supabase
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
export async function createBrand(brandData: CreateMarcaData): Promise<ApiResponse<Marca>> {
  try {
    // Verificar que el nombre no exista
    const { data: existingBrand } = await supabase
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
    const { data, error } = await supabase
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
