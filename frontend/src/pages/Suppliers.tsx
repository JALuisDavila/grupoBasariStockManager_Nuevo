import React, { useState, useEffect } from 'react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { useAuth } from '../hooks/useAuth';
import { canCreateCatalog } from '../utils/permissions';
import { getAllSuppliers, createSupplier, updateSupplier, deleteSupplier } from '../api/suppliers.api';
import type { Supplier, CreateSupplierData, UpdateSupplierData } from '../api/suppliers.api';
import '../styles/Suppliers.css';
import '../styles/DashboardHome.css';

interface SupplierFormData {
  nombre: string;
  email: string;
  telefono: string;
  direccion: string;
  rfc: string;
  activo: boolean;
}

export function Suppliers() {
  const { authenticatedUser } = useAuth();
  const canCreate = canCreateCatalog(authenticatedUser?.rol);
  
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [formData, setFormData] = useState<SupplierFormData>({
    nombre: '',
    email: '',
    telefono: '',
    direccion: '',
    rfc: '',
    activo: true,
  });

  // Cargar proveedores
  const loadSuppliers = async () => {
    try {
      setLoading(true);
      const response = await getAllSuppliers();
      
      if (response.success) {
        setSuppliers(response.data || []);
      } else {
        setError('Error al cargar proveedores');
      }
    } catch (error) {
      setError('Error al cargar proveedores');
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers();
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
      setError('El nombre del proveedor es obligatorio');
      return false;
    }

    if (formData.email && !/\S+@\S+\.\S+/.test(formData.email)) {
      setError('El email debe tener un formato válido');
      return false;
    }

    return true;
  };

  // Limpiar formulario
  const resetForm = () => {
    setFormData({
      nombre: '',
      email: '',
      telefono: '',
      direccion: '',
      rfc: '',
      activo: true,
    });
    setIsEditing(false);
    setEditingSupplier(null);
    setError(null);
    setSuccess(null);
  };

  // Crear proveedor
  const handleCreateSupplier = async (supplierData: SupplierFormData) => {
    const createData: CreateSupplierData = {
      nombre: supplierData.nombre,
      email: supplierData.email || null,
      telefono: supplierData.telefono || null,
      direccion: supplierData.direccion || null,
      rfc: supplierData.rfc || null,
      activo: supplierData.activo
    };
    return await createSupplier(createData);
  };

  // Actualizar proveedor
  const handleUpdateSupplier = async (id: number, supplierData: SupplierFormData) => {
    const updateData: UpdateSupplierData = {
      nombre: supplierData.nombre,
      email: supplierData.email || null,
      telefono: supplierData.telefono || null,
      direccion: supplierData.direccion || null,
      rfc: supplierData.rfc || null,
      activo: supplierData.activo
    };
    return await updateSupplier(id, updateData);
  };

  // Eliminar proveedor
  const handleDeleteSupplier = async (id: number) => {
    return await deleteSupplier(id);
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
      if (isEditing && editingSupplier) {
        response = await handleUpdateSupplier(editingSupplier.id_proveedor, formData);
      } else {
        response = await handleCreateSupplier(formData);
      }

      if (response.success) {
        setSuccess(isEditing ? 'Proveedor actualizado exitosamente' : 'Proveedor creado exitosamente');
        await loadSuppliers();
        resetForm();
      } else {
        setError(response.message || 'Error al guardar proveedor');
      }
    } catch (error) {
      setError('Error al guardar proveedor');
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  // Manejar edición
  const handleEdit = (supplier: Supplier) => {
    setFormData({
      nombre: supplier.nombre,
      email: supplier.email || '',
      telefono: supplier.telefono || '',
      direccion: supplier.direccion || '',
      rfc: supplier.rfc || '',
      activo: supplier.activo
    });
    setIsEditing(true);
    setEditingSupplier(supplier);
    setError(null);
    setSuccess(null);
  };

  // Manejar eliminación
  const handleDelete = async (supplier: Supplier) => {
    if (!window.confirm(`¿Estás seguro de que quieres eliminar el proveedor "${supplier.nombre}"?`)) {
      return;
    }

    try {
      setLoading(true);
      const response = await handleDeleteSupplier(supplier.id_proveedor);

      if (response.success) {
        setSuccess('Proveedor eliminado exitosamente');
        await loadSuppliers();
      } else {
        setError(response.message || 'Error al eliminar proveedor');
      }
    } catch (error) {
      setError('Error al eliminar proveedor');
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
          <h1 className="dashboard-title">Gestión de Proveedores</h1>
          <p className="dashboard-subtitle">Administra los proveedores del sistema</p>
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

        <div className="suppliers-container">
          {/* Formulario */}
          <div className="suppliers-form-section">
            <div className="form-card">
              <h2 className="form-title">
                {isEditing ? 'Editar Proveedor' : 'Nuevo Proveedor'}
              </h2>

              {!canCreate && !isEditing && (
                <div style={{ 
                  padding: '20px', 
                  background: '#fef3c7', 
                  border: '1px solid #fbbf24', 
                  borderRadius: '8px',
                  color: '#92400e',
                  textAlign: 'center'
                }}>
                  ⚠️ Solo los administradores y configurador de catálogo pueden crear proveedores
                </div>
              )}

              <form onSubmit={handleSubmit} className="suppliers-form" style={{ display: !canCreate && !isEditing ? 'none' : 'block' }}>
                <div className="form-group">
                  <label>Nombre del Proveedor *</label>
                  <Input
                    type="text"
                    value={formData.nombre}
                    onChange={(value) => handleInputChange('nombre', value)}
                    placeholder="Ej: Proveedor Principal, Distribuidora ABC..."
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Email</label>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={(value) => handleInputChange('email', value)}
                    placeholder="contacto@proveedor.com"
                  />
                </div>

                <div className="form-group">
                  <label>Teléfono</label>
                  <Input
                    type="text"
                    value={formData.telefono}
                    onChange={(value) => handleInputChange('telefono', value)}
                    placeholder="+52 55 1234 5678"
                  />
                </div>

                <div className="form-group">
                  <label>Dirección</label>
                  <Input
                    type="text"
                    value={formData.direccion}
                    onChange={(value) => handleInputChange('direccion', value)}
                    placeholder="Calle, Ciudad, Estado..."
                  />
                </div>

                <div className="form-group">
                  <label>RFC</label>
                  <Input
                    type="text"
                    value={formData.rfc}
                    onChange={(value) => handleInputChange('rfc', value)}
                    placeholder="RFC123456789"
                  />
                </div>

                <div className="form-actions">
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={loading}
                    className="form-submit-btn"
                  >
                    {loading ? 'Guardando...' : (isEditing ? 'Actualizar' : 'Crear')} Proveedor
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

          {/* Lista de proveedores */}
          <div className="suppliers-list-section">
            <div className="list-header">
              <h2 className="list-title">Proveedores Existentes</h2>
              <span className="list-count">{suppliers.length} proveedores</span>
            </div>

            {loading ? (
              <div className="loading-state">
                <div className="loading-spinner"></div>
                <p>Cargando proveedores...</p>
              </div>
            ) : suppliers.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">🏢</div>
                <h3>No hay proveedores</h3>
                <p>Crea tu primer proveedor usando el formulario</p>
              </div>
            ) : (
              <div className="suppliers-grid">
                {suppliers.map((supplier) => (
                  <div key={supplier.id_proveedor} className="supplier-card">
                    <div className="supplier-header">
                      <h3 className="supplier-name">{supplier.nombre}</h3>
                      <div className={`supplier-status ${supplier.activo ? 'active' : 'inactive'}`}>
                        {supplier.activo ? 'ACTIVO' : 'INACTIVO'}
                      </div>
                    </div>

                    <div className="supplier-details">
                      {supplier.email && (
                        <div className="supplier-detail">
                          <span className="detail-label">📧 Email:</span>
                          <span className="detail-value">{supplier.email}</span>
                        </div>
                      )}

                      {supplier.telefono && (
                        <div className="supplier-detail">
                          <span className="detail-label">📞 Teléfono:</span>
                          <span className="detail-value">{supplier.telefono}</span>
                        </div>
                      )}

                      {supplier.rfc && (
                        <div className="supplier-detail">
                          <span className="detail-label">📋 RFC:</span>
                          <span className="detail-value">{supplier.rfc}</span>
                        </div>
                      )}

                      {supplier.direccion && (
                        <div className="supplier-detail">
                          <span className="detail-label">📍 Dirección:</span>
                          <span className="detail-value">{supplier.direccion}</span>
                        </div>
                      )}
                    </div>

                    <div className="supplier-meta">
                      <span className="supplier-date">
                        Registrado: {formatDate(supplier.created_at)}
                      </span>
                    </div>

                    {canCreateCatalog(authenticatedUser?.rol) && (
                      <div className="supplier-actions">
                        <Button
                          onClick={() => handleEdit(supplier)}
                          variant="secondary"
                          className="supplier-edit-btn"
                        >
                          Editar
                        </Button>
                        <Button
                          onClick={() => handleDelete(supplier)}
                          variant="danger"
                          className="supplier-delete-btn"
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
