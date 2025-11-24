import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { Link } from '../components/Link';
import { useValidation } from '../hooks/useValidation';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../contexts/themeContext';
import { loginUser } from '../api/auth.api';
import { supabase } from '../config/supabase';
import { getOrCreateConfigUsuario } from '../api/config.api';
import type { LoginForm } from '../types/auth';
import '../styles/Login.css';
import logoGrupoBasari from '../assets/grupo_basari_logo.jpeg';

export function Login() {
  const navigate = useNavigate();
  const { setAuthenticatedUser } = useAuth();
  const { setThemeFromDB } = useTheme();
  const [formData, setFormData] = useState<LoginForm>({ email: '', password: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>('');

  const { errors, validateForm, clearFieldError } = useValidation();

  const validationRules = {
    email: {
      required: true,
      pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    },
    password: {
      required: true,
      minLength: 6
    }
  };

  const handleInputChange = (field: keyof LoginForm) => (value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    clearFieldError(field);
    setErrorMessage('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm(formData, validationRules)) return;

    setIsLoading(true);
    setErrorMessage('');

    try {
      const result = await loginUser(formData.email, formData.password);

      if (result.success && result.data) {
        const usuario = result.data.usuario;
        const session = (result.data as any).session;
        
        setAuthenticatedUser({
          id: usuario.id,
          solicitud_id: usuario.solicitud_id,
          id_auth: usuario.id_auth,
          email: usuario.email,
          provider: usuario.provider as 'google' | 'microsoft' | 'github' | 'desconocido',
          nombre_completo: usuario.nombre_completo,
          rol: usuario.rol as any,
          pais: usuario.pais,
          avatar_url: usuario.avatar_url || null, // 🔧 Usar el avatar_url real del usuario
          created_at: usuario.created_at,
          created_by: usuario.created_by,
          is_active: usuario.is_active,
          estado_sesion: usuario.estado_sesion,
          ultima_conexion: usuario.ultima_conexion,
          tiempo_activo: usuario.tiempo_activo,
          acceso_finanzas: usuario.acceso_finanzas || false
        });

        // Establecer sesión de Supabase Auth en el cliente para poder usar RLS
        if (session?.access_token && session?.refresh_token) {
          try {
            await supabase.auth.setSession({
              access_token: session.access_token,
              refresh_token: session.refresh_token
            });
          } catch (err) {
            console.error('Error al establecer sesión de Supabase en el cliente:', err);
          }
        }

        // Cargar tema desde la BD
        try {
          const configResponse = await getOrCreateConfigUsuario(usuario.id);
          if (configResponse.success && configResponse.data) {
            setThemeFromDB(configResponse.data.modo_oscuro);
          }
        } catch (error) {
          // Continuar con tema por defecto si falla
        }

        // Siempre redirigir al dashboard; el acceso al panel admin será manual
        navigate('/dashboard');
      } else {
        setErrorMessage(result.message || 'Error al iniciar sesión');
      }

    } catch (error: any) {
      setErrorMessage(
        error?.response?.data?.message || 
        error?.message || 
        'Error de conexión. Por favor, intenta de nuevo.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-container">
      {/* Panel lateral izquierdo con branding */}
      <div className="login-brand-panel">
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
              src={logoGrupoBasari}
              alt="Grupo Basari Logo" 
              className="brand-logo-img"
            />
          </div>
          
          <h1 className="brand-title">
            Grupo Basari
          </h1>
          
          <p className="brand-subtitle">
            Sistema de Gestión de Inventario
          </p>
          
          <div className="brand-features">
            <div className="brand-feature-item">
              <div className="brand-feature-bullet"></div>
              <span>Control total de tu inventario</span>
            </div>
            <div className="brand-feature-item">
              <div className="brand-feature-bullet"></div>
              <span>Gestión eficiente y moderna</span>
            </div>
            <div className="brand-feature-item">
              <div className="brand-feature-bullet"></div>
              <span>Acceso seguro y confiable</span>
            </div>
          </div>
        </div>
      </div>

      {/* Panel derecho con formulario */}
      <div className="login-form-panel">
        <div className="login-form-wrapper">
          {/* Logo móvil */}
          <div className="login-mobile-logo">
            <div className="mobile-logo-icon">
              <img 
                src={logoGrupoBasari}
                alt="Grupo Basari Logo" 
                className="mobile-logo-img"
              />
            </div>
            <h2 className="mobile-brand-title">Grupo Basari</h2>
          </div>

          {/* Tarjeta del formulario */}
          <div className="login-card">
            {/* Encabezado */}
            <div className="login-header">
              <h2 className="login-title">
                Bienvenido
              </h2>
              <p className="login-description">
                Ingresa tus credenciales para acceder
              </p>
            </div>

            {/* Formulario */}
            <form onSubmit={handleSubmit} className="login-form">
              {errorMessage && (
                <div className="login-error-message">
                  {errorMessage}
                </div>
              )}

              <Input
                label="Correo Electrónico"
                type="email"
                value={formData.email}
                onChange={handleInputChange('email')}
                placeholder="correo@ejemplo.com"
                error={errors.email}
                required
              />

              <Input
                label="Contraseña"
                type="password"
                value={formData.password}
                onChange={handleInputChange('password')}
                placeholder="Ingresa tu contraseña"
                error={errors.password}
                required
              />

              <div className="login-forgot-password">
                <Link 
                  texto="¿Olvidaste tu contraseña?" 
                  onClick={() => navigate('/forgot-password')}
                />
              </div>

              <div className="login-submit-button">
                <Button
                  type="submit"
                  texto={isLoading ? 'Iniciando sesión...' : 'Iniciar Sesión'}
                  disabled={isLoading}
                />
              </div>
            </form>

            {/* Separador */}
            <div className="login-divider">
              <div className="login-divider-line">
                <div className="login-divider-border"></div>
              </div>
              <div className="login-divider-content">
                <span className="login-divider-text">o</span>
              </div>
            </div>

            {/* Registro */}
            <div className="login-register-section">
              <span className="login-register-text">¿No tienes una cuenta? </span>
              <Link 
                texto="Regístrate aquí" 
                onClick={() => navigate('/register')}
              />
            </div>
          </div>

          {/* Footer */}
          <p className="login-footer">
            © 2025 Grupo Basari de Ámericas. Todos los derechos reservados.
          </p>
        </div>
      </div>
    </div>
  );
}
