import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { updateProfile, uploadAvatar } from '../api/user.api';
import '../styles/Profile.css';
import '../styles/DashboardHome.css';

interface ProfileForm {
  nombre_completo: string;
}

export function Profile() {
  const navigate = useNavigate();
  const { authenticatedUser, setAuthenticatedUser } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  
  const [formData, setFormData] = useState<ProfileForm>({
    nombre_completo: ''
  });
  const [profileImage, setProfileImage] = useState<string>('');
  const [newAvatarUrl, setNewAvatarUrl] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  useEffect(() => {
    if (authenticatedUser) {
      setFormData({
        nombre_completo: authenticatedUser.nombre_completo || ''
      });
      // Usar imagen de perfil si existe y no está vacía, sino imagen por defecto
      const avatarUrl = authenticatedUser.avatar_url;
      console.log('🔍 [DEBUG] Avatar URL desde contexto:', avatarUrl);
      console.log('🔍 [DEBUG] Tipo:', typeof avatarUrl);
      console.log('🔍 [DEBUG] Es null?', avatarUrl === null);
      console.log('🔍 [DEBUG] Es undefined?', avatarUrl === undefined);
      
      if (avatarUrl && avatarUrl !== 'null' && avatarUrl.trim() !== '') {
        setProfileImage(avatarUrl);
      } else {
        setProfileImage('/src/assets/grupo_basari_logo.jpeg');
      }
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
    if (!file || !authenticatedUser) return;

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

      // Subir imagen al servidor
      const uploadResponse = await uploadAvatar(file, authenticatedUser.id);
      
      console.log('🔍 [DEBUG] Respuesta de uploadAvatar:', uploadResponse);
      
      if (uploadResponse.success && uploadResponse.data?.url) {
        const avatarUrl = uploadResponse.data.url;
        console.log('✅ [DEBUG] Imagen subida correctamente. URL:', avatarUrl);
        
        // Actualizar la imagen localmente
        setProfileImage(avatarUrl);
        setNewAvatarUrl(avatarUrl);
        
        // Actualizar inmediatamente en la BD
        console.log('🔍 [DEBUG] Actualizando perfil en BD con avatar_url:', avatarUrl);
        const updateResponse = await updateProfile({
          avatar_url: avatarUrl
        }, authenticatedUser.id);
        
        console.log('🔍 [DEBUG] Respuesta de updateProfile:', updateResponse);
        
        if (updateResponse.success && updateResponse.data) {
          // Actualizar el contexto con los nuevos datos
          setAuthenticatedUser(updateResponse.data);
          console.log('✅ [DEBUG] Perfil actualizado en BD y contexto');
          setSuccess('Imagen actualizada correctamente');
        } else {
          console.error('❌ [DEBUG] Error al actualizar perfil:', updateResponse.message);
          setError(updateResponse.message || 'Error al guardar la imagen en tu perfil');
        }
      } else {
        console.error('❌ [DEBUG] Error al subir imagen:', uploadResponse.message);
        setError(uploadResponse.message || 'Error al subir la imagen');
      }
    } catch (err) {
      const error = err as Error;
      setError(error?.message || 'Error al subir la imagen');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSave = async () => {
    if (!authenticatedUser) return;
    
    setIsLoading(true);
    setError('');
    setSuccess('');

    try {
      console.log('🔍 [DEBUG] Guardando perfil...');
      console.log('🔍 [DEBUG] formData.nombre_completo:', formData.nombre_completo);
      console.log('🔍 [DEBUG] newAvatarUrl (ya subido):', newAvatarUrl);

      // Si solo hay cambio de nombre, actualizar solo eso
      // Si hay cambio de nombre Y ya se subió una imagen, actualizar ambos
      const updateData: { nombre_completo: string; avatar_url?: string } = {
        nombre_completo: formData.nombre_completo
      };
      
      // Si ya hay una nueva imagen subida, incluirla
      if (newAvatarUrl) {
        updateData.avatar_url = newAvatarUrl;
      }

      // Actualizar perfil en el servidor
      const response = await updateProfile(updateData, authenticatedUser.id);
      
      console.log('🔍 [DEBUG] Respuesta del servidor:', response);

      if (response.success && response.data) {
        console.log('✅ [DEBUG] Actualizando contexto con:', response.data);
        
        // Actualizar el contexto de autenticación con los nuevos datos
        setAuthenticatedUser(response.data);
        
        setSuccess('Perfil actualizado correctamente');
        setIsEditing(false);
        setNewAvatarUrl(null);
      } else {
        setError(response.message || 'Error al actualizar el perfil');
      }
    } catch (err) {
      const error = err as Error;
      console.error('❌ [DEBUG] Error al guardar:', err);
      setError(error?.message || 'Error al actualizar el perfil');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    if (authenticatedUser) {
      setFormData({
        nombre_completo: authenticatedUser.nombre_completo || ''
      });
      const avatarUrl = authenticatedUser.avatar_url;
      if (avatarUrl && avatarUrl.trim() !== '') {
        setProfileImage(avatarUrl);
      } else {
        setProfileImage('/src/assets/grupo_basari_logo.jpeg');
      }
      setNewAvatarUrl(null);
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
                    src={profileImage || '/src/assets/grupo_basari_logo.jpeg'} 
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
