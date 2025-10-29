import { ThemeToggle } from '../components/ThemeToggle';
import '../styles/DashboardHome.css';

export function Configurations() {
  return (
    <div className="dashboard-home">
      <div className="dashboard-header">
        <div className="dashboard-header-content">
          <h1 className="dashboard-title">⚙️ Configuración</h1>
          <p className="dashboard-subtitle">Preferencias de la aplicación y del usuario</p>
        </div>
      </div>

      <div className="dashboard-content">
        <section className="config-section" style={{
          backgroundColor: 'var(--color-bg-secondary)',
          color: 'var(--color-text-primary)',
          border: '1px solid var(--color-border)',
          borderRadius: '12px',
          padding: '16px',
          boxShadow: 'var(--shadow-sm)'
        }}>
          <h2 style={{ marginTop: 0 }}>Tema</h2>
          <p>Activa el modo claro u oscuro para toda la aplicación.</p>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <ThemeToggle />
            <span style={{ color: 'var(--color-text-secondary)' }}>Alternar tema</span>
          </div>
        </section>
      </div>
    </div>
  );
}
