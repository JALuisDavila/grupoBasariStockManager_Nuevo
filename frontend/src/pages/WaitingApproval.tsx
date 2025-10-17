import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import '../styles/WaitingApproval.css';

export function WaitingApproval() {
  const navigate = useNavigate();
  return (
    <div className="waiting-container">
      {/* Panel lateral izquierdo con branding */}
      <div className="waiting-brand-panel">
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
              <span>Registro recibido exitosamente</span>
            </div>
            <div className="brand-feature-item">
              <div className="brand-feature-bullet"></div>
              <span>Validación en proceso</span>
            </div>
            <div className="brand-feature-item">
              <div className="brand-feature-bullet"></div>
              <span>Acceso próximamente disponible</span>
            </div>
          </div>
        </div>
      </div>

      {/* Panel derecho con contenido */}
      <div className="waiting-content-panel">
        <div className="waiting-content-wrapper">
          {/* Logo móvil */}
          <div className="waiting-mobile-logo">
            <div className="mobile-logo-icon">
              <img 
                src="/src/assets/grupo_basari_logo.jpeg" 
                alt="Grupo Basari Logo" 
                className="mobile-logo-img"
              />
            </div>
            <h2 className="mobile-brand-title">Grupo Basari</h2>
          </div>

          {/* Tarjeta principal */}
          <div className="waiting-card">
            {/* Icono de reloj/espera */}
            <div className="waiting-icon">
              <div className="waiting-icon-circle">
                <svg className="waiting-icon-svg" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
                  <path d="M12 6V12L16 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                </svg>
              </div>
            </div>

            {/* Contenido */}
            <div className="waiting-header">
              <h2 className="waiting-title">
                Solicitud en Revisión
              </h2>
              <p className="waiting-description">
                Tu registro ha sido recibido exitosamente
              </p>
            </div>

            {/* Mensaje informativo */}
            <div className="waiting-info-box">
              <div className="waiting-info-icon">ℹ️</div>
              <div className="waiting-info-content">
                <p className="waiting-info-title">¿Qué sigue?</p>
                <p className="waiting-info-text">
                  Nuestro equipo está revisando tu solicitud. Recibirás un correo electrónico 
                  cuando tu cuenta sea aprobada y esté lista para usar.
                </p>
              </div>
            </div>

            {/* Lista de estados */}
            <div className="waiting-status-list">
              <div className="waiting-status-item waiting-status-completed">
                <div className="waiting-status-icon">✓</div>
                <div className="waiting-status-text">
                  <span className="waiting-status-label">Registro completado</span>
                  <span className="waiting-status-sublabel">Información recibida</span>
                </div>
              </div>
              
              <div className="waiting-status-item waiting-status-current">
                <div className="waiting-status-icon">
                  <div className="waiting-status-spinner"></div>
                </div>
                <div className="waiting-status-text">
                  <span className="waiting-status-label">Revisión en proceso</span>
                  <span className="waiting-status-sublabel">Validando datos</span>
                </div>
              </div>
              
              <div className="waiting-status-item waiting-status-pending">
                <div className="waiting-status-icon">○</div>
                <div className="waiting-status-text">
                  <span className="waiting-status-label">Aprobación pendiente</span>
                  <span className="waiting-status-sublabel">Próximamente</span>
                </div>
              </div>
            </div>

            {/* Tiempo estimado */}
            <div className="waiting-estimate">
              <p className="waiting-estimate-text">
                ⏱️ Tiempo estimado: <strong>24-48 horas</strong>
              </p>
            </div>

            {/* Separador */}
            <div className="waiting-divider">
              <div className="waiting-divider-line">
                <div className="waiting-divider-border"></div>
              </div>
            </div>

            {/* Botón de acción */}
            <div className="waiting-action-button">
              <Button
                texto="Volver al Inicio de Sesión"
                onClick={() => navigate('/login')}
              />
            </div>

            {/* Información de contacto */}
            <div className="waiting-contact">
              <p className="waiting-contact-text">
                ¿Tienes preguntas? Contáctanos en: 
                <a href="mailto:soporte@grupobasari.com" className="waiting-contact-link">
                  joseangel.davila.dev@gmail.com
                </a>
              </p>
            </div>
          </div>

          {/* Footer */}
          <p className="waiting-footer">
            © 2025 Grupo Basari de Ámericas. Todos los derechos reservados.
          </p>
        </div>
      </div>
    </div>
  );
}

