import { useState, useEffect } from 'react';
import type { Proveedor, ProductoProveedorData } from '../../types/products';
import { Button } from '../Button';
import { Input } from '../Input';
import './SupplierFormModal.css';

interface SupplierFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  proveedores: Proveedor[];
  proveedorPrincipalId?: number;
  proveedoresYaAgregados: number[];
  initialData?: ProductoProveedorData;
  onSave: (data: ProductoProveedorData) => void;
}

export const SupplierFormModal: React.FC<SupplierFormModalProps> = ({
  isOpen,
  onClose,
  proveedores,
  proveedorPrincipalId,
  proveedoresYaAgregados,
  initialData,
  onSave
}) => {
  const [formData, setFormData] = useState<ProductoProveedorData>({
    id_proveedor: 0,
    costo_unitario: undefined,
    tiempo_entrega_dias: undefined,
    codigo_proveedor: '',
    activo: true
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Cargar datos iniciales si estamos editando
  useEffect(() => {
    if (initialData) {
      setFormData(initialData);
    } else {
      setFormData({
        id_proveedor: 0,
        costo_unitario: undefined,
        tiempo_entrega_dias: undefined,
        codigo_proveedor: '',
        activo: true
      });
    }
    setErrors({});
  }, [initialData, isOpen]);

  // Filtrar proveedores disponibles
  const proveedoresDisponibles = proveedores.filter(p => {
    // Excluir el proveedor principal
    if (proveedorPrincipalId && p.id_proveedor === proveedorPrincipalId) {
      return false;
    }
    // Si estamos editando, incluir el proveedor actual
    if (initialData && p.id_proveedor === initialData.id_proveedor) {
      return true;
    }
    // Excluir proveedores ya agregados
    return !proveedoresYaAgregados.includes(p.id_proveedor);
  });

  const handleChange = (field: keyof ProductoProveedorData, value: string | number | boolean) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    // Limpiar error del campo
    if (errors[field]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.id_proveedor || formData.id_proveedor === 0) {
      newErrors.id_proveedor = 'Debes seleccionar un proveedor';
    }

    if (formData.costo_unitario !== undefined && formData.costo_unitario < 0) {
      newErrors.costo_unitario = 'El costo debe ser un número positivo';
    }

    if (formData.tiempo_entrega_dias !== undefined && (formData.tiempo_entrega_dias < 0 || !Number.isInteger(formData.tiempo_entrega_dias))) {
      newErrors.tiempo_entrega_dias = 'El tiempo de entrega debe ser un número entero positivo';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    onSave(formData);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="supplier-form-modal-overlay" onClick={onClose}>
      <div className="supplier-form-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="supplier-form-modal-header">
          <h2>{initialData ? 'Editar Proveedor' : 'Agregar Proveedor Adicional'}</h2>
          <button onClick={onClose} className="supplier-form-modal-close">×</button>
        </div>

        <form onSubmit={handleSubmit} className="supplier-form">
          {/* Selector de Proveedor */}
          <div className="form-group">
            <label htmlFor="proveedor">Proveedor *</label>
            <select
              id="proveedor"
              value={formData.id_proveedor}
              onChange={(e) => handleChange('id_proveedor', Number(e.target.value))}
              className={`form-select ${errors.id_proveedor ? 'error' : ''}`}
              disabled={!!initialData} // No permitir cambiar proveedor al editar
              required
            >
              <option value={0}>Seleccionar proveedor</option>
              {proveedoresDisponibles.map(proveedor => (
                <option key={proveedor.id_proveedor} value={proveedor.id_proveedor}>
                  {proveedor.nombre}
                </option>
              ))}
            </select>
            {errors.id_proveedor && (
              <span className="error-message">{errors.id_proveedor}</span>
            )}
          </div>

          {/* Costo Unitario */}
          <div className="form-group">
            <label htmlFor="costo">Costo Unitario</label>
            <Input
              id="costo"
              type="number"
              step="0.01"
              min="0"
              value={formData.costo_unitario?.toString() || ''}
              onChange={(value: string) => handleChange('costo_unitario', value ? Number(value) : undefined)}
              error={errors.costo_unitario}
              placeholder="Ej: 1250.00"
            />
            {errors.costo_unitario && (
              <span className="error-message">{errors.costo_unitario}</span>
            )}
          </div>

          {/* Tiempo de Entrega */}
          <div className="form-group">
            <label htmlFor="tiempo_entrega">Tiempo de Entrega (días)</label>
            <Input
              id="tiempo_entrega"
              type="number"
              min="0"
              step="1"
              value={formData.tiempo_entrega_dias?.toString() || ''}
              onChange={(value: string) => handleChange('tiempo_entrega_dias', value ? Number(value) : undefined)}
              error={errors.tiempo_entrega_dias}
              placeholder="Ej: 5"
            />
            {errors.tiempo_entrega_dias && (
              <span className="error-message">{errors.tiempo_entrega_dias}</span>
            )}
          </div>

          {/* Código del Proveedor */}
          <div className="form-group">
            <label htmlFor="codigo">Código del Proveedor</label>
            <Input
              id="codigo"
              type="text"
              value={formData.codigo_proveedor || ''}
              onChange={(value: string) => handleChange('codigo_proveedor', value)}
              placeholder="Ej: SYS-12345"
            />
          </div>

          {/* Estado Activo */}
          <div className="form-group checkbox-group">
            <label>
              <input
                type="checkbox"
                checked={formData.activo}
                onChange={(e) => handleChange('activo', e.target.checked)}
              />
              <span>Proveedor activo</span>
            </label>
          </div>

          {/* Acciones */}
          <div className="supplier-form-actions">
            <Button type="submit" className="btn-primary">
              {initialData ? 'Actualizar' : 'Agregar'}
            </Button>
            <Button type="button" onClick={onClose} className="btn-secondary">
              Cancelar
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

