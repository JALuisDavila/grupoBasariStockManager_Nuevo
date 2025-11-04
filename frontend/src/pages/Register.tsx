import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link } from '../components/Link';
import { registerUser } from '../api/auth.api';
import '../styles/Register.css';

export function Register() {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  
  // Estados del formulario
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [email, setEmail] = useState('');

  /**
   * Determinar provider automáticamente según dominio
   */
  const getProviderFromEmail = (email: string): 'google' | 'microsoft' => {
    const domain = email.toLowerCase().split('@')[1];
    
    if (domain === 'gmail.com') {
      return 'google';
    }
    
    if (domain === 'hotmail.com' || domain === 'outlook.com' || domain === 'live.com' || domain === 'basariworld.com') {
      return 'microsoft';
    }
    
    // Por defecto: google
    return 'google';
  };

  /**
   * Manejar envío del formulario
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setIsLoading(true);

    try {
      // Validaciones
      if (!nombreCompleto || !email) {
        throw new Error('Todos los campos son requeridos');
      }

      // Validar longitud del nombre
      if (nombreCompleto.trim().length < 3) {
        throw new Error('El nombre completo debe tener al menos 3 caracteres');
      }

      // Validar formato de email
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        throw new Error('Formato de email inválido');
      }

      // Determinar provider automáticamente
      const provider = getProviderFromEmail(email);

      // Generar UUID aleatorio para id_clerk_user
      const randomUUID = crypto.randomUUID();

      // Registrar usuario (SIN contraseña - se genera al aprobar)
      const response = await registerUser(randomUUID, nombreCompleto, email, provider);

      if (response.success) {
        setSuccess('¡Solicitud enviada! Espera la aprobación de un administrador.');
        
        // Redirigir a waiting-approval después de 2 segundos
        setTimeout(() => {
          navigate('/waiting-approval');
        }, 2000);
      } else {
        throw new Error(response.message || 'Error al crear la solicitud');
      }

    } catch (err) {
      const error = err as Error;
      setError(error.message || 'Error al procesar el registro');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="register-container">
      {/* Panel lateral izquierdo con branding */}
      <div className="register-brand-panel">
        {/* Elementos decorativos de fondo */}
        <div className="brand-decoration">
          <div className="brand-decoration-circle-1"></div>
          <div className="brand-decoration-circle-2"></div>
        </div>
        
        {/* Contenido del panel */}
        <div className="brand-content">
          {/* Logo/Icono */}
          <div className="brand-logo">
            <img 
              src="/src/assets/grupo_basari_logo.jpeg" 
              alt="Grupo Basari Logo" 
              className="brand-logo-img"
            />
          </div>
          
          <h1 className="brand-title">
            Únete a Grupo Basari
          </h1>
          
          <p className="brand-subtitle">
            Crea tu cuenta y comienza a gestionar tu inventario
          </p>
          
          <div className="brand-features">
            <div className="brand-feature-item">
              <div className="brand-feature-bullet"></div>
              <span>Acceso completo al sistema</span>
            </div>
            <div className="brand-feature-item">
              <div className="brand-feature-bullet"></div>
              <span>Gestión profesional de inventario</span>
            </div>
            <div className="brand-feature-item">
              <div className="brand-feature-bullet"></div>
              <span>Soporte técnico especializado</span>
            </div>
          </div>
        </div>
      </div>

      {/* Panel derecho con formulario */}
      <div className="register-form-panel">
        <div className="register-form-wrapper">
          {/* Logo móvil */}
          <div className="register-mobile-logo">
            <div className="mobile-logo-icon">
              <img 
                src="/src/assets/grupo_basari_logo.jpeg" 
                alt="Grupo Basari Logo" 
                className="mobile-logo-img"
              />
            </div>
            <h2 className="mobile-brand-title">Grupo Basari</h2>
          </div>

          {/* Tarjeta del formulario */}
          <div className="register-card">
            {/* Encabezado */}
            <div className="register-header">
              <h2 className="register-title">
                Crear Cuenta
              </h2>
              <p className="register-description">
                Ingresa tu email y contraseña para solicitar acceso
              </p>
            </div>

            {/* Mensaje de éxito */}
            {success && (
              <div style={{ 
                padding: '12px', 
                marginBottom: '20px', 
                backgroundColor: '#e8f5e9', 
                border: '1px solid #81c784',
                borderRadius: '8px',
                color: '#2e7d32'
              }}>
                {success}
              </div>
            )}

            {/* Mensaje de error */}
            {error && (
              <div style={{ 
                padding: '12px', 
                marginBottom: '20px', 
                backgroundColor: '#fee', 
                border: '1px solid #fcc',
                borderRadius: '8px',
                color: '#c33'
              }}>
                {error}
              </div>
            )}

            {/* Formulario de registro */}
            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: '20px' }}>
                <label 
                  htmlFor="nombreCompleto" 
                  style={{ 
                    display: 'block', 
                    marginBottom: '8px', 
                    fontWeight: '500',
                    color: 'var(--text-primary)'
                  }}
                >
                  Nombre Completo
                </label>
                <input
                  id="nombreCompleto"
                  type="text"
                  value={nombreCompleto}
                  onChange={(e) => setNombreCompleto(e.target.value)}
                  placeholder="Juan Pérez García"
                  disabled={isLoading}
                  style={{
                    width: '100%',
                    padding: '12px',
                    fontSize: '16px',
                    border: '2px solid #ddd',
                    borderRadius: '8px',
                    backgroundColor: '#fff',
                    color: '#333',
                    transition: 'border-color 0.3s',
                    boxSizing: 'border-box'
                  }}
                  required
                />
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label 
                  htmlFor="email" 
                  style={{ 
                    display: 'block', 
                    marginBottom: '8px', 
                    fontWeight: '500',
                    color: 'var(--text-primary)'
                  }}
                >
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu-email@ejemplo.com"
                  disabled={isLoading}
                  style={{
                    width: '100%',
                    padding: '12px',
                    fontSize: '16px',
                    border: '2px solid #ddd',
                    borderRadius: '8px',
                    backgroundColor: '#fff',
                    color: '#333',
                    transition: 'border-color 0.3s',
                    boxSizing: 'border-box'
                  }}
                  required
                />
              </div>

              <div style={{ 
                padding: '15px', 
                background: '#e0f2fe', 
                border: '1px solid #0ea5e9', 
                borderRadius: '8px',
                color: '#075985',
                marginBottom: '24px',
                fontSize: '14px'
              }}>
                <strong>🔐 Sobre tu contraseña:</strong><br />
                No necesitas crear una contraseña ahora. El administrador generará una contraseña segura cuando apruebe tu solicitud y te la enviará por email.
              </div>

              <button
                type="submit"
                disabled={isLoading}
                style={{
                  width: '100%',
                  padding: '14px',
                  fontSize: '16px',
                  fontWeight: '600',
                  color: '#fff',
                  backgroundColor: isLoading ? '#999' : 'var(--primary-color)',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: isLoading ? 'not-allowed' : 'pointer',
                  transition: 'all 0.3s',
                  marginBottom: '20px'
                }}
              >
                {isLoading ? 'Procesando...' : 'Solicitar Acceso'}
              </button>
            </form>

            {/* Login */}
            <div className="register-login-section">
              <span className="register-login-text">¿Ya tienes una cuenta? </span>
              <Link 
                texto="Inicia sesión aquí" 
                onClick={() => navigate('/login')}
              />
            </div>
          </div>

          {/* Footer */}
          <p className="register-footer">
            © 2025 Grupo Basari de Ámericas. Todos los derechos reservados.
          </p>
        </div>
      </div>
    </div>
  );
}
