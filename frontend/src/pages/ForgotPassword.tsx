import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { Link } from '../components/Link';
import { useValidation } from '../hooks/useValidation';
import '../styles/ForgotPassword.css';

interface ForgotPasswordForm {
  email: string;
}

export function ForgotPassword() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState<ForgotPasswordForm>({ email: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const { errors, validateForm, clearFieldError } = useValidation();

  const validationRules = {
    email: {
      required: true,
      pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    }
  };

  const handleInputChange = (field: keyof ForgotPasswordForm) => (value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    clearFieldError(field);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm(formData, validationRules)) return;

    setIsLoading(true);
    try {
      console.log('Recuperar contraseña:', formData);
      await new Promise(r => setTimeout(r, 1500));
      setEmailSent(true);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="forgot-container">
      {/* Panel lateral izquierdo con branding */}
      <div className="forgot-brand-panel">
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
            Grupo Basari
          </h1>
          
          <p className="brand-subtitle">
            Sistema de Gestión de Inventario
          </p>
          
          <div className="brand-features">
            <div className="brand-feature-item">
              <div className="brand-feature-bullet"></div>
              <span>Recuperación segura de acceso</span>
            </div>
            <div className="brand-feature-item">
              <div className="brand-feature-bullet"></div>
              <span>Proceso rápido y sencillo</span>
            </div>
            <div className="brand-feature-item">
              <div className="brand-feature-bullet"></div>
              <span>Protección de datos garantizada</span>
            </div>
          </div>
        </div>
      </div>

      {/* Panel derecho con formulario */}
      <div className="forgot-form-panel">
        <div className="forgot-form-wrapper">
          {/* Logo móvil */}
          <div className="forgot-mobile-logo">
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
          <div className="forgot-card">
            {!emailSent ? (
              <>
                {/* Encabezado */}
                <div className="forgot-header">
                  <h2 className="forgot-title">
                    ¿Olvidaste tu contraseña?
                  </h2>
                  <p className="forgot-description">
                    Ingresa tu correo electrónico y te enviaremos instrucciones para recuperarla
                  </p>
                </div>

                {/* Formulario */}
                <form onSubmit={handleSubmit} className="forgot-form">
                  <Input
                    label="Correo Electrónico"
                    type="email"
                    value={formData.email}
                    onChange={handleInputChange('email')}
                    placeholder="correo@ejemplo.com"
                    error={errors.email}
                    required
                  />

                  <div className="forgot-submit-button">
                    <Button
                      type="submit"
                      texto={isLoading ? 'Enviando...' : 'Enviar Instrucciones'}
                      disabled={isLoading}
                    />
                  </div>
                </form>

                {/* Volver al login */}
                <div className="forgot-back-section">
                  <span className="forgot-back-text">¿Recordaste tu contraseña? </span>
                  <Link 
                    texto="Volver al inicio de sesión" 
                    onClick={() => navigate('/login')}
                  />
                </div>
              </>
            ) : (
              <>
                {/* Mensaje de éxito */}
                <div className="forgot-success">
                  <div className="forgot-success-icon">
                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
                      <path d="M8 12L11 15L16 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                  
                  <h2 className="forgot-success-title">
                    ¡Correo Enviado!
                  </h2>
                  
                  <p className="forgot-success-description">
                    Hemos enviado las instrucciones para recuperar tu contraseña a:
                  </p>
                  
                  <p className="forgot-success-email">
                    {formData.email}
                  </p>
                  
                  <div className="forgot-success-info">
                    <p className="forgot-success-info-text">
                      Por favor revisa tu bandeja de entrada y sigue las instrucciones. 
                      Si no encuentras el correo, revisa tu carpeta de spam.
                    </p>
                  </div>

                  <div className="forgot-success-button">
                    <Button
                      texto="Volver al Inicio de Sesión"
                      onClick={() => navigate('/login')}
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <p className="forgot-footer">
            © 2025 Grupo Basari de Ámericas. Todos los derechos reservados.
          </p>
        </div>
      </div>
    </div>
  );
}

