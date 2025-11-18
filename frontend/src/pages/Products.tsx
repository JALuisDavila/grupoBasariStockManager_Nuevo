import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useCountry } from '../hooks/useCountry';
import { canCreateCatalog } from '../utils/permissions';
import { useDebounce } from '../hooks/useDebounce';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Pagination } from '../components/Pagination';
import { getBaseApiUrl } from '../utils/apiConfig';
import {
  getAllProducts,
  getProductsPaginated,
  createProduct,
  updateProduct,
  deleteProduct,
  getAllCategories,
  getAllSuppliers,
  getAllBrands,
  getAllChannels
} from '../api/products.api';
import type {
  ProductoCompleto,
  CreateProductoData,
  UpdateProductoData,
  Categoria,
  Proveedor,
  Marca,
  Canal,
  ProductFormData,
  ProductosFiltros,
  ProductoProveedorData
} from '../types/products';
import { SupplierPriceTable } from '../components/products/SupplierPriceTable';
import { SupplierManagementModal } from '../components/products/SupplierManagementModal';
import '../styles/DashboardHome.css';
import '../styles/Products.css';
import '../styles/ProductsTable.css';

type ViewMode = 'cards' | 'table';

export const Products: React.FC = () => {
  const { authenticatedUser } = useAuth();
  const { puedeEscribir, paisSeleccionado } = useCountry();
  
  // Vista activa
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  
  // Datos
  const [products, setProducts] = useState<ProductoCompleto[]>([]);
  const [categories, setCategories] = useState<Categoria[]>([]);
  const [suppliers, setSuppliers] = useState<Proveedor[]>([]);
  const [brands, setBrands] = useState<Marca[]>([]);
  const [channels, setChannels] = useState<Canal[]>([]);
  
  // Estados generales
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductoCompleto | null>(null);
  
  // Filtros para vista de cards
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  
  // Paginación para vista de tabla
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [itemsPerPage] = useState(50); // Optimizado para manejar miles de productos
  
  // Filtros para vista de tabla
  const [tableSearch, setTableSearch] = useState('');
  const [tableMarca, setTableMarca] = useState<string>('');
  const [tableCategoria, setTableCategoria] = useState<string>('');
  const [tableProveedor, setTableProveedor] = useState<string>('');
  const [tableEstado, setTableEstado] = useState<string>('');
  const [tableOrderBy, setTableOrderBy] = useState<string>('sku'); // Ordenar por SKU por defecto
  const [tableOrderDirection, setTableOrderDirection] = useState<'asc' | 'desc'>('asc'); // De menor a mayor

  // Aplicar debounce al campo de búsqueda para evitar búsquedas en cada tecla
  const debouncedTableSearch = useDebounce(tableSearch, 500);

  // Función para cambiar el ordenamiento
  const handleSort = (column: string) => {
    if (tableOrderBy === column) {
      // Si es la misma columna, cambiar dirección
      setTableOrderDirection(tableOrderDirection === 'asc' ? 'desc' : 'asc');
    } else {
      // Si es nueva columna, ordenar ascendente
      setTableOrderBy(column);
      setTableOrderDirection('asc');
    }
    setCurrentPage(1); // Reset a página 1
  };

  // Estados del formulario
  const [formData, setFormData] = useState<ProductFormData>({
    sku: '',
    ean: '',
    descripcion: '',
    descripcion_corta: '',
    marca: '',
    id_marca: '',
    modelo: '',
    peso: '',
    largo: '',
    ancho: '',
    alto: '',
    color: '',
    material: '',
    id_categoria: '',
    id_proveedor_principal: '',
    costo_proveedor_principal: '',
    tiempo_entrega_principal: '',
    codigo_proveedor_principal: '',
    canales: [],
    imagenes: []
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [selectedChannels, setSelectedChannels] = useState<number[]>([]);
  const [selectedProveedoresAdicionales, setSelectedProveedoresAdicionales] = useState<ProductoProveedorData[]>([]);
  const [imagePreview, setImagePreview] = useState<string[]>([]);
  
  // Estados para gestión de proveedores
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [showSupplierViewModal, setShowSupplierViewModal] = useState(false);
  const [viewingProduct, setViewingProduct] = useState<ProductoCompleto | null>(null);
  const [tempFormClosed, setTempFormClosed] = useState(false);

  // Cargar datos iniciales
  useEffect(() => {
    loadInitialData();
  }, []);

  // Cargar productos según vista activa
  useEffect(() => {
    if (viewMode === 'table') {
      loadProductsPaginated();
    }
  }, [viewMode, currentPage, debouncedTableSearch, tableMarca, tableCategoria, tableProveedor, tableEstado, tableOrderBy, tableOrderDirection]);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      const [productsResponse, categoriesResponse, suppliersResponse, brandsResponse, channelsResponse] = await Promise.all([
        getAllProducts(),
        getAllCategories(),
        getAllSuppliers(),
        getAllBrands(),
        getAllChannels()
      ]);

      if (productsResponse.success && productsResponse.data) {
        setProducts(productsResponse.data);
      }

      if (categoriesResponse.success && categoriesResponse.data) {
        setCategories(categoriesResponse.data);
      }

      if (suppliersResponse.success && suppliersResponse.data) {
        setSuppliers(suppliersResponse.data);
      }

      if (brandsResponse.success && brandsResponse.data) {
        setBrands(brandsResponse.data);
      }

      if (channelsResponse.success && channelsResponse.data) {
        setChannels(channelsResponse.data);
      }
    } catch (error) {
      setError('Error al cargar los datos');
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  // Cargar productos paginados para vista de tabla
  const loadProductsPaginated = async () => {
    try {
      setLoading(true);
      const filtros: ProductosFiltros = {
        page: currentPage,
        limit: itemsPerPage,
        search: debouncedTableSearch || undefined,
        marca_id: tableMarca ? parseInt(tableMarca) : undefined,
        categoria_id: tableCategoria ? parseInt(tableCategoria) : undefined,
        proveedor_id: tableProveedor ? parseInt(tableProveedor) : undefined,
        estado: tableEstado || undefined,
        order_by: tableOrderBy,
        order_direction: tableOrderDirection
      };

      const response = await getProductsPaginated(filtros);

      if (response.success && response.data) {
        setProducts(response.data.productos);
        setTotalPages(response.data.total_pages);
        setTotalItems(response.data.total);
      } else {
        setError('Error al cargar productos');
      }
    } catch (err) {
      console.error('Error al cargar productos paginados:', err);
      setError('Error al cargar productos');
    } finally {
      setLoading(false);
    }
  };

  // Filtrar productos
  const filteredProducts = products
    .filter(product => {
      const matchesSearch = product.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           product.descripcion.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           product.marca?.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesCategory = selectedCategory === '' || product.id_categoria?.toString() === selectedCategory;
      const matchesStatus = selectedStatus === '' || product.estatus === selectedStatus;

      return matchesSearch && matchesCategory && matchesStatus;
    })
    .sort((a, b) => {
      // Ordenar por SKU de menor a mayor (S-O_00001, S-O_00002, ...)
      return a.sku.localeCompare(b.sku, undefined, { numeric: true, sensitivity: 'base' });
    });

  // Manejar formulario
  const handleInputChange = (field: keyof ProductFormData, value: string) => {
    setFormData(prev => {
      const newData = {
        ...prev,
        [field]: value
      };

      return newData;
    });

    // Limpiar error del campo
    if (formErrors[field]) {
      setFormErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formData.sku.trim()) {
      errors.sku = 'SKU es requerido';
    }

    if (!formData.descripcion.trim()) {
      errors.descripcion = 'Descripción es requerida';
    }

    if (formData.peso && isNaN(Number(formData.peso))) {
      errors.peso = 'Peso debe ser un número válido';
    }

    if (formData.largo && isNaN(Number(formData.largo))) {
      errors.largo = 'Largo debe ser un número válido';
    }

    if (formData.ancho && isNaN(Number(formData.ancho))) {
      errors.ancho = 'Ancho debe ser un número válido';
    }

    if (formData.alto && isNaN(Number(formData.alto))) {
      errors.alto = 'Alto debe ser un número válido';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const resetForm = () => {
    setFormData({
      sku: '',
      ean: '',
      descripcion: '',
      descripcion_corta: '',
      marca: '',
      id_marca: '',
      modelo: '',
      peso: '',
      largo: '',
      ancho: '',
      alto: '',
      color: '',
      material: '',
      id_categoria: '',
      id_proveedor_principal: '',
      costo_proveedor_principal: '',
      tiempo_entrega_principal: '',
      codigo_proveedor_principal: '',
      canales: [],
      imagenes: []
    });
    setFormErrors({});
    setSelectedChannels([]);
    setSelectedProveedoresAdicionales([]);
    setImagePreview([]);
    setEditingProduct(null);
    setShowForm(false);
    setShowSupplierModal(false);
    setTempFormClosed(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {

      // Preparar lista de proveedores completa (principal + adicionales)
      const todosLosProveedores: ProductoProveedorData[] = [];
      
      // Agregar proveedor principal a la lista con sus datos
      if (formData.id_proveedor_principal) {
        todosLosProveedores.push({
          id_proveedor: Number(formData.id_proveedor_principal),
          costo_unitario: formData.costo_proveedor_principal ? Number(formData.costo_proveedor_principal) : undefined,
          tiempo_entrega_dias: formData.tiempo_entrega_principal ? Number(formData.tiempo_entrega_principal) : undefined,
          codigo_proveedor: formData.codigo_proveedor_principal || undefined,
          activo: true
        });
      }
      
      // Agregar proveedores adicionales (sin duplicar el principal)
      selectedProveedoresAdicionales.forEach(prov => {
        // Solo agregar si no es el proveedor principal
        if (prov.id_proveedor !== Number(formData.id_proveedor_principal)) {
          todosLosProveedores.push(prov);
        }
      });

      const productData = {
        sku: formData.sku,
        ean: formData.ean || undefined,
        descripcion: formData.descripcion,
        descripcion_corta: formData.descripcion_corta || undefined,
        id_marca: formData.id_marca ? Number(formData.id_marca) : undefined,
        modelo: formData.modelo || undefined,
        peso: formData.peso ? Number(formData.peso) : undefined,
        dimensiones: formData.largo || formData.ancho || formData.alto ? {
          largo: Number(formData.largo) || 0,
          ancho: Number(formData.ancho) || 0,
          alto: Number(formData.alto) || 0
        } : undefined,
        color: formData.color || undefined,
        material: formData.material || undefined,
        id_categoria: formData.id_categoria ? Number(formData.id_categoria) : undefined,
        id_proveedor_principal: formData.id_proveedor_principal ? Number(formData.id_proveedor_principal) : undefined,
        proveedores_adicionales: todosLosProveedores.length > 0 ? todosLosProveedores : undefined,
        canales: selectedChannels.length > 0 ? selectedChannels : undefined,
        imagenes: formData.imagenes.length > 0 ? formData.imagenes : undefined
      } as CreateProductoData | UpdateProductoData;

      let response;
      if (editingProduct) {
        response = await updateProduct(editingProduct.id_producto, productData as UpdateProductoData);
      } else {
        response = await createProduct(productData as CreateProductoData);
      }

      if (response.success) {
        await loadInitialData();
        resetForm();
        setError(null);
      } else {
        setError(response.message || 'Error al guardar producto');
      }
    } catch (error) {
      setError('Error al guardar producto');
      console.error('Error:', error);
    }
  };

  // Manejar selección de canales
  const handleChannelToggle = (channelId: number) => {
    setSelectedChannels(prev => {
      if (prev.includes(channelId)) {
        return prev.filter(id => id !== channelId);
      } else {
        return [...prev, channelId];
      }
    });
  };

  // Manejar subida de imágenes
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const newFiles = Array.from(files);
    const validFiles = newFiles.filter(file => {
      // Validar tipo de archivo
      if (!file.type.startsWith('image/')) {
        setError('Solo se permiten archivos de imagen');
        return false;
      }
      // Validar tamaño (máximo 5MB por imagen)
      if (file.size > 5 * 1024 * 1024) {
        setError('Las imágenes no pueden superar los 5MB');
        return false;
      }
      return true;
    });

    // Actualizar estado de imágenes
    setFormData(prev => ({
      ...prev,
      imagenes: [...prev.imagenes, ...validFiles]
    }));

    // Crear previews
    validFiles.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(prev => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  // Eliminar imagen
  const handleRemoveImage = (index: number) => {
    setFormData(prev => ({
      ...prev,
      imagenes: prev.imagenes.filter((_, i) => i !== index)
    }));
    setImagePreview(prev => prev.filter((_, i) => i !== index));
  };

  const handleEdit = (product: ProductoCompleto) => {
    setEditingProduct(product);
    setFormData({
      sku: product.sku,
      ean: product.ean || '',
      descripcion: product.descripcion,
      descripcion_corta: product.descripcion_corta || '',
      marca: product.marca || '',
      id_marca: product.id_marca?.toString() || '',
      modelo: product.modelo || '',
      peso: product.peso?.toString() || '',
      largo: product.dimensiones?.largo?.toString() || '',
      ancho: product.dimensiones?.ancho?.toString() || '',
      alto: product.dimensiones?.alto?.toString() || '',
      color: product.color || '',
      material: product.material || '',
      id_categoria: product.id_categoria?.toString() || '',
      id_proveedor_principal: product.id_proveedor_principal?.toString() || '',
      costo_proveedor_principal: '',
      tiempo_entrega_principal: '',
      codigo_proveedor_principal: '',
      canales: [],
      imagenes: []
    });
    
    // Cargar canales del producto si existen (desde tabla intermedia)
    if (product.canales && product.canales.length > 0) {
      setSelectedChannels(product.canales.map((c: any) => c.id_canal));
    } else {
      setSelectedChannels([]);
    }
    
    // Cargar proveedores adicionales del producto si existen (desde tabla intermedia)
    // Separar el proveedor principal de los adicionales
    if (product.proveedores_adicionales && product.proveedores_adicionales.length > 0) {
      const proveedoresData: ProductoProveedorData[] = [];
      
      product.proveedores_adicionales.forEach(pa => {
        const provData: ProductoProveedorData = {
          id_proveedor: pa.id_proveedor,
          costo_unitario: pa.costo_unitario || undefined,
          tiempo_entrega_dias: pa.tiempo_entrega_dias || undefined,
          codigo_proveedor: pa.codigo_proveedor || undefined,
          activo: pa.activo
        };
        
        // Si es el proveedor principal, cargar sus datos en los campos del formulario
        if (pa.id_proveedor === product.id_proveedor_principal) {
          setFormData(prev => ({
            ...prev,
            costo_proveedor_principal: pa.costo_unitario?.toString() || '',
            tiempo_entrega_principal: pa.tiempo_entrega_dias?.toString() || '',
            codigo_proveedor_principal: pa.codigo_proveedor || ''
          }));
        } else {
          // Solo agregar a la lista si NO es el principal (los adicionales)
          proveedoresData.push(provData);
        }
      });
      
      setSelectedProveedoresAdicionales(proveedoresData);
    } else {
      setSelectedProveedoresAdicionales([]);
    }
    
    setShowForm(true);
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('¿Estás seguro de que quieres eliminar este producto?')) {
      return;
    }

    try {
      const response = await deleteProduct(id);
      if (response.success) {
        await loadInitialData();
        setError(null);
      } else {
        setError(response.message || 'Error al eliminar producto');
      }
    } catch (error) {
      setError('Error al eliminar producto');
      console.error('Error:', error);
    }
  };

  // Manejar guardar proveedores adicionales desde el modal
  const handleSaveProveedores = (proveedores: ProductoProveedorData[]) => {
    // Separar el proveedor principal de los adicionales
    const proveedorPrincipalId = Number(formData.id_proveedor_principal);
    const proveedorPrincipalEnLista = proveedores.find(p => p.id_proveedor === proveedorPrincipalId);
    const soloAdicionales = proveedores.filter(p => p.id_proveedor !== proveedorPrincipalId);
    
    // Si se editó el proveedor principal, actualizar los campos del formulario
    if (proveedorPrincipalEnLista) {
      setFormData(prev => ({
        ...prev,
        costo_proveedor_principal: proveedorPrincipalEnLista.costo_unitario?.toString() || '',
        tiempo_entrega_principal: proveedorPrincipalEnLista.tiempo_entrega_dias?.toString() || '',
        codigo_proveedor_principal: proveedorPrincipalEnLista.codigo_proveedor || ''
      }));
    }
    
    // Guardar solo los adicionales (sin el principal)
    setSelectedProveedoresAdicionales(soloAdicionales);
    setShowSupplierModal(false);
    setTempFormClosed(false);
  };

  // Manejar ver proveedores de un producto (readonly)
  const handleViewSuppliers = (product: ProductoCompleto) => {
    setViewingProduct(product);
    setShowSupplierViewModal(true);
  };

  if (loading) {
    return (
      <div className="products-container">
        <div className="products-loading">
          <p>Cargando productos...</p>
        </div>
      </div>
    );
  }

  // Descargar plantilla de importación
  const handleDownloadTemplate = () => {
    const baseUrl = getBaseApiUrl();
    window.open(`${baseUrl}/api/products/template`, '_blank');
  };

  return (
    <div className="dashboard-home">
      {/* Header del dashboard */}
      <div className="dashboard-header">
        <div className="dashboard-header-content">
          <h1 className="dashboard-title">
            📦 Gestión de Productos
          </h1>
          <p className="dashboard-subtitle">
            Administra tu inventario de productos
          </p>
        </div>
        <div className="dashboard-header-actions">
          <button
            onClick={handleDownloadTemplate}
            className="dashboard-action-btn products-download-btn"
          >
            📥 Descargar Plantilla
          </button>
          {canCreateCatalog(authenticatedUser?.rol) && (
            <button
              onClick={() => puedeEscribir && setShowForm(true)}
              className="dashboard-action-btn dashboard-action-btn-primary"
              disabled={!puedeEscribir}
              title={!puedeEscribir ? `Solo lectura en ${paisSeleccionado}` : 'Crear nuevo producto'}
              style={{ opacity: puedeEscribir ? 1 : 0.5, cursor: puedeEscribir ? 'pointer' : 'not-allowed' }}
            >
              ➕ Nuevo Producto
            </button>
          )}
        </div>
      </div>

      <div className="dashboard-content">
        {error && (
          <div className="products-error">
            <p>{error}</p>
            <button onClick={() => setError(null)}>×</button>
          </div>
        )}

        {/* Toggle de vistas */}
        <div className="products-view-toggle">
          <button
            className={`view-toggle-btn ${viewMode === 'cards' ? 'active' : ''}`}
            onClick={() => setViewMode('cards')}
          >
            🎴 Vista de Cards
          </button>
          <button
            className={`view-toggle-btn ${viewMode === 'table' ? 'active' : ''}`}
            onClick={() => setViewMode('table')}
          >
            📊 Vista de Tabla
          </button>
        </div>

        {/* Vista de Cards */}
        {viewMode === 'cards' && (
          <>
            {/* Filtros para vista de cards */}
            <div className="products-filters">
              <Input
                type="text"
                placeholder="Buscar por SKU, descripción o marca..."
                value={searchTerm}
                onChange={(value: string) => setSearchTerm(value)}
                className="search-input"
              />

              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="filter-select"
              >
                <option value="">Todas las categorías</option>
                {categories.map(category => (
                  <option key={category.id_categoria} value={category.id_categoria.toString()}>
                    {category.nombre}
                  </option>
                ))}
              </select>

              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="filter-select"
              >
                <option value="">Todos los estados</option>
                <option value="activo">Activo</option>
                <option value="inactivo">Inactivo</option>
                <option value="descontinuado">Descontinuado</option>
              </select>
            </div>

            {/* Lista de productos en cards */}
            <div className="products-list">
          {filteredProducts.length === 0 ? (
            <div className="products-empty">
              <p>No se encontraron productos</p>
            </div>
          ) : (
            <div className="products-grid">
              {filteredProducts.map(product => (
                <div key={product.id_producto} className="product-card">
                  <div className="product-header">
                    <h3>{product.sku}</h3>
                    <span className={`product-status product-status-${product.estatus}`}>
                      {product.estatus}
                    </span>
                  </div>
                  
                  {/* Imagen del producto */}
                  {product.imagenes && product.imagenes.length > 0 && (
                    <div className="product-image">
                      <img 
                        src={product.imagenes[0].url} 
                        alt={product.sku}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    </div>
                  )}

                  <div className="product-info">
                    <p><strong>Descripción:</strong> {product.descripcion}</p>
                    {(product.marca_info || product.marca) && (
                      <p><strong>Marca:</strong> {product.marca_info?.nombre || product.marca}</p>
                    )}
                    {product.modelo && <p><strong>Modelo:</strong> {product.modelo}</p>}
                    {product.categoria && <p><strong>Categoría:</strong> {product.categoria.nombre}</p>}
                    {product.proveedor_principal && (
                      <div>
                        <p><strong>Proveedor Principal:</strong> {product.proveedor_principal.nombre}</p>
                        {product.proveedores_adicionales && product.proveedores_adicionales.length > 0 && (
                          <button
                            onClick={() => handleViewSuppliers(product)}
                            className="view-suppliers-btn"
                            style={{
                              marginTop: '0.5rem',
                              padding: '0.375rem 0.75rem',
                              fontSize: '0.875rem',
                              background: '#e0f2fe',
                              border: '1px solid #0ea5e9',
                              borderRadius: '6px',
                              color: '#0369a1',
                              cursor: 'pointer',
                              fontWeight: '500'
                            }}
                          >
                            📋 Ver {product.proveedores_adicionales.filter(p => p.id_proveedor !== product.id_proveedor_principal).length} proveedor(es) adicional(es)
                          </button>
                        )}
                      </div>
                    )}
                    {product.canales && product.canales.length > 0 && (
                      <p><strong>Canales:</strong> {product.canales.map((c: any) => c.canales?.nombre || c.nombre).join(', ')}</p>
                    )}
                  </div>

                  {canCreateCatalog(authenticatedUser?.rol) && (
                    <div className="product-actions">
                      <Button
                        onClick={() => handleEdit(product)}
                        className="btn-secondary btn-sm"
                      >
                        Editar
                      </Button>
                      <Button
                        onClick={() => handleDelete(product.id_producto)}
                        className="btn-danger btn-sm"
                      >
                        Eliminar
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
          </>
        )}

        {/* Vista de Tabla */}
        {viewMode === 'table' && (
          <>
            {/* Filtros avanzados para vista de tabla */}
            <div className="table-filters">
              <div className="table-filter-group">
                <label className="table-filter-label">
                  🔍 Buscar
                  {tableSearch !== debouncedTableSearch && (
                    <span style={{ 
                      marginLeft: '0.5rem', 
                      fontSize: '0.75rem', 
                      color: '#0ea5e9',
                      fontWeight: 'normal'
                    }}>
                      ⏳ Buscando...
                    </span>
                  )}
                </label>
                <Input
                  type="text"
                  placeholder="SKU, EAN, Descripción..."
                  value={tableSearch}
                  onChange={(value: string) => {
                    setTableSearch(value);
                    setCurrentPage(1); // Reset a página 1 al buscar
                  }}
                />
              </div>

              <div className="table-filter-group">
                <label className="table-filter-label">🏷️ Marca</label>
                <select
                  value={tableMarca}
                  onChange={(e) => {
                    setTableMarca(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="table-filter-select"
                >
                  <option value="">Todas las marcas</option>
                  {brands.map(brand => (
                    <option key={brand.id_marca} value={brand.id_marca.toString()}>
                      {brand.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="table-filter-group">
                <label className="table-filter-label">📂 Categoría</label>
                <select
                  value={tableCategoria}
                  onChange={(e) => {
                    setTableCategoria(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="table-filter-select"
                >
                  <option value="">Todas las categorías</option>
                  {categories.map(category => (
                    <option key={category.id_categoria} value={category.id_categoria.toString()}>
                      {category.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="table-filter-group">
                <label className="table-filter-label">🏢 Proveedor</label>
                <select
                  value={tableProveedor}
                  onChange={(e) => {
                    setTableProveedor(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="table-filter-select"
                >
                  <option value="">Todos los proveedores</option>
                  {suppliers.map(supplier => (
                    <option key={supplier.id_proveedor} value={supplier.id_proveedor.toString()}>
                      {supplier.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="table-filter-group">
                <label className="table-filter-label">📊 Estado</label>
                <select
                  value={tableEstado}
                  onChange={(e) => {
                    setTableEstado(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="table-filter-select"
                >
                  <option value="">Todos los estados</option>
                  <option value="activo">Activo</option>
                  <option value="inactivo">Inactivo</option>
                  <option value="descontinuado">Descontinuado</option>
                </select>
              </div>
            </div>

            {/* Tabla de productos */}
            {loading ? (
              <div className="products-table-loading">
                <div className="loading-spinner-table"></div>
                <p>Cargando productos...</p>
              </div>
            ) : products.length === 0 ? (
              <div className="products-table-empty">
                <div className="products-table-empty-icon">📦</div>
                <h3>No se encontraron productos</h3>
                <p>Intenta ajustar los filtros de búsqueda</p>
              </div>
            ) : (
              <>
                <div className="products-table-container">
                  <div className="products-table-wrapper">
                    <table className="products-table">
                      <thead>
                        <tr>
                          <th className="product-image-cell">Imagen</th>
                          <th 
                            className="product-sku-cell sortable" 
                            onClick={() => handleSort('sku')}
                            title="Ordenar por SKU"
                          >
                            SKU / EAN {tableOrderBy === 'sku' && (tableOrderDirection === 'asc' ? '↑' : '↓')}
                          </th>
                          <th 
                            className="product-desc-cell sortable"
                            onClick={() => handleSort('descripcion')}
                            title="Ordenar por Descripción"
                          >
                            Descripción {tableOrderBy === 'descripcion' && (tableOrderDirection === 'asc' ? '↑' : '↓')}
                          </th>
                          <th className="product-brand-cell">Marca</th>
                          <th>Categoría</th>
                          <th>Proveedor</th>
                          <th className="product-tags-cell">Canales</th>
                          <th 
                            className="product-status-cell sortable"
                            onClick={() => handleSort('estatus')}
                            title="Ordenar por Estado"
                          >
                            Estado {tableOrderBy === 'estatus' && (tableOrderDirection === 'asc' ? '↑' : '↓')}
                          </th>
                          {canCreateCatalog(authenticatedUser?.rol) && (
                            <th className="product-actions-cell">Acciones</th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {products.map(product => (
                          <tr key={product.id_producto}>
                            {/* Imagen */}
                            <td className="product-image-cell">
                              {product.imagenes && product.imagenes.length > 0 ? (
                                <img
                                  src={product.imagenes[0].url}
                                  alt={product.sku}
                                  className="product-image-thumb"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                  }}
                                />
                              ) : (
                                <div className="product-no-image">📦</div>
                              )}
                            </td>

                            {/* SKU / EAN */}
                            <td className="product-sku-cell">
                              <div>{product.sku}</div>
                              {product.ean && (
                                <span className="product-ean">{product.ean}</span>
                              )}
                            </td>

                            {/* Descripción */}
                            <td className="product-desc-cell">
                              <span className="product-desc-name">{product.descripcion}</span>
                              {product.descripcion_corta && (
                                <div className="product-desc-short">{product.descripcion_corta}</div>
                              )}
                            </td>

                            {/* Marca */}
                            <td className="product-brand-cell">
                              {(product.marca_info || product.marca) ? (
                                <span className="product-brand-badge">
                                  {product.marca_info?.nombre || product.marca}
                                </span>
                              ) : (
                                '-'
                              )}
                            </td>

                            {/* Categoría */}
                            <td>
                              {product.categoria ? product.categoria.nombre : '-'}
                            </td>

                            {/* Proveedor */}
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                <span style={{ fontWeight: '600' }}>
                                  {product.proveedor_principal ? product.proveedor_principal.nombre : '-'}
                                </span>
                                {product.proveedores_adicionales && product.proveedores_adicionales.filter(p => p.id_proveedor !== product.id_proveedor_principal).length > 0 && (
                                  <button
                                    onClick={() => handleViewSuppliers(product)}
                                    style={{ 
                                      fontSize: '0.75rem', 
                                      color: '#0369a1',
                                      background: '#e0f2fe',
                                      border: '1px solid #0ea5e9',
                                      padding: '0.25rem 0.5rem',
                                      borderRadius: '4px',
                                      cursor: 'pointer',
                                      fontWeight: '500',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.25rem'
                                    }}
                                  >
                                    📋 Ver +{product.proveedores_adicionales.filter(p => p.id_proveedor !== product.id_proveedor_principal).length} proveedor{product.proveedores_adicionales.filter(p => p.id_proveedor !== product.id_proveedor_principal).length > 1 ? 'es' : ''}
                                  </button>
                                )}
                              </div>
                            </td>

                            {/* Canales */}
                            <td className="product-tags-cell">
                              {product.canales && product.canales.length > 0 ? (
                                <div className="product-tags">
                                  {product.canales.slice(0, 2).map((c: any, idx: number) => (
                                    <span key={idx} className="product-tag">
                                      {c.canales?.nombre || c.nombre || 'Canal'}
                                    </span>
                                  ))}
                                  {product.canales.length > 2 && (
                                    <span className="product-tag more">
                                      +{product.canales.length - 2}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                '-'
                              )}
                            </td>

                            {/* Estado */}
                            <td className="product-status-cell">
                              <span className={`product-status-badge ${product.estatus || 'activo'}`}>
                                {product.estatus || 'activo'}
                              </span>
                            </td>

                            {/* Acciones */}
                            {canCreateCatalog(authenticatedUser?.rol) && (
                              <td className="product-actions-cell">
                                <div className="product-actions">
                                  <button
                                    onClick={() => handleEdit(product)}
                                    className="product-action-btn edit"
                                    title="Editar"
                                  >
                                    ✏️
                                  </button>
                                  <button
                                    onClick={() => handleDelete(product.id_producto)}
                                    className="product-action-btn delete"
                                    title="Eliminar"
                                  >
                                    🗑️
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Paginación */}
                <Pagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  totalItems={totalItems}
                  itemsPerPage={itemsPerPage}
                  onPageChange={setCurrentPage}
                />
              </>
            )}
          </>
        )}

        {/* Formulario modal */}
        {showForm && !tempFormClosed && (
          <div className="products-modal">
            <div className="products-modal-content">
              <div className="products-modal-header">
                <h2>{editingProduct ? 'Editar Producto' : 'Nuevo Producto'}</h2>
                <button onClick={resetForm} className="modal-close">×</button>
              </div>

              <form onSubmit={handleSubmit} className="products-form">
                <div className="form-row">
                  <div className="form-group">
                    <label>SKU *</label>
                    <Input
                      type="text"
                      value={formData.sku}
                      onChange={(value: string) => handleInputChange('sku', value)}
                      error={formErrors.sku}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>EAN * (13 dígitos)</label>
                    <Input
                      type="text"
                      value={formData.ean}
                      onChange={(value: string) => handleInputChange('ean', value)}
                      error={formErrors.ean}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Descripción *</label>
                  <Input
                    type="text"
                    value={formData.descripcion}
                    onChange={(value: string) => handleInputChange('descripcion', value)}
                    error={formErrors.descripcion}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Descripción Corta</label>
                  <Input
                    type="text"
                    value={formData.descripcion_corta}
                    onChange={(value: string) => handleInputChange('descripcion_corta', value)}
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Marca *</label>
                    <select
                      value={formData.id_marca}
                      onChange={(e) => handleInputChange('id_marca', e.target.value)}
                      className="form-select"
                      required
                    >
                      <option value="">Seleccionar marca</option>
                      {brands.map(brand => (
                        <option key={brand.id_marca} value={brand.id_marca.toString()}>
                          {brand.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Modelo *</label>
                    <Input
                      type="text"
                      value={formData.modelo}
                      onChange={(value: string) => handleInputChange('modelo', value)}
                      error={formErrors.modelo}
                      required
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Peso (kg)</label>
                    <Input
                      type="text"
                      value={formData.peso}
                      onChange={(value: string) => handleInputChange('peso', value)}
                      error={formErrors.peso}
                    />
                  </div>

                  <div className="form-group">
                    <label>Largo (cm)</label>
                    <Input
                      type="text"
                      value={formData.largo}
                      onChange={(value: string) => handleInputChange('largo', value)}
                      error={formErrors.largo}
                    />
                  </div>

                  <div className="form-group">
                    <label>Ancho (cm)</label>
                    <Input
                      type="text"
                      value={formData.ancho}
                      onChange={(value: string) => handleInputChange('ancho', value)}
                      error={formErrors.ancho}
                    />
                  </div>

                  <div className="form-group">
                    <label>Alto (cm)</label>
                    <Input
                      type="text"
                      value={formData.alto}
                      onChange={(value: string) => handleInputChange('alto', value)}
                      error={formErrors.alto}
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Color</label>
                    <Input
                      type="text"
                      value={formData.color}
                      onChange={(value: string) => handleInputChange('color', value)}
                    />
                  </div>

                  <div className="form-group">
                    <label>Material</label>
                    <Input
                      type="text"
                      value={formData.material}
                      onChange={(value: string) => handleInputChange('material', value)}
                    />
                  </div>

                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Categoría *</label>
                    <select
                      value={formData.id_categoria}
                      onChange={(e) => handleInputChange('id_categoria', e.target.value)}
                      className="form-select"
                      required
                    >
                      <option value="">Seleccionar categoría</option>
                      {categories.map(category => (
                        <option key={category.id_categoria} value={category.id_categoria.toString()}>
                          {category.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Proveedor Principal *</label>
                    <select
                      value={formData.id_proveedor_principal}
                      onChange={(e) => handleInputChange('id_proveedor_principal', e.target.value)}
                      className="form-select"
                      required
                    >
                      <option value="">Seleccionar proveedor principal</option>
                      {suppliers.map(supplier => (
                        <option key={supplier.id_proveedor} value={supplier.id_proveedor.toString()}>
                          {supplier.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Datos del Proveedor Principal */}
                {formData.id_proveedor_principal && (
                  <div className="proveedor-principal-datos">
                    <h4 className="proveedor-principal-title">📋 Datos del Proveedor Principal (opcional)</h4>
                    <div className="form-row">
                      <div className="form-group">
                        <label>Costo Unitario</label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          value={formData.costo_proveedor_principal}
                          onChange={(value: string) => handleInputChange('costo_proveedor_principal', value)}
                          placeholder="Ej: 1200.00"
                        />
                      </div>

                      <div className="form-group">
                        <label>Tiempo de Entrega (días)</label>
                        <Input
                          type="number"
                          min="0"
                          step="1"
                          value={formData.tiempo_entrega_principal}
                          onChange={(value: string) => handleInputChange('tiempo_entrega_principal', value)}
                          placeholder="Ej: 3"
                        />
                      </div>

                      <div className="form-group">
                        <label>Código del Proveedor</label>
                        <Input
                          type="text"
                          value={formData.codigo_proveedor_principal}
                          onChange={(value: string) => handleInputChange('codigo_proveedor_principal', value)}
                          placeholder="Ej: ABC-12345"
                        />
                      </div>
                    </div>
                    <p style={{ fontSize: '0.85rem', color: 'var(--color-text-tertiary)', marginTop: '0.5rem' }}>
                      💡 Estos datos ayudan a comparar precios entre proveedores.
                    </p>
                  </div>
                )}

                {/* Gestión de Proveedores Adicionales */}
                <div className="form-group supplier-management-section">
                  <label>Proveedores Adicionales</label>
                  <div className="supplier-summary">
                    {!formData.id_proveedor_principal ? (
                      <p className="no-suppliers">Primero selecciona un proveedor principal</p>
                    ) : selectedProveedoresAdicionales.length === 0 ? (
                      <p className="no-suppliers">No hay proveedores adicionales configurados</p>
                    ) : (
                      <p className="suppliers-count">
                        ✓ {selectedProveedoresAdicionales.length} proveedor(es) adicional(es) configurado(s)
                      </p>
                    )}
                    <Button 
                      type="button"
                      onClick={() => {
                        if (!formData.id_proveedor_principal) {
                          alert('Primero selecciona un proveedor principal');
                          return;
                        }
                        setShowSupplierModal(true);
                        setTempFormClosed(true);
                      }}
                      className="btn-secondary"
                      disabled={!formData.id_proveedor_principal}
                    >
                      📋 Gestionar Proveedores Adicionales
                    </Button>
                  </div>
                  <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginTop: '0.5rem' }}>
                    💡 Haz clic en "Gestionar" para agregar más proveedores y editar los datos del proveedor principal.
                  </p>
                </div>

                {/* Selector de Canales */}
                <div className="form-group">
                  <label>Canales de Venta * (selecciona al menos 1)</label>
                  <div className="channels-grid">
                    {channels.map(channel => (
                      <label key={channel.id_canal} className="channel-checkbox">
                        <input
                          type="checkbox"
                          checked={selectedChannels.includes(channel.id_canal)}
                          onChange={() => handleChannelToggle(channel.id_canal)}
                        />
                        <span className="channel-name">{channel.nombre}</span>
                        <span className={`channel-type channel-type-${channel.tipo}`}>
                          {channel.tipo}
                        </span>
                      </label>
                    ))}
                  </div>
                  {selectedChannels.length > 0 && (
                    <p className="channels-selected">
                      {selectedChannels.length} canal(es) seleccionado(s)
                    </p>
                  )}
                </div>

                {/* Subida de Imágenes */}
                <div className="form-group">
                  <label>Imágenes del Producto</label>
                  <div className="image-upload-container">
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImageUpload}
                      className="image-input"
                      id="product-images"
                    />
                    <label htmlFor="product-images" className="image-upload-label">
                      <span className="upload-icon">📷</span>
                      <span>Subir imágenes (máx. 5MB cada una)</span>
                    </label>
                  </div>

                  {/* Previsualización de imágenes */}
                  {imagePreview.length > 0 && (
                    <div className="image-preview-grid">
                      {imagePreview.map((preview, index) => (
                        <div key={index} className="image-preview-item">
                          {preview && <img src={preview} alt={`Preview ${index + 1}`} />}
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(index)}
                            className="image-remove-btn"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="form-actions">
                  <Button type="submit" className="btn-primary">
                    {editingProduct ? 'Actualizar' : 'Crear'} Producto
                  </Button>
                  <Button type="button" onClick={resetForm} className="btn-secondary">
                    Cancelar
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal de Gestión de Proveedores (para formulario) */}
        {showForm && (
          <SupplierManagementModal
            isOpen={showSupplierModal}
            onClose={() => {
              setShowSupplierModal(false);
              setTempFormClosed(false);
            }}
            producto={editingProduct || {
              id_producto: 0,
              sku: formData.sku || 'Nuevo Producto',
              descripcion: formData.descripcion || '',
              estatus: 'activo',
              id_proveedor_principal: formData.id_proveedor_principal ? Number(formData.id_proveedor_principal) : undefined,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            } as ProductoCompleto}
            proveedores={suppliers}
            proveedoresAdicionales={selectedProveedoresAdicionales}
            onSave={handleSaveProveedores}
          />
        )}

        {/* Modal de Solo Lectura de Proveedores (para cards/tabla) */}
        {viewingProduct && showSupplierViewModal && (
          <div 
            className="supplier-view-modal-overlay" 
            onClick={() => {
              setShowSupplierViewModal(false);
              setViewingProduct(null);
            }}
          >
            <div 
              className="supplier-view-modal-content" 
              onClick={(e) => e.stopPropagation()}
            >
              <div className="supplier-view-modal-header">
                <h2>Proveedores - {viewingProduct.sku}</h2>
                <button 
                  onClick={() => {
                    setShowSupplierViewModal(false);
                    setViewingProduct(null);
                  }}
                  className="supplier-view-modal-close"
                >
                  ×
                </button>
              </div>
              <SupplierPriceTable
                proveedorPrincipal={viewingProduct.proveedor_principal}
                proveedoresAdicionales={viewingProduct.proveedores_adicionales || []}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
