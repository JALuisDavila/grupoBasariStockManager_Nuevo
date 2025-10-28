import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { canAccessAdminPanel, isAdminRegional } from '../utils/permissions';
import { 
  getPendingRequests, 
  approveUserRequest, 
  rejectUserRequest,
  getConfirmedUsers
} from '../api/auth.api';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Sidebar } from '../components/Sidebar';
import { Navbar } from '../components/Navbar';
import '../styles/AdminPanel.css';
import '../styles/DashboardHome.css';

interface PendingRequest {
  id: string;
  id_clerk_user: string;
  email: string;
  provider: string;
  status: string;
  created_at: string;
}

// Tipo para usuarios confirmados (del backend)
interface ConfirmedUser {
  id: string;
  solicitud_id: string;
  id_clerk_user: string;
  email: string;
  provider: string;
  nombre_completo: string;
  rol: 'admin_global' | 'admin_regional' | 'gestor_inventario' | 'configurador_catalogo' | 'aprobador_movimientos' | 'analista_reporte' | 'visualizador_externo'; // Roles del sistema
  pais: 'mexico' | 'colombia';
  profile_image_url: string | null;
  created_at: string;
  created_by: string;
  is_active: boolean;
  estado_sesion: 'online' | 'offline' | 'idle';
  ultima_conexion: string;
  tiempo_activo: string;
  acceso_finanzas: boolean;
}

interface ApprovalForm {
  nombre_completo: string;
  rol: 'admin_global' | 'admin_regional' | 'gestor_inventario' | 'configurador_catalogo' | 'aprobador_movimientos' | 'analista_reporte' | 'visualizador_externo';
  pais: 'mexico' | 'colombia';
  password: string;
  confirmPassword: string;
  acceso_finanzas: boolean;
}

export function AdminPanel() {
  const navigate = useNavigate();
  const { authenticatedUser } = useAuth();

  const [requests, setRequests] = useState<PendingRequest[]>([]);
  const [confirmedUsers, setConfirmedUsers] = useState<ConfirmedUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'pending' | 'confirmed'>('pending');
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  
  // Estado para el modal de aprobación
  const [selectedRequest, setSelectedRequest] = useState<PendingRequest | null>(null);
  const [approvalForm, setApprovalForm] = useState<ApprovalForm>({
    nombre_completo: '',
    rol: 'gestor_inventario',
    pais: 'mexico',
    password: '',
    confirmPassword: '',
    acceso_finanzas: false
  });
  const [isApproving, setIsApproving] = useState(false);
  
  // Estado para el modal de edición
  const [selectedUser, setSelectedUser] = useState<ConfirmedUser | null>(null);
  const [editForm, setEditForm] = useState({
    rol: 'gestor_inventario' as 'admin_global' | 'admin_regional' | 'gestor_inventario' | 'configurador_catalogo' | 'aprobador_movimientos' | 'analista_reporte' | 'visualizador_externo',
    pais: 'mexico' as 'mexico' | 'colombia',
    acceso_finanzas: false
  });
  const [isEditing, setIsEditing] = useState(false);

  // Verificar que el usuario sea admin
  useEffect(() => {
    // Esperar a que el contexto termine de cargar el usuario desde localStorage
    const timer = setTimeout(() => {
      setIsCheckingAuth(false);
      
      // Si después del delay no hay usuario autenticado, redirigir
      if (!authenticatedUser) {
        navigate('/login');
        return;
      }

      // Verificar rol de admin usando el sistema de permisos
      if (!canAccessAdminPanel(authenticatedUser.rol)) {
        navigate('/dashboard');
        return;
      }
    }, 100); // Esperar 100ms para que el contexto cargue el usuario

    return () => clearTimeout(timer);
  }, [authenticatedUser, navigate]);

  // Cargar datos según la pestaña activa
  useEffect(() => {
    if (authenticatedUser?.email) {
      if (activeTab === 'pending') {
        loadPendingRequests();
      } else {
        loadConfirmedUsers();
      }
    }
  }, [authenticatedUser, activeTab]);

  const loadPendingRequests = async () => {
    if (!authenticatedUser?.email) return;

    try {
      setIsLoading(true);
      setError('');
      const result = await getPendingRequests(authenticatedUser.email);

      if (result.success && result.data) {
        setRequests(result.data);
      } else {
        setError(result.message || 'Error al cargar solicitudes');
      }
    } catch (err: any) {
      setError(err?.message || 'Error de conexión');
    } finally {
      setIsLoading(false);
    }
  };

  const loadConfirmedUsers = async () => {
    if (!authenticatedUser?.email) return;

    try {
      setIsLoading(true);
      setError('');
      const result = await getConfirmedUsers(authenticatedUser.email);

      if (result.success && result.data) {
        setConfirmedUsers(result.data as any);
      } else {
        setError(result.message || 'Error al cargar usuarios confirmados');
      }
    } catch (err: any) {
      setError(err?.message || 'Error de conexión');
    } finally {
      setIsLoading(false);
    }
  };

  const handleApproveClick = (request: PendingRequest) => {
    setSelectedRequest(request);
    
    // Si es admin_regional, auto-asignar su país
    let defaultPais: 'mexico' | 'colombia' = 'mexico';
    if (authenticatedUser && isAdminRegional(authenticatedUser.rol)) {
      // authenticatedUser.pais es UserCountry que es equivalente a 'mexico' | 'colombia'
      defaultPais = authenticatedUser.pais as 'mexico' | 'colombia';
    }
    
    setApprovalForm({
      nombre_completo: '',
      rol: 'gestor_inventario',
      pais: defaultPais,
      password: '',
      confirmPassword: '',
      acceso_finanzas: false
    });
  };

  const handleApproveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedRequest || !authenticatedUser?.email) return;

    // Validar contraseñas
    if (approvalForm.password !== approvalForm.confirmPassword) {
      alert('Las contraseñas no coinciden');
      return;
    }

    if (approvalForm.password.length < 8) {
      alert('La contraseña debe tener al menos 8 caracteres');
      return;
    }

    try {
      setIsApproving(true);

      const result = await approveUserRequest({
        solicitud_id: selectedRequest.id,
        nombre_completo: approvalForm.nombre_completo,
        rol: approvalForm.rol,
        pais: approvalForm.pais,
        password: approvalForm.password,
        acceso_finanzas: approvalForm.acceso_finanzas,
        adminEmail: authenticatedUser.email
      });

      if (result.success) {
        alert('¡Usuario aprobado exitosamente!');
        setSelectedRequest(null);
        loadPendingRequests(); // Recargar lista
      } else {
        alert(result.message || 'Error al aprobar usuario');
      }

    } catch (err: any) {
      alert(err?.message || 'Error de conexión');
    } finally {
      setIsApproving(false);
    }
  };

  const handleReject = async (requestId: string) => {
    if (!authenticatedUser?.email) return;

    const reason = prompt('Razón del rechazo (opcional):');
    if (reason === null) return; // Usuario canceló

    try {
      const result = await rejectUserRequest(
        requestId, 
        reason || 'No especificado',
        authenticatedUser.email
      );

      if (result.success) {
        alert('Solicitud rechazada');
        loadPendingRequests(); // Recargar lista
      } else {
        alert(result.message || 'Error al rechazar');
      }
    } catch (err: any) {
      alert(err?.message || 'Error de conexión');
    }
  };

  // ==========================================
  // FUNCIONES PARA EDITAR USUARIOS
  // ==========================================

  const handleEditClick = (user: ConfirmedUser) => {
    setSelectedUser(user);
    setEditForm({
      rol: user.rol,
      pais: user.pais,
      acceso_finanzas: user.acceso_finanzas
    });
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedUser || !authenticatedUser?.email) return;

    // Bloquear edición de su propio rol (pero sí puede editar acceso_finanzas)
    // Nota: authenticatedUser.rol puede tener valores como 'admin_global' que no coinciden con los roles simples del backend
    const userIsSelf = selectedUser.id === authenticatedUser.id;
    if (userIsSelf) {
      alert('⚠️ Estás editando tu propio perfil. El rol se mantendrá sin cambios por seguridad.');
    }

    try {
      setIsEditing(true);

      // Aquí llamaremos a la API para actualizar el usuario
      const response = await fetch('http://localhost:5000/api/admin/update-user', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: selectedUser.id,
          rol: editForm.rol,
          pais: editForm.pais,
          acceso_finanzas: editForm.acceso_finanzas,
          adminEmail: authenticatedUser.email
        })
      });

      const result = await response.json();

      if (result.success) {
        alert('¡Usuario actualizado exitosamente!');
        setSelectedUser(null);
        loadConfirmedUsers(); // Recargar lista
      } else {
        alert(result.message || 'Error al actualizar usuario');
      }
    } catch (err: any) {
      alert(err?.message || 'Error de conexión');
    } finally {
      setIsEditing(false);
    }
  };

  if (isCheckingAuth) {
    return null;
  }

  if (!authenticatedUser || !canAccessAdminPanel(authenticatedUser.rol)) {
    return null;
  }

  return (
    <div className="dashboard-layout">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      
      <div className="dashboard-main">
        <Navbar 
          isSidebarOpen={sidebarOpen} 
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} 
        />
        
        <div className="dashboard-content">
          <div className="dashboard-header">
            <h1 className="dashboard-title">Panel de Administración</h1>
            <p className="dashboard-subtitle">Gestiona usuarios y solicitudes de acceso</p>
          </div>

          {/* Pestañas */}
          <div className="admin-tabs">
            <button
              className={`tab-button ${activeTab === 'pending' ? 'active' : ''}`}
              onClick={() => setActiveTab('pending')}
            >
              📋 Solicitudes Pendientes
            </button>
            <button
              className={`tab-button ${activeTab === 'confirmed' ? 'active' : ''}`}
              onClick={() => setActiveTab('confirmed')}
            >
              👥 Usuarios Confirmados
            </button>
          </div>

          <div className="admin-section">
            <div className="section-header">
              <h2 className="section-title">
                {activeTab === 'pending' ? 'Solicitudes Pendientes' : 'Usuarios Confirmados'}
              </h2>
              <Button 
                variant="secondary" 
                onClick={activeTab === 'pending' ? loadPendingRequests : loadConfirmedUsers} 
                disabled={isLoading}
              >
                {isLoading ? 'Cargando...' : 'Actualizar'}
              </Button>
            </div>

            {error && <div className="error-message">{error}</div>}

            {isLoading ? (
              <div className="loading-state">
                <p>Cargando...</p>
              </div>
            ) : activeTab === 'pending' ? (
              requests.length === 0 ? (
                <div className="empty-state">
                  <p>No hay solicitudes pendientes en este momento.</p>
                </div>
              ) : (
                <div className="requests-grid">
                  {requests.map((request) => (
                    <div key={request.id} className="request-card">
                      <div className="request-info">
                        <h3 className="request-email">{request.email}</h3>
                        <p className="request-detail">
                          <span className="detail-label">Proveedor:</span> 
                          <span className="detail-value">{request.provider}</span>
                        </p>
                        <p className="request-detail">
                          <span className="detail-label">Fecha:</span> 
                          <span className="detail-value">{new Date(request.created_at).toLocaleDateString()}</span>
                        </p>
                      </div>
                      <div className="request-actions">
                        <Button 
                          variant="primary" 
                          onClick={() => handleApproveClick(request)}
                          className="action-btn approve-btn"
                        >
                          Aprobar
                        </Button>
                        <Button 
                          variant="secondary" 
                          onClick={() => handleReject(request.id)}
                          className="action-btn reject-btn"
                        >
                          Rechazar
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : (
              confirmedUsers.length === 0 ? (
                <div className="empty-state">
                  <p>No hay usuarios confirmados en este momento.</p>
                </div>
              ) : (
                <div className="users-grid">
                  {confirmedUsers.map((user) => (
                    <div key={user.id} className="user-card">
                      <div className="user-header">
                        <div className="user-status-indicator">
                          <div className={`status-dot status-${user.estado_sesion || 'offline'}`}></div>
                          <span className="user-status-text">{user.estado_sesion || 'offline'}</span>
                        </div>
                      </div>
                      <div className="user-info">
                        <h3 className="user-name">{user.nombre_completo}</h3>
                        <p className="user-detail">
                          <span className="detail-label">Email:</span> 
                          <span className="detail-value">{user.email}</span>
                        </p>
                        <p className="user-detail">
                          <span className="detail-label">Rol:</span> 
                          <span className={`detail-value role-badge role-${user.rol}`}>{user.rol}</span>
                        </p>
                        <p className="user-detail">
                          <span className="detail-label">País:</span> 
                          <span className="detail-value">{user.pais}</span>
                        </p>
                        <p className="user-detail">
                          <span className="detail-label">Estado:</span> 
                          <span className={`detail-value status-badge status-${user.estado_sesion}`}>{user.estado_sesion}</span>
                        </p>
                        <p className="user-detail">
                          <span className="detail-label">Última conexión:</span> 
                          <span className="detail-value">{new Date(user.ultima_conexion).toLocaleString()}</span>
                        </p>
                        <p className="user-detail">
                          <span className="detail-label">Acceso Finanzas:</span> 
                          <span className={`detail-value ${user.acceso_finanzas ? '✅ SÍ' : '❌ NO'}`}>
                            {user.acceso_finanzas ? '✅ SÍ' : '❌ NO'}
                          </span>
                        </p>
                      </div>
                      <div className="user-actions">
                        <Button 
                          variant="primary" 
                          onClick={() => handleEditClick(user)}
                          className="action-btn"
                        >
                          ✏️ Editar
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        </div>
      </div>

      {/* Modal de Aprobación */}
      {selectedRequest && (
        <div className="modal-overlay" onClick={() => setSelectedRequest(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Aprobar Usuario</h3>
              <button 
                className="modal-close" 
                onClick={() => setSelectedRequest(null)}
              >
                ×
              </button>
            </div>

            <div className="modal-body">
              <p className="modal-info">
                <strong>Email:</strong> {selectedRequest.email}
              </p>

              <form onSubmit={handleApproveSubmit} className="approval-form">
                <Input
                  label="Nombre Completo"
                  type="text"
                  value={approvalForm.nombre_completo}
                  onChange={(value) => 
                    setApprovalForm(prev => ({ ...prev, nombre_completo: value }))
                  }
                  required
                  placeholder="Ej: Juan Pérez García"
                />

                <div className="form-row">
                  <div className="form-group">
                    <label>Rol</label>
                    <select
                      value={approvalForm.rol}
                      onChange={(e) => 
                        setApprovalForm(prev => ({ 
                          ...prev, 
                          rol: e.target.value as typeof approvalForm.rol
                        }))
                      }
                      className="select-input"
                    >
                      <option value="gestor_inventario">Gestor de Inventario</option>
                      <option value="configurador_catalogo">Configurador de Catálogo</option>
                      <option value="aprobador_movimientos">Aprobador de Movimientos</option>
                      <option value="analista_reporte">Analista de Reportes</option>
                      <option value="visualizador_externo">Visualizador Externo</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>País</label>
                    <select
                      value={approvalForm.pais}
                      onChange={(e) => 
                        setApprovalForm(prev => ({ 
                          ...prev, 
                          pais: e.target.value as 'mexico' | 'colombia' 
                        }))
                      }
                      className="select-input"
                      disabled={authenticatedUser && isAdminRegional(authenticatedUser.rol)}
                    >
                      <option value="mexico">México</option>
                      <option value="colombia">Colombia</option>
                    </select>
                    {authenticatedUser && isAdminRegional(authenticatedUser.rol) && (
                      <p style={{ fontSize: '0.85em', color: '#3b82f6', marginTop: '5px' }}>
                        ℹ️ Solo puedes aprobar usuarios de {authenticatedUser.pais === 'mexico' ? 'México' : 'Colombia'}
                      </p>
                    )}
                  </div>
                </div>

                <Input
                  label="Contraseña"
                  type="password"
                  value={approvalForm.password}
                  onChange={(value) => 
                    setApprovalForm(prev => ({ ...prev, password: value }))
                  }
                  required
                  placeholder="Mínimo 8 caracteres"
                />

                <Input
                  label="Confirmar Contraseña"
                  type="password"
                  value={approvalForm.confirmPassword}
                  onChange={(value) => 
                    setApprovalForm(prev => ({ ...prev, confirmPassword: value }))
                  }
                  required
                  placeholder="Repetir contraseña"
                />

                <div className="form-checkbox-group">
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={approvalForm.acceso_finanzas}
                      onChange={(e) => 
                        setApprovalForm(prev => ({ ...prev, acceso_finanzas: e.target.checked }))
                      }
                      style={{ cursor: 'pointer' }}
                    />
                    <span>💼 Permitir acceso al módulo de Finanzas</span>
                  </label>
                  <p style={{ fontSize: '0.85em', color: '#666', marginTop: '5px', marginLeft: '26px' }}>
                    El usuario podrá ver y usar el menú de Finanzas independientemente de su rol
                  </p>
                </div>

                <div className="modal-actions">
                  <Button 
                    type="button" 
                    variant="secondary" 
                    onClick={() => setSelectedRequest(null)}
                    disabled={isApproving}
                  >
                    Cancelar
                  </Button>
                  <Button 
                    type="submit" 
                    variant="primary"
                    disabled={isApproving}
                  >
                    {isApproving ? 'Aprobando...' : 'Aprobar Usuario'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Edición de Usuario */}
      {selectedUser && (
        <div className="modal-overlay" onClick={() => setSelectedUser(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Editar Usuario</h3>
              <button 
                className="modal-close" 
                onClick={() => setSelectedUser(null)}
              >
                ×
              </button>
            </div>

            <div className="modal-body">
              <p className="modal-info">
                <strong>Usuario:</strong> {selectedUser.nombre_completo}<br />
                <strong>Email:</strong> {selectedUser.email}
              </p>

              {selectedUser.id === authenticatedUser?.id && (
                <div style={{ 
                  padding: '15px', 
                  background: '#fef3c7', 
                  border: '1px solid #fbbf24', 
                  borderRadius: '8px',
                  color: '#92400e',
                  marginBottom: '20px'
                }}>
                  ⚠️ Estás editando tu propio perfil. No podrás cambiar tu propio rol.
                </div>
              )}

              <form onSubmit={handleEditSubmit} className="approval-form">
                <div className="form-row">
                  <div className="form-group">
                    <label>Rol</label>
                    <select
                      value={editForm.rol}
                      onChange={(e) => 
                        setEditForm(prev => ({ 
                          ...prev, 
                          rol: e.target.value as typeof editForm.rol
                        }))
                      }
                      className="select-input"
                      disabled={selectedUser.id === authenticatedUser?.id}
                    >
                      <option value="gestor_inventario">Gestor de Inventario</option>
                      <option value="configurador_catalogo">Configurador de Catálogo</option>
                      <option value="aprobador_movimientos">Aprobador de Movimientos</option>
                      <option value="analista_reporte">Analista de Reportes</option>
                      <option value="visualizador_externo">Visualizador Externo</option>
                    </select>
                    {selectedUser.id === authenticatedUser?.id && (
                      <p style={{ fontSize: '0.85em', color: '#f59e0b', marginTop: '5px' }}>
                        No puedes cambiar tu propio rol
                      </p>
                    )}
                  </div>

                  <div className="form-group">
                    <label>País</label>
                    <select
                      value={editForm.pais}
                      onChange={(e) => 
                        setEditForm(prev => ({ 
                          ...prev, 
                          pais: e.target.value as 'mexico' | 'colombia' 
                        }))
                      }
                      className="select-input"
                    >
                      <option value="mexico">México</option>
                      <option value="colombia">Colombia</option>
                    </select>
                  </div>
                </div>

                <div className="form-checkbox-group">
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={editForm.acceso_finanzas}
                      onChange={(e) => 
                        setEditForm(prev => ({ ...prev, acceso_finanzas: e.target.checked }))
                      }
                      style={{ cursor: 'pointer' }}
                    />
                    <span>💼 Permitir acceso al módulo de Finanzas</span>
                  </label>
                  <p style={{ fontSize: '0.85em', color: '#666', marginTop: '5px', marginLeft: '26px' }}>
                    El usuario podrá ver y usar el menú de Finanzas independientemente de su rol
                  </p>
                </div>

                <div className="modal-actions">
                  <Button 
                    type="button" 
                    variant="secondary" 
                    onClick={() => setSelectedUser(null)}
                    disabled={isEditing}
                  >
                    Cancelar
                  </Button>
                  <Button 
                    type="submit" 
                    variant="primary"
                    disabled={isEditing}
                  >
                    {isEditing ? 'Guardando...' : 'Guardar Cambios'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

