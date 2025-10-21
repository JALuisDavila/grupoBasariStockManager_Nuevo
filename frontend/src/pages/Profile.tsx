import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import '../styles/Profile.css';
import '../styles/DashboardHome.css';

interface ProfileForm {
  nombre_completo: string;
}

export function Profile() {
  const navigate = useNavigate();
  const { authenticatedUser } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  
  const [formData, setFormData] = useState<ProfileForm>({
    nombre_completo: ''
  });
  const [profileImage, setProfileImage] = useState<string>('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  useEffect(() => {
    if (authenticatedUser) {
      setFormData({
        nombre_completo: authenticatedUser.nombre_completo || ''
      });
      // Usar imagen de perfil si existe, sino imagen por defecto
      setProfileImage(authenticatedUser.profile_image_url || '/src/assets/grupo_basari_logo.jpeg');
    }
  }, [authenticatedUser]);

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validar tipo de archivo
    if (!file.type.startsWith('image/')) {
      setError('Por favor selecciona un archivo de imagen válido');
      return;
    }

    // Validar tamaño (máximo 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setError('La imagen debe ser menor a 5MB');
      return;
    }

    setIsUploadingImage(true);
    setError('');

    try {
      // Crear preview local
      const reader = new FileReader();
      reader.onload = (e) => {
        setProfileImage(e.target?.result as string);
      };
      reader.readAsDataURL(file);

      // Aquí iría la lógica para subir la imagen al servidor
      // Por ahora simulamos un delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      setSuccess('Imagen actualizada correctamente');
    } catch (err: any) {
      setError(err?.message || 'Error al subir la imagen');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSave = async () => {
    setIsLoading(true);
    setError('');
    setSuccess('');

    try {
      // Aquí iría la lógica para actualizar el perfil
      // Por ahora simulamos un delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      setSuccess('Perfil actualizado correctamente');
      setIsEditing(false);
    } catch (err: any) {
      setError(err?.message || 'Error al actualizar el perfil');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    if (authenticatedUser) {
      setFormData({
        nombre_completo: authenticatedUser.nombre_completo || ''
      });
      setProfileImage(authenticatedUser.profile_image_url || '/src/assets/grupo_basari_logo.jpeg');
    }
    setIsEditing(false);
    setError('');
    setSuccess('');
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleString('es-MX', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return 'N/A';
    }
  };

  const getRoleDisplay = (rol: string) => {
    switch (rol?.toLowerCase()) {
      case 'admin':
        return 'Administrador';
      case 'manager':
        return 'Gerente';
      case 'empleado':
        return 'Empleado';
      default:
        return rol || 'Usuario';
    }
  };

  const getCountryDisplay = (pais: string) => {
    switch (pais?.toLowerCase()) {
      case 'mexico':
        return 'México 🇲🇽';
      case 'colombia':
        return 'Colombia 🇨🇴';
      default:
        return pais || 'N/A';
    }
  };

  const getStatusDisplay = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'online':
        return '🟢 En línea';
      case 'offline':
        return '🔴 Desconectado';
      case 'idle':
        return '🟡 Inactivo';
      default:
        return status || 'N/A';
    }
  };

  if (!authenticatedUser) {
    return (
      <div className="dashboard-content">
        <div className="profile-error">
          <h2>No hay usuario autenticado</h2>
          <p>Por favor, inicia sesión para acceder a tu perfil.</p>
          <Button onClick={() => navigate('/login')}>
            Ir al Login
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-content">
          <div className="dashboard-header">
            <h1 className="dashboard-title">Mi Perfil</h1>
            <p className="dashboard-subtitle">Gestiona tu información personal</p>
          </div>

          <div className="profile-container">
            {/* Información del perfil */}
            <div className="profile-card">
              <div className="profile-header">
                <div className="profile-avatar">
                  <img 
                    src={profileImage} 
                    alt="Avatar del usuario" 
                    className="profile-avatar-img"
                  />
                  {isEditing && (
                    <div className="profile-avatar-overlay">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="profile-image-input"
                        id="profile-image-upload"
                        disabled={isUploadingImage}
                      />
                      <label 
                        htmlFor="profile-image-upload" 
                        className="profile-image-label"
                      >
                        {isUploadingImage ? (
                          <span>📤 Subiendo...</span>
                        ) : (
                          <span>📷 Cambiar</span>
                        )}
                      </label>
                    </div>
                  )}
                </div>
                <div className="profile-header-info">
                  <h2 className="profile-name">
                    {authenticatedUser.nombre_completo || 'Usuario'}
                  </h2>
                  <p className="profile-role">
                    {getRoleDisplay(authenticatedUser.rol)}
                  </p>
                  <p className="profile-location">
                    {getCountryDisplay(authenticatedUser.pais)}
                  </p>
                </div>
                <div className="profile-header-actions">
                  {!isEditing ? (
                    <Button 
                      variant="secondary" 
                      onClick={() => setIsEditing(true)}
                    >
                      ✏️ Editar Perfil
                    </Button>
                  ) : (
                    <div className="profile-edit-actions">
                      <Button 
                        variant="secondary" 
                        onClick={handleCancel}
                        disabled={isLoading}
                      >
                        Cancelar
                      </Button>
                      <Button 
                        onClick={handleSave}
                        disabled={isLoading}
                      >
                        {isLoading ? 'Guardando...' : 'Guardar'}
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {/* Mensajes de estado */}
              {error && (
                <div className="profile-message profile-error-message">
                  {error}
                </div>
              )}
              
              {success && (
                <div className="profile-message profile-success-message">
                  {success}
                </div>
              )}

              {/* Información detallada */}
              <div className="profile-info">
                <div className="profile-info-section">
                  <h3 className="profile-section-title">Información Personal</h3>
                  
                  <div className="profile-form-grid">
                    <div className="profile-form-group">
                      <label className="profile-form-label">Nombre Completo</label>
                      {isEditing ? (
                        <Input
                          value={formData.nombre_completo}
                          onChange={(value) => handleInputChange('nombre_completo', value)}
                          placeholder="Ingresa tu nombre completo"
                        />
                      ) : (
                        <div className="profile-info-value">
                          {authenticatedUser.nombre_completo || 'N/A'}
                        </div>
                      )}
                    </div>

                    <div className="profile-form-group">
                      <label className="profile-form-label">Correo Electrónico</label>
                      <div className="profile-info-value profile-readonly">
                        {authenticatedUser.email || 'N/A'}
                        <span className="profile-readonly-badge">Solo lectura</span>
                      </div>
                    </div>

                    <div className="profile-form-group">
                      <label className="profile-form-label">Rol</label>
                      <div className="profile-info-value profile-readonly">
                        <span className={`profile-role-badge profile-role-${authenticatedUser.rol}`}>
                          {getRoleDisplay(authenticatedUser.rol)}
                        </span>
                        <span className="profile-readonly-badge">Solo lectura</span>
                      </div>
                    </div>

                    <div className="profile-form-group">
                      <label className="profile-form-label">País</label>
                      <div className="profile-info-value profile-readonly">
                        {getCountryDisplay(authenticatedUser.pais)}
                        <span className="profile-readonly-badge">Solo lectura</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="profile-info-section">
                  <h3 className="profile-section-title">Estado de Sesión</h3>
                  
                  <div className="profile-status-grid">
                    <div className="profile-status-item">
                      <label className="profile-status-label">Estado Actual</label>
                      <div className="profile-status-value">
                        {getStatusDisplay(authenticatedUser.estado_sesion)}
                      </div>
                    </div>

                    <div className="profile-status-item">
                      <label className="profile-status-label">Última Conexión</label>
                      <div className="profile-status-value">
                        {formatDate(authenticatedUser.ultima_conexion)}
                      </div>
                    </div>

                    <div className="profile-status-item">
                      <label className="profile-status-label">Proveedor de Autenticación</label>
                      <div className="profile-status-value">
                        {authenticatedUser.provider === 'google' ? '🔵 Google' : 
                         authenticatedUser.provider === 'microsoft' ? '🔷 Microsoft' : 
                         authenticatedUser.provider || 'N/A'}
                      </div>
                    </div>

                    <div className="profile-status-item">
                      <label className="profile-status-label">Miembro Desde</label>
                      <div className="profile-status-value">
                        {formatDate(authenticatedUser.created_at)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
    </div>
  );
}
