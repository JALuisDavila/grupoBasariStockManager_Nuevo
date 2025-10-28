import React, { useState, useEffect } from 'react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { getAllCategories, createCategory, updateCategory, deleteCategory } from '../api/categories.api';
import type { Category, CreateCategoryData, UpdateCategoryData } from '../api/categories.api';
import { useAuth } from '../hooks/useAuth';
import { canCreateCatalog } from '../utils/permissions';
import '../styles/Categories.css';
import '../styles/DashboardHome.css';

interface CategoryFormData {
  nombre: string;
  descripcion: string;
  categoria_padre_id: string;
  activa: boolean;
}

export function Categories() {
  const { authenticatedUser } = useAuth();
  const canCreate = canCreateCatalog(authenticatedUser?.rol);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [formData, setFormData] = useState<CategoryFormData>({
    nombre: '',
    descripcion: '',
    categoria_padre_id: '',
    activa: true,
  });

  // Cargar categorías
  const loadCategories = async () => {
    try {
      setLoading(true);
      const response = await getAllCategories();
      
      if (response.success) {
        setCategories(response.data || []);
      } else {
        setError('Error al cargar categorías');
      }
    } catch (error) {
      setError('Error al cargar categorías');
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  // Manejar cambios en el formulario
  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Validar formulario
  const validateForm = (): boolean => {
    if (!formData.nombre.trim()) {
      setError('El nombre de la categoría es obligatorio');
      return false;
    }
    return true;
  };

  // Limpiar formulario
  const resetForm = () => {
    setFormData({
      nombre: '',
      descripcion: '',
      categoria_padre_id: '',
      activa: true,
    });
    setIsEditing(false);
    setEditingCategory(null);
    setError(null);
    setSuccess(null);
  };

  // Crear categoría
  const handleCreateCategory = async (categoryData: CategoryFormData) => {
    const createData: CreateCategoryData = {
      nombre: categoryData.nombre,
      descripcion: categoryData.descripcion || null,
      categoria_padre_id: categoryData.categoria_padre_id ? parseInt(categoryData.categoria_padre_id) : null,
      activa: categoryData.activa
    };
    return await createCategory(createData);
  };

  // Actualizar categoría
  const handleUpdateCategory = async (id: number, categoryData: CategoryFormData) => {
    const updateData: UpdateCategoryData = {
      nombre: categoryData.nombre,
      descripcion: categoryData.descripcion || null,
      categoria_padre_id: categoryData.categoria_padre_id ? parseInt(categoryData.categoria_padre_id) : null,
      activa: categoryData.activa
    };
    return await updateCategory(id, updateData);
  };

  // Eliminar categoría
  const handleDeleteCategory = async (id: number) => {
    return await deleteCategory(id);
  };

  // Manejar envío del formulario
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);
      setError(null);

      let response;
      if (isEditing && editingCategory) {
        response = await handleUpdateCategory(editingCategory.id_categoria, formData);
      } else {
        response = await handleCreateCategory(formData);
      }

      if (response.success) {
        setSuccess(isEditing ? 'Categoría actualizada exitosamente' : 'Categoría creada exitosamente');
        await loadCategories();
        resetForm();
      } else {
        setError(response.message || 'Error al guardar categoría');
      }
    } catch (error) {
      setError('Error al guardar categoría');
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  // Manejar edición
  const handleEdit = (category: Category) => {
    setFormData({
      nombre: category.nombre,
      descripcion: category.descripcion || '',
      categoria_padre_id: category.categoria_padre_id?.toString() || '',
      activa: category.activa
    });
    setIsEditing(true);
    setEditingCategory(category);
    setError(null);
    setSuccess(null);
  };

  // Manejar eliminación
  const handleDelete = async (category: Category) => {
    if (!window.confirm(`¿Estás seguro de que quieres eliminar la categoría "${category.nombre}"?`)) {
      return;
    }

    try {
      setLoading(true);
      const response = await handleDeleteCategory(category.id_categoria);

      if (response.success) {
        setSuccess('Categoría eliminada exitosamente');
        await loadCategories();
      } else {
        setError(response.message || 'Error al eliminar categoría');
      }
    } catch (error) {
      setError('Error al eliminar categoría');
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  // Formatear fecha
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="dashboard-home">
      <div className="dashboard-header">
        <div className="dashboard-title-section">
          <h1 className="dashboard-title">Gestión de Categorías</h1>
          <p className="dashboard-subtitle">Administra las categorías de productos del sistema</p>
        </div>
        <div className="dashboard-actions">
          <Button
            onClick={resetForm}
            variant="secondary"
            className="dashboard-action-btn-secondary"
          >
            Limpiar Formulario
          </Button>
        </div>
      </div>

      <div className="dashboard-content">
        {/* Mensajes de estado */}
        {error && (
          <div className="alert alert-error">
            <span>⚠️</span>
            {error}
          </div>
        )}

        {success && (
          <div className="alert alert-success">
            <span>✅</span>
            {success}
          </div>
        )}

        <div className="categories-container">
          {/* Formulario */}
          <div className="categories-form-section">
            <div className="form-card">
              <h2 className="form-title">
                {isEditing ? 'Editar Categoría' : 'Nueva Categoría'}
              </h2>

              {!canCreate && (
                <div style={{ 
                  padding: '20px', 
                  background: '#fef3c7', 
                  border: '1px solid #fbbf24', 
                  borderRadius: '8px',
                  color: '#92400e',
                  textAlign: 'center'
                }}>
                  ⚠️ Solo los administradores y configurador de catálogo pueden crear categorías
                </div>
              )}

              <form onSubmit={handleSubmit} className="categories-form" style={{ display: !canCreate && !isEditing ? 'none' : 'block' }}>
                <div className="form-group">
                  <label>Nombre de la Categoría *</label>
                  <Input
                    type="text"
                    value={formData.nombre}
                    onChange={(value) => handleInputChange('nombre', value)}
                    placeholder="Ej: Electrónicos, Ropa, Hogar..."
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Descripción</label>
                  <textarea
                    value={formData.descripcion}
                    onChange={(e) => handleInputChange('descripcion', e.target.value)}
                    placeholder="Descripción opcional de la categoría..."
                    className="form-textarea"
                    rows={3}
                  />
                </div>

                <div className="form-actions">
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={loading}
                    className="form-submit-btn"
                  >
                    {loading ? 'Guardando...' : (isEditing ? 'Actualizar' : 'Crear')} Categoría
                  </Button>

                  {isEditing && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={resetForm}
                      className="form-cancel-btn"
                    >
                      Cancelar
                    </Button>
                  )}
                </div>
              </form>
            </div>
          </div>

          {/* Lista de categorías */}
          <div className="categories-list-section">
            <div className="list-header">
              <h2 className="list-title">Categorías Existentes</h2>
              <span className="list-count">{categories.length} categorías</span>
            </div>

            {loading ? (
              <div className="loading-state">
                <div className="loading-spinner"></div>
                <p>Cargando categorías...</p>
              </div>
            ) : categories.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">📂</div>
                <h3>No hay categorías</h3>
                <p>Crea tu primera categoría usando el formulario</p>
              </div>
            ) : (
              <div className="categories-grid">
                {categories.map((category) => (
                  <div key={category.id_categoria} className="category-card">
                    <div className="category-header">
                      <h3 className="category-name">{category.nombre}</h3>
                      <div className={`category-status ${category.activa ? 'active' : 'inactive'}`}>
                        {category.activa ? 'ACTIVA' : 'INACTIVA'}
                      </div>
                    </div>

                    {category.descripcion && (
                      <p className="category-description">{category.descripcion}</p>
                    )}

                    <div className="category-meta">
                      <span className="category-level">Nivel: {category.nivel}</span>
                      <span className="category-date">
                        Creada: {formatDate(category.created_at)}
                      </span>
                    </div>

                    {canCreateCatalog(authenticatedUser?.rol) && (
                      <div className="category-actions">
                        <Button
                          onClick={() => handleEdit(category)}
                          variant="secondary"
                          className="category-edit-btn"
                        >
                          Editar
                        </Button>
                        <Button
                          onClick={() => handleDelete(category)}
                          variant="danger"
                          className="category-delete-btn"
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
        </div>
      </div>
    </div>
  );
}
