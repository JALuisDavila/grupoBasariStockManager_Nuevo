import { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { canManageBoxes } from '../utils/permissions';
import { getCajasConContenido, updateCodigoCaja, type CajaConContenido, type ProductoEnCajaDetalle } from '../api/inventory.api';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import '../styles/Boxes.css';

export function Boxes() {
  const { authenticatedUser } = useAuth();
  const [cajas, setCajas] = useState<CajaConContenido[]>([]);
  const [filteredCajas, setFilteredCajas] = useState<CajaConContenido[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  // Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [estatusFilter, setEstatusFilter] = useState<string>('all');
  const [tipoFilter, setTipoFilter] = useState<string>('all'); // all, mixta, simple, vacia
  
  // Modal de edición
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [cajaToEdit, setCajaToEdit] = useState<CajaConContenido | null>(null);
  const [newCodigo, setNewCodigo] = useState('');
  const [editLoading, setEditLoading] = useState(false);
  
  // Modal de contenido
  const [contentModalOpen, setContentModalOpen] = useState(false);
  const [cajaToView, setCajaToView] = useState<CajaConContenido | null>(null);

  // Verificar permisos
  useEffect(() => {
    if (!authenticatedUser || !canManageBoxes(authenticatedUser.rol)) {
      setError('No tienes permisos para acceder a esta página. Solo admins y gestores de inventario.');
    }
  }, [authenticatedUser]);

  // Cargar cajas
  const loadCajas = async () => {
    if (!authenticatedUser || !canManageBoxes(authenticatedUser.rol)) {
      return;
    }

    setLoading(true);
    setError(null);
    
    try {
      const response = await getCajasConContenido();
      if (response.success) {
        setCajas(response.data);
        setFilteredCajas(response.data);
      } else {
        setError('Error al cargar las cajas');
      }
    } catch (error) {
      console.error('Error al cargar cajas:', error);
      setError('Error al conectar con el servidor');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCajas();
  }, []);

  // Aplicar filtros
  useEffect(() => {
    let filtered = cajas;

    // Filtro de búsqueda
    if (searchTerm) {
      filtered = filtered.filter(caja =>
        caja.codigo_caja.toLowerCase().includes(searchTerm.toLowerCase()) ||
        caja.ubicacion_nombre.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Filtro de estatus
    if (estatusFilter !== 'all') {
      filtered = filtered.filter(caja => caja.estatus === estatusFilter);
    }

    // Filtro de tipo
    if (tipoFilter !== 'all') {
      if (tipoFilter === 'mixta') {
        filtered = filtered.filter(caja => caja.es_mixta);
      } else if (tipoFilter === 'simple') {
        filtered = filtered.filter(caja => caja.total_productos === 1);
      } else if (tipoFilter === 'vacia') {
        filtered = filtered.filter(caja => caja.total_productos === 0);
      }
    }

    setFilteredCajas(filtered);
  }, [searchTerm, estatusFilter, tipoFilter, cajas]);

  // Abrir modal de edición
  const handleEditClick = (caja: CajaConContenido) => {
    setCajaToEdit(caja);
    setNewCodigo(caja.codigo_caja);
    setEditModalOpen(true);
    setError(null);
    setSuccess(null);
  };

  // Guardar cambio de código
  const handleSaveEdit = async () => {
    if (!cajaToEdit) return;

    if (!newCodigo.trim()) {
      setError('El código de caja no puede estar vacío');
      return;
    }

    if (newCodigo.trim() === cajaToEdit.codigo_caja) {
      setEditModalOpen(false);
      return;
    }

    setEditLoading(true);
    setError(null);
    
    try {
      const response = await updateCodigoCaja(cajaToEdit.id_caja, newCodigo.trim());
      if (response.success) {
        setSuccess('Código de caja actualizado exitosamente');
        setEditModalOpen(false);
        loadCajas(); // Recargar cajas
        
        // Limpiar mensaje de éxito después de 3 segundos
        setTimeout(() => setSuccess(null), 3000);
      } else {
        setError(response.message || 'Error al actualizar código de caja');
      }
    } catch (error: any) {
      console.error('Error al actualizar código:', error);
      setError(error.response?.data?.message || 'Error al actualizar código de caja');
    } finally {
      setEditLoading(false);
    }
  };

  // Abrir modal de contenido
  const handleViewContent = (caja: CajaConContenido) => {
    setCajaToView(caja);
    setContentModalOpen(true);
  };

  // Renderizar contenido de caja en la tabla
  const renderContenido = (caja: CajaConContenido) => {
    if (caja.total_productos === 0) {
      return <span className="box-empty">Vacía</span>;
    }
    
    if (caja.total_productos === 1) {
      const producto = caja.productos[0];
      return (
        <span className="box-simple">
          SKU: <strong>{producto.sku}</strong> - {producto.cantidad} pzs
        </span>
      );
    }
    
    // 2 o más productos (mixta)
    return (
      <Button
        variant="secondary"
        onClick={() => handleViewContent(caja)}
        className="btn-view-content"
      >
        Ver Contenido ({caja.total_productos} productos)
      </Button>
    );
  };

  // Verificar permisos
  if (!authenticatedUser || !canManageBoxes(authenticatedUser.rol)) {
    return (
      <div className="boxes-page">
        <div className="boxes-error">
          <h2>⚠️ Acceso Denegado</h2>
          <p>No tienes permisos para acceder a esta página.</p>
          <p>Solo admins (global/regional) y gestores de inventario pueden gestionar cajas.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="boxes-page">
      {/* Header */}
      <div className="boxes-header">
        <div>
          <h1>📦 Gestión de Cajas</h1>
          <p className="boxes-subtitle">
            Editar códigos de cajas y ver su contenido
          </p>
        </div>
      </div>

      {/* Mensajes */}
      {error && (
        <div className="alert alert-error">
          {error}
        </div>
      )}
      
      {success && (
        <div className="alert alert-success">
          {success}
        </div>
      )}

      {/* Filtros */}
      <div className="boxes-filters">
        <Input
          type="text"
          placeholder="Buscar por código o ubicación..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="search-input"
        />
        
        <select
          value={estatusFilter}
          onChange={(e) => setEstatusFilter(e.target.value)}
          className="filter-select"
        >
          <option value="all">Todos los estatus</option>
          <option value="activa">Activa</option>
          <option value="cerrada">Cerrada</option>
          <option value="inactiva">Inactiva</option>
        </select>
        
        <select
          value={tipoFilter}
          onChange={(e) => setTipoFilter(e.target.value)}
          className="filter-select"
        >
          <option value="all">Todos los tipos</option>
          <option value="mixta">Mixtas (2+ productos)</option>
          <option value="simple">Simples (1 producto)</option>
          <option value="vacia">Vacías</option>
        </select>
        
        <div className="filter-results">
          Mostrando {filteredCajas.length} de {cajas.length} cajas
        </div>
      </div>

      {/* Tabla */}
      {loading ? (
        <div className="boxes-loading">Cargando cajas...</div>
      ) : (
        <div className="boxes-table-container">
          <table className="boxes-table">
            <thead>
              <tr>
                <th>Código de Caja</th>
                <th>Ubicación</th>
                <th>Estatus</th>
                <th>Contenido</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredCajas.length === 0 ? (
                <tr>
                  <td colSpan={5} className="boxes-no-data">
                    No se encontraron cajas
                  </td>
                </tr>
              ) : (
                filteredCajas.map((caja) => (
                  <tr
                    key={caja.id_caja}
                    className={caja.es_mixta ? 'box-row-mixed' : ''}
                  >
                    <td className="box-codigo">
                      <strong>{caja.codigo_caja}</strong>
                      {caja.es_mixta && <span className="badge-mixta">MIXTA</span>}
                    </td>
                    <td>{caja.ubicacion_nombre}</td>
                    <td>
                      <span className={`status-badge status-${caja.estatus}`}>
                        {caja.estatus}
                      </span>
                    </td>
                    <td className="box-contenido">
                      {renderContenido(caja)}
                    </td>
                    <td>
                      <button
                        className="btn-edit"
                        onClick={() => handleEditClick(caja)}
                        title="Editar código de caja"
                      >
                        ✏️
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal de Edición */}
      {editModalOpen && cajaToEdit && (
        <div className="modal-overlay" onClick={() => !editLoading && setEditModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>✏️ Editar Código de Caja</h2>
              <button
                className="modal-close"
                onClick={() => setEditModalOpen(false)}
                disabled={editLoading}
              >
                ✕
              </button>
            </div>
            
            <div className="modal-body">
              <div className="modal-info">
                <p><strong>Ubicación:</strong> {cajaToEdit.ubicacion_nombre}</p>
                <p><strong>Estatus:</strong> {cajaToEdit.estatus}</p>
                <p><strong>Productos:</strong> {cajaToEdit.total_productos}</p>
              </div>
              
              <div className="form-group">
                <label htmlFor="codigo-caja">Código de Caja *</label>
                <Input
                  id="codigo-caja"
                  type="text"
                  value={newCodigo}
                  onChange={(e) => setNewCodigo(e.target.value)}
                  placeholder="Ingrese el nuevo código"
                  disabled={editLoading}
                />
                <small className="form-help">
                  ⚠️ Solo se puede editar el código. Ubicación y estatus se modifican desde Movimientos.
                </small>
              </div>
            </div>
            
            <div className="modal-footer">
              <Button
                variant="secondary"
                onClick={() => setEditModalOpen(false)}
                disabled={editLoading}
              >
                Cancelar
              </Button>
              <Button
                variant="primary"
                onClick={handleSaveEdit}
                disabled={editLoading || !newCodigo.trim()}
              >
                {editLoading ? 'Guardando...' : 'Guardar'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Contenido */}
      {contentModalOpen && cajaToView && (
        <div className="modal-overlay" onClick={() => setContentModalOpen(false)}>
          <div className="modal-content modal-content-large" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>📦 Contenido de la Caja: {cajaToView.codigo_caja}</h2>
              <button
                className="modal-close"
                onClick={() => setContentModalOpen(false)}
              >
                ✕
              </button>
            </div>
            
            <div className="modal-body">
              <div className="modal-info">
                <p><strong>Ubicación:</strong> {cajaToView.ubicacion_nombre}</p>
                <p><strong>Estatus:</strong> {cajaToView.estatus}</p>
                <p><strong>Total de productos:</strong> {cajaToView.total_productos}</p>
              </div>
              
              <div className="content-table-container">
                <table className="content-table">
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>Descripción</th>
                      <th>Cantidad</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cajaToView.productos.map((producto) => (
                      <tr key={producto.id_producto}>
                        <td><strong>{producto.sku}</strong></td>
                        <td>{producto.descripcion}</td>
                        <td className="cantidad">{producto.cantidad} pzs</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            
            <div className="modal-footer">
              <Button
                variant="primary"
                onClick={() => setContentModalOpen(false)}
              >
                Cerrar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

