import { useState } from 'react';
import type { ProductoCompleto, Proveedor, ProductoProveedorData, ProductoProveedorIntermedia } from '../../types/products';
import { Button } from '../Button';
import { SupplierFormModal } from './SupplierFormModal';
import './SupplierManagementModal.css';

interface SupplierManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  producto: ProductoCompleto;
  proveedores: Proveedor[];
  proveedoresAdicionales: ProductoProveedorData[];
  onSave: (proveedores: ProductoProveedorData[]) => void;
}

export const SupplierManagementModal: React.FC<SupplierManagementModalProps> = ({
  isOpen,
  onClose,
  producto,
  proveedores,
  proveedoresAdicionales,
  onSave
}) => {
  const [localProveedores, setLocalProveedores] = useState<ProductoProveedorData[]>(proveedoresAdicionales);
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingProveedor, setEditingProveedor] = useState<ProductoProveedorData | undefined>(undefined);

  // Calcular el mejor precio de TODOS
  const preciosConDatos = localProveedores.filter(p => p.costo_unitario !== null && p.costo_unitario !== undefined);
  const mejorPrecio = preciosConDatos.length > 0 
    ? Math.min(...preciosConDatos.map(p => p.costo_unitario!))
    : null;

  // IDs de proveedores ya agregados (solo los adicionales, sin el principal)
  const proveedoresYaAgregados = localProveedores
    .filter(p => p.id_proveedor !== producto.id_proveedor_principal)
    .map(p => p.id_proveedor);

  // Obtener datos completos del proveedor
  const getProveedorCompleto = (id_proveedor: number): Proveedor | undefined => {
    return proveedores.find(p => p.id_proveedor === id_proveedor);
  };

  const handleAgregarProveedor = (data: ProductoProveedorData) => {
    setLocalProveedores(prev => [...prev, data]);
    setShowFormModal(false);
    setEditingProveedor(undefined);
  };

  const handleEditarProveedor = (proveedor: ProductoProveedorData) => {
    setEditingProveedor(proveedor);
    setShowFormModal(true);
  };

  const handleActualizarProveedor = (data: ProductoProveedorData) => {
    setLocalProveedores(prev => 
      prev.map(p => p.id_proveedor === data.id_proveedor ? data : p)
    );
    setShowFormModal(false);
    setEditingProveedor(undefined);
  };

  const handleEliminarProveedor = (id_proveedor: number) => {
    // No permitir eliminar el proveedor principal
    if (id_proveedor === producto.id_proveedor_principal) {
      alert('No puedes eliminar el proveedor principal. Edítalo desde el formulario principal.');
      return;
    }
    
    const proveedorNombre = getProveedorCompleto(id_proveedor)?.nombre || 'este proveedor';
    
    if (window.confirm(`¿Estás seguro de eliminar ${proveedorNombre}?`)) {
      setLocalProveedores(prev => prev.filter(p => p.id_proveedor !== id_proveedor));
    }
  };

  const handleGuardar = () => {
    onSave(localProveedores);
    onClose();
  };

  const handleCancelar = () => {
    // Restaurar el estado original
    setLocalProveedores(proveedoresAdicionales);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="supplier-management-modal-overlay" onClick={handleCancelar}>
        <div className="supplier-management-modal-content" onClick={(e) => e.stopPropagation()}>
          {/* Header */}
          <div className="supplier-management-modal-header">
            <div>
              <h2>📦 Gestionar Proveedores Adicionales</h2>
              <p className="producto-info">
                Producto: <strong>{producto.sku}</strong> - {producto.descripcion}
              </p>
            </div>
            <button onClick={handleCancelar} className="supplier-management-modal-close">×</button>
          </div>

          {/* Body */}
          <div className="supplier-management-modal-body">
            {/* Botón Agregar */}
            <div className="supplier-management-actions">
              <Button
                onClick={() => {
                  setEditingProveedor(undefined);
                  setShowFormModal(true);
                }}
                className="btn-primary"
              >
                + Agregar Proveedor
              </Button>
            </div>

            {/* Tabla de Proveedores */}
            <div className="supplier-management-table-wrapper">
              {localProveedores.length === 0 ? (
                <div className="no-suppliers-message">
                  <div className="no-suppliers-icon">📦</div>
                  <p>No hay proveedores adicionales configurados</p>
                  <p className="no-suppliers-hint">
                    Haz clic en "Agregar Proveedor" para comenzar
                  </p>
                </div>
              ) : (
                <table className="supplier-management-table">
                  <thead>
                    <tr>
                      <th>Proveedor</th>
                      <th>Costo Unitario</th>
                      <th>Entrega</th>
                      <th>Código</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {localProveedores.map((proveedorData) => {
                      const proveedorCompleto = getProveedorCompleto(proveedorData.id_proveedor);
                      const esMejorPrecio = mejorPrecio !== null && 
                        proveedorData.costo_unitario === mejorPrecio;
                      const esPrincipal = proveedorData.id_proveedor === producto.id_proveedor_principal;

                      return (
                        <tr 
                          key={proveedorData.id_proveedor}
                          className={`${!proveedorData.activo ? 'inactive-row' : ''} ${esPrincipal ? 'principal-row' : ''}`}
                        >
                          <td className="supplier-name-cell">
                            {esPrincipal && <span style={{ marginRight: '0.5rem' }}>⭐</span>}
                            {proveedorCompleto?.nombre || 'Proveedor Desconocido'}
                            {esPrincipal && <span className="supplier-badge-inline principal">Principal</span>}
                          </td>
                          <td className="supplier-price-cell">
                            {proveedorData.costo_unitario !== undefined && proveedorData.costo_unitario !== null ? (
                              <span className={`price ${esMejorPrecio ? 'best-price' : ''}`}>
                                ${proveedorData.costo_unitario.toFixed(2)}
                                {esMejorPrecio && <span className="best-badge">Mejor</span>}
                              </span>
                            ) : (
                              <span className="empty-value">-</span>
                            )}
                          </td>
                          <td className="supplier-delivery-cell">
                            {proveedorData.tiempo_entrega_dias !== undefined && proveedorData.tiempo_entrega_dias !== null ? (
                              <span>{proveedorData.tiempo_entrega_dias} {proveedorData.tiempo_entrega_dias === 1 ? 'día' : 'días'}</span>
                            ) : (
                              <span className="empty-value">-</span>
                            )}
                          </td>
                          <td className="supplier-code-cell">
                            {proveedorData.codigo_proveedor ? (
                              <code>{proveedorData.codigo_proveedor}</code>
                            ) : (
                              <span className="empty-value">-</span>
                            )}
                          </td>
                          <td className="supplier-status-cell">
                            <span className={`status-badge ${proveedorData.activo ? 'active' : 'inactive'}`}>
                              {proveedorData.activo ? 'Activo' : 'Inactivo'}
                            </span>
                          </td>
                          <td className="supplier-actions-cell">
                            <button
                              onClick={() => handleEditarProveedor(proveedorData)}
                              className="action-btn edit"
                              title={esPrincipal ? "Editar proveedor principal" : "Editar"}
                            >
                              ✏️
                            </button>
                            <button
                              onClick={() => handleEliminarProveedor(proveedorData.id_proveedor)}
                              className={`action-btn delete ${esPrincipal ? 'disabled' : ''}`}
                              title={esPrincipal ? "No puedes eliminar el proveedor principal" : "Eliminar"}
                              disabled={esPrincipal}
                            >
                              🗑️
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Información y resumen */}
            {localProveedores.some(p => p.id_proveedor === producto.id_proveedor_principal) && (
              <div className="supplier-info-box">
                <p>
                  ℹ️ <strong>Nota:</strong> El proveedor principal (⭐) puede ser editado aquí, pero no eliminado. 
                  Para cambiar el proveedor principal, usa el formulario general del producto.
                </p>
              </div>
            )}
            
            {/* Resumen de mejor precio */}
            {mejorPrecio !== null && localProveedores.length > 0 && (
              <div className="supplier-best-price-summary">
                💡 <strong>Mejor precio disponible:</strong> ${mejorPrecio.toFixed(2)}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="supplier-management-modal-footer">
            <Button onClick={handleGuardar} className="btn-primary">
              Guardar Cambios
            </Button>
            <Button onClick={handleCancelar} className="btn-secondary">
              Cancelar
            </Button>
          </div>
        </div>
      </div>

      {/* Modal de Formulario */}
      <SupplierFormModal
        isOpen={showFormModal}
        onClose={() => {
          setShowFormModal(false);
          setEditingProveedor(undefined);
        }}
        proveedores={proveedores}
        proveedorPrincipalId={producto.id_proveedor_principal}
        proveedoresYaAgregados={proveedoresYaAgregados}
        initialData={editingProveedor}
        onSave={editingProveedor ? handleActualizarProveedor : handleAgregarProveedor}
      />
    </>
  );
};

