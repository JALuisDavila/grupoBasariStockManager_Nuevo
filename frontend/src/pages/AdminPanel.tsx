import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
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

interface ConfirmedUser {
  id: string;
  solicitud_id: string;
  id_clerk_user: string;
  email: string;
  provider: string;
  nombre_completo: string;
  rol: 'admin' | 'manager' | 'empleado';
  pais: 'mexico' | 'colombia';
  created_at: string;
  created_by: string;
  is_active: boolean;
  estado_sesion: 'online' | 'offline' | 'idle';
  ultima_conexion: string;
  tiempo_activo: string;
}

interface ApprovalForm {
  nombre_completo: string;
  rol: 'admin' | 'manager' | 'empleado';
  pais: 'mexico' | 'colombia';
  password: string;
  confirmPassword: string;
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
  
  // Estado para el modal de aprobación
  const [selectedRequest, setSelectedRequest] = useState<PendingRequest | null>(null);
  const [approvalForm, setApprovalForm] = useState<ApprovalForm>({
    nombre_completo: '',
    rol: 'empleado',
    pais: 'mexico',
    password: '',
    confirmPassword: ''
  });
  const [isApproving, setIsApproving] = useState(false);

  // Verificar que el usuario sea admin
  useEffect(() => {
    if (!authenticatedUser) {
      navigate('/login');
      return;
    }

    // Verificar rol de admin (ignorando mayúsculas/minúsculas y espacios)
    const userRole = authenticatedUser.rol?.toLowerCase().trim();
    if (userRole !== 'admin' && userRole !== 'administrador') {
      navigate('/dashboard');
      return;
    }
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
        setConfirmedUsers(result.data);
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
    setApprovalForm({
      nombre_completo: '',
      rol: 'empleado',
      pais: 'mexico',
      password: '',
      confirmPassword: ''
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

  if (!authenticatedUser || authenticatedUser.rol !== 'admin') {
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
                          rol: e.target.value as 'admin' | 'manager' | 'empleado' 
                        }))
                      }
                      className="select-input"
                    >
                      <option value="empleado">Empleado</option>
                      <option value="manager">Manager</option>
                      <option value="admin">Admin</option>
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
                    >
                      <option value="mexico">México</option>
                      <option value="colombia">Colombia</option>
                    </select>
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
    </div>
  );
}

