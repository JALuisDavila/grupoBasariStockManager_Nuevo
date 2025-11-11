import { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useCountry } from '../hooks/useCountry';
import { useTheme } from '../contexts/themeContext';
import {
  getConfigGlobal,
  updateConfigGlobal,
  getOrCreateConfigUsuario,
  updateConfigUsuario
} from '../api/config.api';
import { isAdminGlobal, isAdminRegional } from '../utils/permissions';
import type {
  ConfigGlobal,
  ConfigUsuario,
  UpdateConfigGlobalData,
  UpdateConfigUsuarioData,
  PaginaInicio
} from '../types/config';
import { PAGINAS_INICIO } from '../types/config';
import '../styles/Configuration.css';

export function Configuration() {
  const { authenticatedUser } = useAuth();
  const { paisSeleccionado = 'mexico' } = useCountry();
  const { isDarkMode, toggleTheme } = useTheme();

  // Estados
  const [activeTab, setActiveTab] = useState<'global' | 'usuario'>('usuario');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Configuración Global
  const [configGlobal, setConfigGlobal] = useState<ConfigGlobal | null>(null);
  const [configGlobalEdits, setConfigGlobalEdits] = useState<UpdateConfigGlobalData>({});

  // Configuración Usuario
  const [configUsuario, setConfigUsuario] = useState<ConfigUsuario | null>(null);
  const [configUsuarioEdits, setConfigUsuarioEdits] = useState<UpdateConfigUsuarioData>({});

  // Verificar si el usuario es admin
  const isAdmin = authenticatedUser && (
    isAdminGlobal(authenticatedUser.rol) || 
    isAdminRegional(authenticatedUser.rol)
  );

  // Cargar configuraciones
  useEffect(() => {
    if (authenticatedUser) {
      loadConfigurations();
    }
  }, [authenticatedUser, paisSeleccionado]);

  // Efecto para sincronizar el estado de configUsuario con el tema actual
  useEffect(() => {
    if (configUsuario && isDarkMode !== configUsuario.modo_oscuro) {
      setConfigUsuario(prev => prev ? { ...prev, modo_oscuro: isDarkMode } : null);
    }
  }, [isDarkMode]);

  const loadConfigurations = async () => {
    setLoading(true);
    setError(null);

    try {
      // Cargar configuración de usuario siempre
      const responseUsuario = await getOrCreateConfigUsuario(authenticatedUser!.id);
      
      if (responseUsuario.success && responseUsuario.data) {
        setConfigUsuario(responseUsuario.data as ConfigUsuario);
      } else {
        setError('Error al cargar configuración de usuario');
      }

      // Cargar configuración global solo si es admin
      if (isAdmin) {
        const responseGlobal = await getConfigGlobal();
        
        if (responseGlobal.success && responseGlobal.data) {
          setConfigGlobal(responseGlobal.data as ConfigGlobal);
        }
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Error al cargar las configuraciones');
    } finally {
      setLoading(false);
    }
  };

  // Guardar configuración global
  const handleSaveGlobal = async () => {
    if (!configGlobal || Object.keys(configGlobalEdits).length === 0) {
      setError('No hay cambios para guardar');
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await updateConfigGlobal(configGlobalEdits);
      
      if (response.success && response.data) {
        setConfigGlobal(response.data as ConfigGlobal);
        setConfigGlobalEdits({});
        setSuccess('✅ Configuración global actualizada exitosamente');
        setTimeout(() => setSuccess(null), 3000);
      } else {
        setError(response.message || 'Error al guardar');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Error al guardar configuración');
    } finally {
      setSaving(false);
    }
  };

  // Guardar configuración de usuario
  const handleSaveUsuario = async () => {
    // Sincronizar modo_oscuro con el estado actual del tema antes de guardar
    const configToSave: UpdateConfigUsuarioData = {
      ...configUsuarioEdits,
      modo_oscuro: isDarkMode
    };

    // Verificar si realmente hay cambios comparando con BD
    const hayaCambios = 
      Object.keys(configUsuarioEdits).length > 0 || 
      (configUsuario && isDarkMode !== configUsuario.modo_oscuro);

    if (!configUsuario || !hayaCambios) {
      setError('No hay cambios para guardar');
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await updateConfigUsuario(authenticatedUser!.id, configToSave);
      
      if (response.success && response.data) {
        setConfigUsuario(response.data as ConfigUsuario);
        setConfigUsuarioEdits({});
        setSuccess('✅ Configuración personal actualizada exitosamente');
        setTimeout(() => setSuccess(null), 3000);
      } else {
        setError(response.message || 'Error al guardar');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Error al guardar configuración');
    } finally {
      setSaving(false);
    }
  };

  // Cambiar configuración global
  const handleGlobalChange = (field: keyof UpdateConfigGlobalData, value: any) => {
    setConfigGlobalEdits(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Cambiar configuración de usuario
  const handleUsuarioChange = (field: keyof UpdateConfigUsuarioData, value: any) => {
    setConfigUsuarioEdits(prev => ({
      ...prev,
      [field]: value
    }));

    // Si se cambia el modo oscuro, aplicarlo inmediatamente (antes de guardar)
    if (field === 'modo_oscuro') {
      toggleTheme();
    }
  };

  // Obtener valor actual (original + ediciones)
  const getGlobalValue = (field: keyof ConfigGlobal) => {
    if (field in configGlobalEdits) {
      return configGlobalEdits[field as keyof UpdateConfigGlobalData];
    }
    return configGlobal?.[field];
  };

  const getUsuarioValue = (field: keyof ConfigUsuario) => {
    // Para modo_oscuro, usar siempre el estado actual del tema (sincronizado con navbar)
    if (field === 'modo_oscuro') {
      return isDarkMode;
    }
    
    if (field in configUsuarioEdits) {
      return configUsuarioEdits[field as keyof UpdateConfigUsuarioData];
    }
    return configUsuario?.[field];
  };

  if (loading) {
    return (
      <div className="configuration-page">
        <div className="config-loading">
          <div className="config-spinner"></div>
          <p>Cargando configuración...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="configuration-page">
      {/* Header */}
      <div className="configuration-header">
        <h1 className="configuration-title">⚙️ Configuración del Sistema</h1>
        <p className="configuration-subtitle">
          Personaliza tu experiencia y ajusta las preferencias del sistema
        </p>
      </div>

      {/* Tabs */}
      <div className="configuration-tabs">
        <button
          className={`configuration-tab ${activeTab === 'usuario' ? 'active' : ''}`}
          onClick={() => setActiveTab('usuario')}
        >
          👤 Mi Configuración
        </button>
        {isAdmin && (
          <button
            className={`configuration-tab ${activeTab === 'global' ? 'active' : ''}`}
            onClick={() => setActiveTab('global')}
          >
            🌍 Configuración Global ({paisSeleccionado === 'mexico' ? '🇲🇽 México' : '🇨🇴 Colombia'})
          </button>
        )}
      </div>

      {/* Mensajes */}
      {success && <div className="config-message success">{success}</div>}
      {error && <div className="config-message error">{error}</div>}

      {/* Contenido */}
      <div className="configuration-content">
        {/* TAB: Configuración de Usuario */}
        {activeTab === 'usuario' && configUsuario && (
          <>
            {/* Sección: Interfaz */}
            <div className="config-section">
              <h2 className="config-section-title">🎨 Interfaz</h2>
              <p className="config-section-description">
                Personaliza la apariencia y el comportamiento de la interfaz
              </p>

              <div className="config-items">
                {/* Modo Oscuro */}
                <div className="config-item">
                  <div className="config-item-info">
                    <div className="config-item-label">Modo Oscuro</div>
                    <div className="config-item-description">
                      Activa el tema oscuro para reducir la fatiga visual. Esta configuración se sincroniza en todos tus dispositivos.
                    </div>
                  </div>
                  <div className="config-item-control">
                    <label className="toggle-switch">
                      <input
                        type="checkbox"
                        checked={getUsuarioValue('modo_oscuro') as boolean}
                        onChange={(e) => handleUsuarioChange('modo_oscuro', e.target.checked)}
                      />
                      <span className="toggle-slider-wrapper">
                        <span className="toggle-slider"></span>
                      </span>
                    </label>
                  </div>
                </div>

                {/* Página de Inicio */}
                <div className="config-item">
                  <div className="config-item-info">
                    <div className="config-item-label">Página de Inicio</div>
                    <div className="config-item-description">
                      Selecciona qué página se abrirá automáticamente al iniciar sesión
                    </div>
                  </div>
                  <div className="config-item-control">
                    <select
                      className="config-select"
                      value={getUsuarioValue('pagina_inicio_preferida') as string}
                      onChange={(e) => handleUsuarioChange('pagina_inicio_preferida', e.target.value)}
                    >
                      {PAGINAS_INICIO.map(pagina => (
                        <option key={pagina.value} value={pagina.value}>
                          {pagina.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Sección: Notificaciones */}
            <div className="config-section">
              <h2 className="config-section-title">🔔 Notificaciones Personales</h2>
              <p className="config-section-description">
                Controla qué notificaciones deseas recibir
              </p>

              <div className="config-items">
                {/* Activar Notificaciones */}
                <div className="config-item">
                  <div className="config-item-info">
                    <div className="config-item-label">Activar Notificaciones</div>
                    <div className="config-item-description">
                      Recibe notificaciones del sistema sobre movimientos, stock y más
                    </div>
                  </div>
                  <div className="config-item-control">
                    <label className="toggle-switch">
                      <input
                        type="checkbox"
                        checked={getUsuarioValue('activar_notificaciones') as boolean}
                        onChange={(e) => handleUsuarioChange('activar_notificaciones', e.target.checked)}
                      />
                      <span className="toggle-slider-wrapper">
                        <span className="toggle-slider"></span>
                      </span>
                    </label>
                  </div>
                </div>

                {/* Desactivar Alertas de Stock Bajo */}
                <div className="config-item">
                  <div className="config-item-info">
                    <div className="config-item-label">Desactivar Alertas de Stock Bajo</div>
                    <div className="config-item-description">
                      No recibir notificaciones cuando el stock de productos esté bajo
                    </div>
                  </div>
                  <div className="config-item-control">
                    <label className="toggle-switch">
                      <input
                        type="checkbox"
                        checked={getUsuarioValue('desactivar_alertas_stock_bajo') as boolean}
                        onChange={(e) => handleUsuarioChange('desactivar_alertas_stock_bajo', e.target.checked)}
                      />
                      <span className="toggle-slider-wrapper">
                        <span className="toggle-slider"></span>
                      </span>
                    </label>
                  </div>
                </div>

                {/* Desactivar Recordatorios de Pendientes */}
                <div className="config-item">
                  <div className="config-item-info">
                    <div className="config-item-label">Desactivar Recordatorios de Movimientos Pendientes</div>
                    <div className="config-item-description">
                      No recibir recordatorios repetitivos sobre movimientos pendientes de aprobación
                    </div>
                  </div>
                  <div className="config-item-control">
                    <label className="toggle-switch">
                      <input
                        type="checkbox"
                        checked={getUsuarioValue('desactivar_recordatorios_pendientes') as boolean}
                        onChange={(e) => handleUsuarioChange('desactivar_recordatorios_pendientes', e.target.checked)}
                      />
                      <span className="toggle-slider-wrapper">
                        <span className="toggle-slider"></span>
                      </span>
                    </label>
                  </div>
                </div>

                {/* Desactivar Resumen Diario */}
                <div className="config-item">
                  <div className="config-item-info">
                    <div className="config-item-label">Desactivar Resumen Diario</div>
                    <div className="config-item-description">
                      No recibir el resumen diario de actividades del sistema
                    </div>
                  </div>
                  <div className="config-item-control">
                    <label className="toggle-switch">
                      <input
                        type="checkbox"
                        checked={getUsuarioValue('desactivar_resumen_diario') as boolean}
                        onChange={(e) => handleUsuarioChange('desactivar_resumen_diario', e.target.checked)}
                      />
                      <span className="toggle-slider-wrapper">
                        <span className="toggle-slider"></span>
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Botones de acción */}
            <div className="config-actions">
              <button
                className="config-save-btn primary"
                onClick={handleSaveUsuario}
                disabled={saving || Object.keys(configUsuarioEdits).length === 0}
              >
                {saving ? '⏳ Guardando...' : '💾 Guardar Cambios'}
              </button>
            </div>
          </>
        )}

        {/* TAB: Configuración Global (solo admins) */}
        {activeTab === 'global' && isAdmin && configGlobal && (
          <>
            {/* Sección: Alertas de Movimientos */}
            <div className="config-section">
              <h2 className="config-section-title">📋 Alertas de Movimientos</h2>
              <p className="config-section-description">
                Configura cuándo el sistema debe generar alertas sobre movimientos pendientes
              </p>

              <div className="config-items">
                {/* Límite de Movimientos Pendientes */}
                <div className="config-item">
                  <div className="config-item-info">
                    <div className="config-item-label">Límite de Movimientos Pendientes</div>
                    <div className="config-item-description">
                      A partir de cuántos movimientos pendientes se genera una alerta para los aprobadores
                    </div>
                  </div>
                  <div className="config-item-control">
                    <input
                      type="number"
                      className="config-number-input"
                      min="1"
                      max="100"
                      value={getGlobalValue('limite_movimientos_pendientes') as number}
                      onChange={(e) => handleGlobalChange('limite_movimientos_pendientes', parseInt(e.target.value))}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Sección: Sistema de Notificaciones */}
            <div className="config-section">
              <h2 className="config-section-title">🔔 Sistema de Notificaciones</h2>
              <p className="config-section-description">
                Controla el comportamiento global del sistema de notificaciones
              </p>

              <div className="config-items">
                {/* Activar Notificaciones Globales */}
                <div className="config-item">
                  <div className="config-item-info">
                    <div className="config-item-label">Activar Notificaciones Globales</div>
                    <div className="config-item-description">
                      Enciende o apaga todo el sistema de notificaciones. Si está desactivado, nadie recibirá notificaciones.
                    </div>
                  </div>
                  <div className="config-item-control">
                    <label className="toggle-switch">
                      <input
                        type="checkbox"
                        checked={getGlobalValue('activar_notificaciones_globales') as boolean}
                        onChange={(e) => handleGlobalChange('activar_notificaciones_globales', e.target.checked)}
                      />
                      <span className="toggle-slider-wrapper">
                        <span className="toggle-slider"></span>
                      </span>
                    </label>
                  </div>
                </div>

                {/* Tiempo de Revisión de Recordatorios */}
                <div className="config-item">
                  <div className="config-item-info">
                    <div className="config-item-label">Frecuencia de Revisión (minutos)</div>
                    <div className="config-item-description">
                      Cada cuántos minutos el sistema revisa y notifica sobre movimientos pendientes
                    </div>
                  </div>
                  <div className="config-item-control">
                    <input
                      type="number"
                      className="config-number-input"
                      min="5"
                      max="480"
                      step="5"
                      value={getGlobalValue('tiempo_revision_recordatorios') as number}
                      onChange={(e) => handleGlobalChange('tiempo_revision_recordatorios', parseInt(e.target.value))}
                    />
                  </div>
                </div>

                {/* Enviar Correos Automáticos */}
                <div className="config-item">
                  <div className="config-item-info">
                    <div className="config-item-label">Enviar Correos Automáticos</div>
                    <div className="config-item-description">
                      Además de las notificaciones en el sistema, enviar también por correo electrónico
                    </div>
                  </div>
                  <div className="config-item-control">
                    <label className="toggle-switch">
                      <input
                        type="checkbox"
                        checked={getGlobalValue('enviar_correos_automaticos') as boolean}
                        onChange={(e) => handleGlobalChange('enviar_correos_automaticos', e.target.checked)}
                      />
                      <span className="toggle-slider-wrapper">
                        <span className="toggle-slider"></span>
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Sección: Resumen Diario */}
            <div className="config-section">
              <h2 className="config-section-title">📊 Resumen Diario</h2>
              <p className="config-section-description">
                Configura cuándo se envía el resumen diario de actividades
              </p>

              <div className="config-items">
                {/* Hora del Resumen Diario */}
                <div className="config-item">
                  <div className="config-item-info">
                    <div className="config-item-label">Hora del Resumen Diario</div>
                    <div className="config-item-description">
                      A qué hora se envía el resumen diario de movimientos y stock (formato 24 horas)
                    </div>
                  </div>
                  <div className="config-item-control">
                    <input
                      type="time"
                      className="config-text-input"
                      value={getGlobalValue('hora_resumen_diario') as string}
                      onChange={(e) => handleGlobalChange('hora_resumen_diario', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Sección: Alertas de Stock */}
            <div className="config-section">
              <h2 className="config-section-title">📦 Alertas de Stock</h2>
              <p className="config-section-description">
                Configura las alertas relacionadas con el inventario
              </p>

              <div className="config-items">
                {/* Notificar Stock Bajo Globalmente */}
                <div className="config-item">
                  <div className="config-item-info">
                    <div className="config-item-label">Notificar Stock Bajo Globalmente</div>
                    <div className="config-item-description">
                      Activa o desactiva las alertas cuando el stock de productos está bajo el mínimo
                    </div>
                  </div>
                  <div className="config-item-control">
                    <label className="toggle-switch">
                      <input
                        type="checkbox"
                        checked={getGlobalValue('notificar_stock_bajo_globalmente') as boolean}
                        onChange={(e) => handleGlobalChange('notificar_stock_bajo_globalmente', e.target.checked)}
                      />
                      <span className="toggle-slider-wrapper">
                        <span className="toggle-slider"></span>
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Botones de acción */}
            <div className="config-actions">
              <button
                className="config-save-btn primary"
                onClick={handleSaveGlobal}
                disabled={saving || Object.keys(configGlobalEdits).length === 0}
              >
                {saving ? '⏳ Guardando...' : '💾 Guardar Configuración Global'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default Configuration;

