import { useState, useEffect } from 'react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import {
  getAllProducts,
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
  ProductFormData
} from '../types/products';
import '../styles/DashboardHome.css';
import '../styles/Products.css';

export const Products: React.FC = () => {
  const [products, setProducts] = useState<ProductoCompleto[]>([]);
  const [categories, setCategories] = useState<Categoria[]>([]);
  const [suppliers, setSuppliers] = useState<Proveedor[]>([]);
  const [brands, setBrands] = useState<Marca[]>([]);
  const [channels, setChannels] = useState<Canal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductoCompleto | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');

  // Estados del formulario
  const [formData, setFormData] = useState<ProductFormData>({
    sku: '',
    ean: '',
    upc: '',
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
    id_proveedor: '',
    canales: [],
    imagenes: []
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [selectedChannels, setSelectedChannels] = useState<number[]>([]);
  const [imagePreview, setImagePreview] = useState<string[]>([]);

  // Cargar datos iniciales
  useEffect(() => {
    loadInitialData();
  }, []);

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

  // Filtrar productos
  const filteredProducts = products.filter(product => {
    const matchesSearch = product.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         product.descripcion.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         product.marca?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesCategory = selectedCategory === '' || product.id_categoria?.toString() === selectedCategory;
    const matchesStatus = selectedStatus === '' || product.estatus === selectedStatus;

    return matchesSearch && matchesCategory && matchesStatus;
  });

  // Generar UPC desde EAN si es aplicable
  const generateUpcFromEan = (ean: string): string => {
    if (!ean || ean.length !== 13) {
      return '';
    }
    // Si el EAN empieza con "0", generar UPC quitando el primer dígito
    if (ean.startsWith('0')) {
      return ean.substring(1); // UPC-A de 12 dígitos
    }
    return '';
  };

  // Manejar formulario
  const handleInputChange = (field: keyof ProductFormData, value: string) => {
    setFormData(prev => {
      const newData = {
        ...prev,
        [field]: value
      };

      // 🔥 Si se actualiza el EAN, generar UPC automáticamente
      if (field === 'ean') {
        const generatedUpc = generateUpcFromEan(value);
        if (generatedUpc) {
          newData.upc = generatedUpc;
        }
      }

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
      upc: '',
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
      id_proveedor: '',
      canales: [],
      imagenes: []
    });
    setFormErrors({});
    setSelectedChannels([]);
    setImagePreview([]);
    setEditingProduct(null);
    setShowForm(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {

      const productData = {
        sku: formData.sku,
        ean: formData.ean || undefined,
        upc: formData.upc || undefined,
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
        id_proveedor: formData.id_proveedor ? Number(formData.id_proveedor) : undefined,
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
      upc: product.upc || '',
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
      id_proveedor: product.id_proveedor?.toString() || '',
      canales: [],
      imagenes: []
    });
    
    // Cargar canales del producto si existen
    if (product.canales && product.canales.length > 0) {
      setSelectedChannels(product.canales.map(c => c.id_canal));
    } else {
      setSelectedChannels([]);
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
    window.open('http://localhost:5000/api/products/template', '_blank');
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
          <button
            onClick={() => setShowForm(true)}
            className="dashboard-action-btn dashboard-action-btn-primary"
          >
            ➕ Nuevo Producto
          </button>
        </div>
      </div>

      <div className="dashboard-content">
        {error && (
          <div className="products-error">
            <p>{error}</p>
            <button onClick={() => setError(null)}>×</button>
          </div>
        )}

        {/* Filtros */}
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

        {/* Lista de productos */}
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
                    {product.proveedor && <p><strong>Proveedor:</strong> {product.proveedor.nombre}</p>}
                    {product.canales && product.canales.length > 0 && (
                      <p><strong>Canales:</strong> {product.canales.length} activo(s)</p>
                    )}
                  </div>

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
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Formulario modal */}
        {showForm && (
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
                    {formData.ean.startsWith('0') && formData.ean.length === 13 && (
                      <small style={{ color: '#27ae60', fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>
                        ✅ UPC generado automáticamente
                      </small>
                    )}
                  </div>

                  <div className="form-group">
                    <label>UPC (generado automáticamente)</label>
                    <Input
                      type="text"
                      value={formData.upc}
                      onChange={(value: string) => handleInputChange('upc', value)}
                    />
                    <small style={{ color: '#7f8c8d', fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>
                      {formData.upc ? '🔄 Auto-generado desde EAN' : 'Se generará si el EAN empieza con "0"'}
                    </small>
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
                    <label>Proveedor *</label>
                    <select
                      value={formData.id_proveedor}
                      onChange={(e) => handleInputChange('id_proveedor', e.target.value)}
                      className="form-select"
                      required
                    >
                      <option value="">Seleccionar proveedor</option>
                      {suppliers.map(supplier => (
                        <option key={supplier.id_proveedor} value={supplier.id_proveedor.toString()}>
                          {supplier.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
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
      </div>
    </div>
  );
};
