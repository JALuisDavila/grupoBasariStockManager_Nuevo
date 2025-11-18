import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { checkUserStatus } from '../api/auth.api';
import { Button } from '../components/Button';
import '../styles/WaitingApproval.css';

export function WaitingApproval() {
  const navigate = useNavigate();
  const { user, updateStatus, logout } = useAuth();
  const [isChecking, setIsChecking] = useState(false);

  // Verificar estado periódicamente cada 10 segundos
  useEffect(() => {
    if (!user) {
      navigate('/register');
      return;
    }

    // Verificar inmediatamente al cargar
    verifyStatus();

    // Verificar cada 10 segundos
    const interval = setInterval(() => {
      verifyStatus();
    }, 10000);

    return () => clearInterval(interval);
  }, [user]);

  // Proteger contra navegación (mantener al usuario aquí si está pending)
  useEffect(() => {
    if (user?.status === 'pending') {
      const handleBeforeUnload = (e: BeforeUnloadEvent) => {
        e.preventDefault();
        e.returnValue = '';
      };

      window.addEventListener('beforeunload', handleBeforeUnload);
      return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }
  }, [user?.status]);

  const verifyStatus = async () => {
    if (!user || isChecking) return;

    setIsChecking(true);
    try {
      // Usar email en lugar de id_auth porque el usuario aún no se crea en Supabase Auth
      const response = await checkUserStatus(user.email);

      if (response.success && response.data) {
        // Convertir estado del backend (pendiente/aprobado/rechazado) a formato del frontend (pending/approved/rejected)
        const estadoBackend = response.data.estado;
        const newStatus = estadoBackend === 'pendiente' ? 'pending' : estadoBackend === 'aprobado' ? 'approved' : 'rejected';
        
        // Si el estado cambió, actualizar
        if (newStatus !== user.status) {
          updateStatus(newStatus);

          // Si fue rechazado, redirigir a login después de 3 segundos
          if (newStatus === 'rejected') {
            setTimeout(() => {
              logout();
              navigate('/login');
            }, 3000);
          }
        }
      }
    } catch (error) {
      // Error silencioso, intentará en el próximo intervalo
    } finally {
      setIsChecking(false);
    }
  };

  const handleEnterNow = () => {
    navigate('/dashboard');
  };

  const handleEnterLater = () => {
    // Acepta pero no entra, vuelve al login
    navigate('/login');
  };

  const handleBackToLogin = () => {
    logout();
    navigate('/login');
  };

  // Vista si no hay usuario
  if (!user) {
    return null;
  }

  // Vista si fue RECHAZADO
  if (user.status === 'rejected') {
    return (
      <div className="waiting-container">
        <div className="waiting-content-panel" style={{ width: '100%' }}>
          <div className="waiting-content-wrapper">
            <div className="waiting-card">
              <div className="waiting-icon">
                <div className="waiting-icon-circle" style={{ backgroundColor: '#fee', color: '#c33' }}>
                  <svg className="waiting-icon-svg" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
                    <path d="M8 8L16 16M16 8L8 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                  </svg>
                </div>
              </div>

              <div className="waiting-header">
                <h2 className="waiting-title" style={{ color: '#c33' }}>
                  Solicitud Rechazada
                </h2>
                <p className="waiting-description">
                  Tu solicitud de acceso ha sido rechazada
                </p>
              </div>

              <div className="waiting-info-box" style={{ backgroundColor: '#fee', borderColor: '#fcc' }}>
                <div className="waiting-info-icon">❌</div>
                <div className="waiting-info-content">
                  <p className="waiting-info-text">
                    Lamentamos informarte que tu solicitud no pudo ser aprobada en este momento.
                    Serás redirigido al inicio de sesión...
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Vista si fue APROBADO
  if (user.status === 'approved') {
    return (
      <div className="waiting-container">
        <div className="waiting-content-panel" style={{ width: '100%' }}>
          <div className="waiting-content-wrapper">
            <div className="waiting-card">
              <div className="waiting-icon">
                <div className="waiting-icon-circle" style={{ backgroundColor: '#efe', color: '#3c3' }}>
                  <svg className="waiting-icon-svg" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
                    <path d="M8 12L11 15L16 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
              </div>

              <div className="waiting-header">
                <h2 className="waiting-title" style={{ color: '#3c3' }}>
                  ¡Solicitud Aprobada!
                </h2>
                <p className="waiting-description">
                  Tu cuenta ha sido aprobada exitosamente
                </p>
              </div>

              <div className="waiting-info-box" style={{ backgroundColor: '#efe', borderColor: '#cfc' }}>
                <div className="waiting-info-icon">🎉</div>
                <div className="waiting-info-content">
                  <p className="waiting-info-title">¡Bienvenido a Grupo Basari!</p>
                  <p className="waiting-info-text">
                    Tu solicitud ha sido aprobada. Ya puedes acceder al sistema de gestión de inventario.
                  </p>
                </div>
              </div>

              <div className="waiting-divider">
                <div className="waiting-divider-line">
                  <div className="waiting-divider-border"></div>
                </div>
              </div>

              {/* 2 BOTONES para elegir */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <Button
                  texto="Entrar Ahora al Dashboard"
                  onClick={handleEnterNow}
                />
                <button
                  onClick={handleEnterLater}
                  style={{
                    padding: '12px 24px',
                    backgroundColor: 'transparent',
                    color: '#666',
                    border: '1px solid #ddd',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '16px',
                    fontWeight: '500',
                  }}
                >
                  Entrar Más Tarde
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Vista por defecto: PENDING (esperando aprobación)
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

            {/* Indicador de verificación en tiempo real */}
            {isChecking && (
              <div style={{ 
                textAlign: 'center', 
                padding: '8px', 
                fontSize: '14px', 
                color: '#666',
                fontStyle: 'italic'
              }}>
                🔄 Verificando estado...
              </div>
            )}

            {/* Botón de acción */}
            <div className="waiting-action-button">
              <Button
                texto="Cerrar Sesión"
                onClick={handleBackToLogin}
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

