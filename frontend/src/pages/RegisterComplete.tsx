import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '@clerk/clerk-react';
import { useAuth } from '../hooks/useAuth';
import { registerUser } from '../api/auth.api';

// ==========================================
// PÁGINA DE COMPLETAR REGISTRO
// Se ejecuta después del OAuth2 de Clerk
// ==========================================

export function RegisterComplete() {
  const navigate = useNavigate();
  const { user: clerkUser, isLoaded } = useUser();
  const { setUser } = useAuth();
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (!isLoaded) return;

    if (!clerkUser) {
      // No hay usuario, redirigir a registro
      navigate('/register');
      return;
    }

    // Procesar el registro
    processRegistration();
  }, [isLoaded, clerkUser]);

  const processRegistration = async () => {
    console.log('🔔 [REGISTER COMPLETE] Iniciando proceso de registro');
    console.log('🔔 [REGISTER COMPLETE] clerkUser:', clerkUser);
    
    if (!clerkUser) {
      console.log('❌ [REGISTER COMPLETE] No hay clerkUser');
      return;
    }

    try {
      // Obtener datos del usuario desde Clerk
      const email = clerkUser.primaryEmailAddress?.emailAddress;
      const provider = clerkUser.externalAccounts[0]?.provider || 'google';
      
      console.log('📧 [REGISTER COMPLETE] Email:', email);
      console.log('🔐 [REGISTER COMPLETE] Provider:', provider);
      console.log('🆔 [REGISTER COMPLETE] Clerk ID:', clerkUser.id);
      
      if (!email) {
        throw new Error('No se pudo obtener el email del usuario');
      }

      console.log('📡 [REGISTER COMPLETE] Llamando a registerUser...');
      
      // Registrar en el backend
      const response = await registerUser(
        clerkUser.id,
        email,
        provider as 'google' | 'microsoft'
      );

      console.log('✅ [REGISTER COMPLETE] Respuesta del backend:', response);

      if (response.success && response.data) {
        // Guardar en el contexto
        setUser({
          clerkUserId: clerkUser.id,
          email: email,
          provider: provider as 'google' | 'microsoft',
          status: response.data.status,
        });

        // Redirigir a waiting-approval
        console.log('✅ [REGISTER COMPLETE] Redirigiendo a waiting-approval');
        navigate('/waiting-approval');
      } else {
        console.log('❌ [REGISTER COMPLETE] Error en respuesta:', response.message);
        setError(response.message || 'Error al crear la solicitud');
      }
    } catch (err: any) {
      console.error('❌ [REGISTER COMPLETE] Error capturado:', err);
      setError(err.message || 'Error al procesar el registro');
    }
  };

  if (error) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        padding: '20px',
      }}>
        <h2 style={{ color: '#c33', marginBottom: '20px' }}>Error</h2>
        <p>{error}</p>
        <button
          onClick={() => navigate('/register')}
          style={{
            marginTop: '20px',
            padding: '10px 20px',
            backgroundColor: '#007bff',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer',
          }}
        >
          Volver a intentar
        </button>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
    }}>
      <div style={{
        width: '50px',
        height: '50px',
        border: '5px solid #f3f3f3',
        borderTop: '5px solid #007bff',
        borderRadius: '50%',
        animation: 'spin 1s linear infinite',
      }} />
      <p style={{ marginTop: '20px', fontSize: '18px' }}>
        Completando registro...
      </p>
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

