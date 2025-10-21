import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSignIn } from '@clerk/clerk-react';
import { Link } from '../components/Link';
import { useAuth } from '../hooks/useAuth';
import { registerUser } from '../api/auth.api';
import '../styles/Register.css';

export function Register() {
  const navigate = useNavigate();
  const { signIn } = useSignIn();
  const { setUser } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');

  /**
   * Manejar autenticación OAuth2
   */
  const handleOAuthSignIn = async (provider: 'oauth_google' | 'oauth_microsoft') => {
    if (!signIn) return;

    setIsLoading(true);
    setError('');

    try {
      // 1. Autenticar con Clerk OAuth2
      const result = await signIn.authenticateWithRedirect({
        strategy: provider,
        redirectUrl: '/sso-callback',
        redirectUrlComplete: '/register-complete',
      });

    } catch (err: any) {
      setError(err.message || 'Error al iniciar sesión');
      setIsLoading(false);
    }
  };

  /**
   * Manejar registro con Google
   */
  const handleGoogleSignIn = () => {
    handleOAuthSignIn('oauth_google');
  };

  /**
   * Manejar registro con Microsoft
   */
  const handleMicrosoftSignIn = () => {
    handleOAuthSignIn('oauth_microsoft');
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
                Usa tu cuenta de Google o Microsoft para continuar
              </p>
            </div>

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

            {/* Botones de autenticación externa */}
            <div className="register-external-auth">
              <div className="register-auth-buttons">
                <button 
                  type="button" 
                  className="register-auth-btn register-google-btn"
                  onClick={handleGoogleSignIn}
                  disabled={isLoading}
                >
                  <span className="register-auth-icon">🔍</span>
                  <span>{isLoading ? 'Conectando...' : 'Continuar con Google'}</span>
                </button>
                <button 
                  type="button" 
                  className="register-auth-btn register-microsoft-btn"
                  onClick={handleMicrosoftSignIn}
                  disabled={isLoading}
                >
                  <span className="register-auth-icon">🏢</span>
                  <span>{isLoading ? 'Conectando...' : 'Continuar con Microsoft'}</span>
                </button>
              </div>
            </div>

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
