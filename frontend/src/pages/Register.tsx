import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { Link } from '../components/Link';
import { useValidation } from '../hooks/useValidation';
import '../styles/Register.css';

interface RegisterForm {
  nombre: string;
  apellido: string;
  email: string;
  password: string;
  confirmPassword: string;
  telefono: string;
}

export function Register() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState<RegisterForm>({ 
    nombre: '', 
    apellido: '', 
    email: '', 
    password: '', 
    confirmPassword: '',
    telefono: ''
  });
  const [isLoading, setIsLoading] = useState(false);

  const { errors, validateForm, clearFieldError } = useValidation();

  const validationRules = {
    nombre: {
      required: true,
      minLength: 2
    },
    apellido: {
      required: true,
      minLength: 2
    },
    email: {
      required: true,
      pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    },
    password: {
      required: true,
      minLength: 8
    },
    confirmPassword: {
      required: true,
      minLength: 8
    },
    telefono: {
      required: false,
      pattern: /^[\d\s\-\+\(\)]+$/
    }
  };

  const handleInputChange = (field: keyof RegisterForm) => (value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    clearFieldError(field);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm(formData, validationRules)) return;

    setIsLoading(true);
    try {
      console.log('Registro:', formData);
      await new Promise(r => setTimeout(r, 1500));
      console.log('Registro exitoso');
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
                Completa tus datos para comenzar
              </p>
            </div>

            {/* Formulario */}
            <form onSubmit={handleSubmit} className="register-form">
              {/* Nombre y Apellido en una fila */}
              <div className="register-form-row">
                <Input
                  label="Nombre"
                  type="text"
                  value={formData.nombre}
                  onChange={handleInputChange('nombre')}
                  placeholder="Tu nombre"
                  error={errors.nombre}
                  required
                />
                <Input
                  label="Apellido"
                  type="text"
                  value={formData.apellido}
                  onChange={handleInputChange('apellido')}
                  placeholder="Tu apellido"
                  error={errors.apellido}
                  required
                />
              </div>

              <Input
                label="Correo Electrónico"
                type="email"
                value={formData.email}
                onChange={handleInputChange('email')}
                placeholder="correo@ejemplo.com"
                error={errors.email}
                required
              />

              {/* Contraseñas en una fila */}
              <div className="register-form-row">
                <Input
                  label="Contraseña"
                  type="password"
                  value={formData.password}
                  onChange={handleInputChange('password')}
                  placeholder="Mínimo 8 caracteres"
                  error={errors.password}
                  required
                />
                <Input
                  label="Confirmar Contraseña"
                  type="password"
                  value={formData.confirmPassword}
                  onChange={handleInputChange('confirmPassword')}
                  placeholder="Repite tu contraseña"
                  error={errors.confirmPassword}
                  required
                />
              </div>

              <Input
                label="Teléfono (Opcional)"
                type="text"
                value={formData.telefono}
                onChange={handleInputChange('telefono')}
                placeholder="+52 55 1234 5678"
                error={errors.telefono}
              />

              <div className="register-submit-button">
                <Button
                  type="submit"
                  texto={isLoading ? 'Creando cuenta...' : 'Crear Cuenta'}
                  disabled={isLoading}
                />
              </div>
            </form>

            {/* Separador */}
            <div className="register-divider">
              <div className="register-divider-line">
                <div className="register-divider-border"></div>
              </div>
              <div className="register-divider-content">
                <span className="register-divider-text">o regístrate con</span>
              </div>
            </div>

            {/* Botones de autenticación externa */}
            <div className="register-external-auth">
              <div className="register-auth-buttons">
                <button type="button" className="register-auth-btn register-google-btn">
                  <span className="register-auth-icon">🔍</span>
                  <span>Google</span>
                </button>
                <button type="button" className="register-auth-btn register-microsoft-btn">
                  <span className="register-auth-icon">🏢</span>
                  <span>Microsoft</span>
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
