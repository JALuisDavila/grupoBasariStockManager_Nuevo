import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link } from '../components/Link';
import { registerUser } from '../api/auth.api';
import '../styles/Register.css';
import logoGrupoBasari from '../assets/grupo_basari_logo.jpeg';

export function Register() {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  
  // Estados del formulario
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [email, setEmail] = useState('');
  const [mensaje, setMensaje] = useState('');

  /**
   * Validar dominio de email estrictamente
   * Solo acepta: gmail.com, outlook.com, hotmail.com, basariworld.com
   */
  const validateEmailDomain = (email: string): { valid: boolean; error?: string } => {
    if (!email || !email.includes('@')) {
      return { valid: false, error: 'Email inválido' };
    }

    const domain = email.toLowerCase().split('@')[1]?.trim();
    
    if (!domain) {
      return { valid: false, error: 'Email inválido' };
    }

    const allowedDomains = ['gmail.com', 'outlook.com', 'hotmail.com', 'basariworld.com'];
    
    if (!allowedDomains.includes(domain)) {
      return { 
        valid: false, 
        error: `Dominio de email no permitido: ${domain}. Solo se aceptan: gmail.com, outlook.com, hotmail.com, basariworld.com` 
      };
    }

    return { valid: true };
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
      if (!nombre || !apellido || !email) {
        throw new Error('Todos los campos requeridos deben ser completados');
      }

      // Validar longitud del nombre
      if (nombre.trim().length < 2) {
        throw new Error('El nombre debe tener al menos 2 caracteres');
      }

      // Validar longitud del apellido
      if (apellido.trim().length < 2) {
        throw new Error('El apellido debe tener al menos 2 caracteres');
      }

      // Validar formato de email
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        throw new Error('Formato de email inválido');
      }

      // Validar dominio de email estrictamente
      const domainValidation = validateEmailDomain(email);
      if (!domainValidation.valid) {
        throw new Error(domainValidation.error || 'Email inválido');
      }

      // Registrar solicitud (NO crea usuario en Supabase Auth todavía)
      const response = await registerUser(nombre.trim(), apellido.trim(), email.trim(), mensaje.trim() || null);

      if (response.success && response.data) {
        // Guardar datos del usuario (solo email, no id_auth porque aún no existe)
        const { saveUserData } = await import('../utils/storage');
        saveUserData({
          id_auth: '', // Vacío porque aún no se crea el usuario en Supabase Auth
          email: email.trim(),
          provider: email.includes('gmail.com') ? 'google' : 'microsoft', // Detectar provider
          status: response.data.estado === 'pendiente' ? 'pending' : response.data.estado === 'aprobado' ? 'approved' : 'rejected'
        });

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
              src={logoGrupoBasari}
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
                src={logoGrupoBasari}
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
                  htmlFor="nombre" 
                  style={{ 
                    display: 'block', 
                    marginBottom: '8px', 
                    fontWeight: '500',
                    color: 'var(--text-primary)'
                  }}
                >
                  Nombre
                </label>
                <input
                  id="nombre"
                  type="text"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Juan"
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
                  htmlFor="apellido" 
                  style={{ 
                    display: 'block', 
                    marginBottom: '8px', 
                    fontWeight: '500',
                    color: 'var(--text-primary)'
                  }}
                >
                  Apellido
                </label>
                <input
                  id="apellido"
                  type="text"
                  value={apellido}
                  onChange={(e) => setApellido(e.target.value)}
                  placeholder="Pérez"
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
                  placeholder="tu-email@gmail.com"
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
                <small style={{ display: 'block', marginTop: '4px', color: '#666', fontSize: '12px' }}>
                  Solo se aceptan: gmail.com, outlook.com, hotmail.com, basariworld.com
                </small>
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label 
                  htmlFor="mensaje" 
                  style={{ 
                    display: 'block', 
                    marginBottom: '8px', 
                    fontWeight: '500',
                    color: 'var(--text-primary)'
                  }}
                >
                  Mensaje (Opcional)
                </label>
                <textarea
                  id="mensaje"
                  value={mensaje}
                  onChange={(e) => setMensaje(e.target.value)}
                  placeholder="Mensaje opcional para el administrador..."
                  disabled={isLoading}
                  rows={3}
                  style={{
                    width: '100%',
                    padding: '12px',
                    fontSize: '16px',
                    border: '2px solid #ddd',
                    borderRadius: '8px',
                    backgroundColor: '#fff',
                    color: '#333',
                    transition: 'border-color 0.3s',
                    boxSizing: 'border-box',
                    resize: 'vertical',
                    fontFamily: 'inherit'
                  }}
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
