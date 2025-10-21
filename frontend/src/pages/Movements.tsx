import { useState, useEffect } from 'react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import '../styles/Movements.css';
import '../styles/DashboardHome.css';

// ==========================================
// INTERFACES
// ==========================================

interface MovementItem {
  id?: number; // ID temporal para la lista
  sku: string;
  descripcion: string;
  cantidad: number;
  ubicacion_id: number;
  ubicacion_nombre: string;
  caja_codigo: string | null; // null = suelto
  tipo_stock: 'general' | 'reserva' | 'damaged';
}

interface Movement {
  id_movimiento: number;
  tipo: 'ingreso' | 'salida' | 'transferencia' | 'ajuste';
  estatus: 'pendiente' | 'aprobado' | 'rechazado';
  proveedor_id?: number;
  proveedor_nombre?: string;
  items: MovementItem[];
  total_items: number;
  total_cantidad: number;
  usuario_creador: string;
  created_at: string;
  aprobado_por?: string;
  aprobado_at?: string;
  motivo_rechazo?: string;
}

interface Proveedor {
  id_proveedor: number;
  nombre: string;
}

interface Ubicacion {
  id_ubicacion: number;
  nombre: string;
}

interface Producto {
  id_producto: number;
  sku: string;
  ean?: string;
  descripcion: string;
}

type TipoIngreso = 'suelto' | 'caja';

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================

export function Movements() {
  // Estados principales
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Estados del formulario
  const [showForm, setShowForm] = useState(false);
  const [tipoMovimiento, setTipoMovimiento] = useState<string>('ingreso_mercancia');
  const [tipoAjuste, setTipoAjuste] = useState<string>(''); // Para submenu de ajustes
  const [proveedorId, setProveedorId] = useState('');
  const [tipoIngreso, setTipoIngreso] = useState<TipoIngreso>('suelto');
  
  // Campos del item actual
  const [skuInput, setSkuInput] = useState('');
  const [cantidadInput, setCantidadInput] = useState('');
  const [ubicacionInput, setUbicacionInput] = useState('');
  const [cajaInput, setCajaInput] = useState('');
  const [tipoStockInput, setTipoStockInput] = useState<'general' | 'reserva' | 'damaged'>('general');

  // Lista temporal de items
  const [tempItems, setTempItems] = useState<MovementItem[]>([]);

  // Catálogos (datos falsos por ahora)
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);

  // ==========================================
  // CARGAR DATOS INICIALES
  // ==========================================

  useEffect(() => {
    loadMovements();
    loadCatalogs();
  }, []);

  const loadMovements = () => {
    setLoading(true);
    
    // Datos falsos de movimientos
    setTimeout(() => {
      const mockMovements: Movement[] = [
        {
          id_movimiento: 1,
          tipo: 'ingreso',
          estatus: 'pendiente',
          proveedor_id: 1,
          proveedor_nombre: 'Proveedor A',
          items: [
            {
              sku: 'PROD-001',
              descripcion: 'Cable HDMI',
              cantidad: 50,
              ubicacion_id: 1,
              ubicacion_nombre: 'Bodega Principal',
              caja_codigo: 'CAJA-001',
              tipo_stock: 'general'
            },
            {
              sku: 'PROD-002',
              descripcion: 'Mouse USB',
              cantidad: 30,
              ubicacion_id: 1,
              ubicacion_nombre: 'Bodega Principal',
              caja_codigo: null,
              tipo_stock: 'general'
            }
          ],
          total_items: 2,
          total_cantidad: 80,
          usuario_creador: 'Admin de Prueba',
          created_at: '2025-01-21T10:30:00'
        },
        {
          id_movimiento: 2,
          tipo: 'ingreso',
          estatus: 'aprobado',
          proveedor_id: 2,
          proveedor_nombre: 'Proveedor B',
          items: [
            {
              sku: 'PROD-003',
              descripcion: 'Teclado Mecánico',
              cantidad: 25,
              ubicacion_id: 2,
              ubicacion_nombre: 'Bodega Secundaria',
              caja_codigo: 'CAJA-005',
              tipo_stock: 'general'
            }
          ],
          total_items: 1,
          total_cantidad: 25,
          usuario_creador: 'Admin de Prueba',
          created_at: '2025-01-20T15:20:00',
          aprobado_por: 'Admin de Prueba',
          aprobado_at: '2025-01-20T16:00:00'
        },
        {
          id_movimiento: 3,
          tipo: 'ingreso',
          estatus: 'rechazado',
          proveedor_id: 1,
          proveedor_nombre: 'Proveedor A',
          items: [
            {
              sku: 'PROD-004',
              descripcion: 'Monitor 24"',
              cantidad: 10,
              ubicacion_id: 1,
              ubicacion_nombre: 'Bodega Principal',
              caja_codigo: null,
              tipo_stock: 'general'
            }
          ],
          total_items: 1,
          total_cantidad: 10,
          usuario_creador: 'Usuario Test',
          created_at: '2025-01-19T09:15:00',
          motivo_rechazo: 'Cantidad incorrecta según factura'
        }
      ];
      
      setMovements(mockMovements);
      setLoading(false);
    }, 500);
  };

  const loadCatalogs = () => {
    // Datos falsos de catálogos
    setProveedores([
      { id_proveedor: 1, nombre: 'Proveedor A' },
      { id_proveedor: 2, nombre: 'Proveedor B' },
      { id_proveedor: 3, nombre: 'Proveedor C' }
    ]);

    setUbicaciones([
      { id_ubicacion: 1, nombre: 'Bodega Principal' },
      { id_ubicacion: 2, nombre: 'Bodega Secundaria' },
      { id_ubicacion: 3, nombre: 'Estantería A' }
    ]);

    setProductos([
      { id_producto: 1, sku: 'PROD-001', ean: '1234567890123', descripcion: 'Cable HDMI 2.0' },
      { id_producto: 2, sku: 'PROD-002', ean: '1234567890124', descripcion: 'Mouse Inalámbrico RGB' },
      { id_producto: 3, sku: 'PROD-003', ean: '1234567890125', descripcion: 'Teclado Mecánico' }
    ]);
  };

  // ==========================================
  // UTILIDADES
  // ==========================================

  // Obtener información del tipo de movimiento
  const getMovementInfo = (tipo: string) => {
    const movementTypes: Record<string, { icon: string; title: string; description: string; action: string }> = {
      ingreso_mercancia: {
        icon: '📥',
        title: 'Ingreso de Mercancía',
        description: 'Suma stock y añade nuevos registros de cajas',
        action: 'SUMA'
      },
      ventas: {
        icon: '💰',
        title: 'Ventas',
        description: 'Resta stock de sueltos o cajas. Si no existen productos sueltos, resta de cajas',
        action: 'RESTA'
      },
      devolucion: {
        icon: '↩️',
        title: 'Devolución',
        description: 'Suma stock sueltos (productos devueltos por clientes)',
        action: 'SUMA'
      },
      salida_full: {
        icon: '📦',
        title: 'Salida de Mercancía para Full',
        description: 'Resta stock. Productos enviados a FBA (Fulfillment by Amazon/ML)',
        action: 'RESTA'
      },
      retiro_full: {
        icon: '🔙',
        title: 'Retiro de Full',
        description: 'Suma productos sueltos que se retiraron de Full',
        action: 'SUMA'
      },
      salida_consigna: {
        icon: '🤝',
        title: 'Salida de Consigna',
        description: 'Resta productos sueltos o cajas enviados en consigna a cliente',
        action: 'RESTA'
      },
      salida_consigna_bw: {
        icon: '🏢',
        title: 'Salida de Consigna BW (COL/MEX)',
        description: 'Resta productos o cajas enviados a consigna en instalaciones de Colombia o México',
        action: 'RESTA'
      },
      traslado_bodegas: {
        icon: '🔄',
        title: 'Traslado de Bodegas',
        description: 'Movimiento interno. No resta ni suma, solo mueve de ubicación',
        action: 'MUEVE'
      },
      ajuste: {
        icon: '⚙️',
        title: 'Ajuste de Inventario',
        description: 'Correcciones y reorganizaciones de stock',
        action: 'AJUSTA'
      }
    };

    return movementTypes[tipo] || {
      icon: '❓',
      title: 'Movimiento',
      description: '',
      action: ''
    };
  };

  // Obtener información del tipo de ajuste
  const getAdjustmentInfo = (tipo: string) => {
    const adjustmentTypes: Record<string, { title: string; description: string }> = {
      cuadrar_stock: {
        title: 'Cuadrar Stock',
        description: 'Cancela un movimiento para deshacer su acción (ej: restaurar caja inactiva)'
      },
      reubicar_caja: {
        title: 'Reubicar Caja',
        description: 'Cancela traslado incorrecto y mueve caja a ubicación correcta'
      },
      liberar_productos: {
        title: 'Liberar Productos de Caja',
        description: 'Quita productos de una caja y los pasa a sueltos'
      },
      meter_productos: {
        title: 'Meter Productos a Caja',
        description: 'Toma productos sueltos y los mete en una caja'
      },
      cambiar_tipo: {
        title: 'Cambiar Tipo de Stock',
        description: 'Clasifica productos como "damaged" (merma) para identificar productos dañados y excluirlos de operaciones'
      }
    };

    return adjustmentTypes[tipo] || { title: '', description: '' };
  };

  // ==========================================
  // MANEJO DEL FORMULARIO
  // ==========================================

  const handleAddItem = () => {
    // Validaciones
    if (!skuInput.trim()) {
      setError('El SKU/EAN es requerido');
      return;
    }

    if (!cantidadInput || Number(cantidadInput) <= 0) {
      setError('La cantidad debe ser mayor a 0');
      return;
    }

    if (!ubicacionInput) {
      setError('La ubicación es requerida');
      return;
    }

    if (tipoIngreso === 'caja' && !cajaInput.trim()) {
      setError('El código de caja es requerido');
      return;
    }

    // Buscar producto por SKU/EAN
    const producto = productos.find(p => 
      p.sku.toLowerCase() === skuInput.toLowerCase() || 
      p.ean?.toLowerCase() === skuInput.toLowerCase()
    );

    if (!producto) {
      setError('Producto no encontrado');
      return;
    }

    // Buscar ubicación
    const ubicacion = ubicaciones.find(u => u.id_ubicacion === Number(ubicacionInput));
    if (!ubicacion) {
      setError('Ubicación no válida');
      return;
    }

    // Crear item temporal
    const newItem: MovementItem = {
      id: Date.now(), // ID temporal
      sku: producto.sku,
      descripcion: producto.descripcion,
      cantidad: Number(cantidadInput),
      ubicacion_id: ubicacion.id_ubicacion,
      ubicacion_nombre: ubicacion.nombre,
      caja_codigo: tipoIngreso === 'caja' ? cajaInput.trim().toUpperCase() : null,
      tipo_stock: tipoStockInput
    };

    setTempItems([...tempItems, newItem]);
    setSuccess(`✅ ${producto.descripcion} agregado a la lista`);
    
    // Limpiar campos
    setSkuInput('');
    setCantidadInput('');
    setCajaInput('');
    
    // Auto-limpiar mensaje
    setTimeout(() => setSuccess(null), 2000);
  };

  const handleRemoveItem = (id: number) => {
    setTempItems(tempItems.filter(item => item.id !== id));
  };

  const handleSaveMovement = () => {
    if (tempItems.length === 0) {
      setError('Agrega al menos un item al movimiento');
      return;
    }

    if (!proveedorId) {
      setError('Selecciona un proveedor');
      return;
    }

    setLoading(true);

    // Simular guardado
    setTimeout(() => {
      setSuccess('✅ Movimiento guardado como PENDIENTE');
      setTempItems([]);
      setShowForm(false);
      setProveedorId('');
      setLoading(false);
      loadMovements();
      
      setTimeout(() => setSuccess(null), 3000);
    }, 500);
  };

  const handleCancelForm = () => {
    if (tempItems.length > 0) {
      if (!window.confirm('¿Seguro que quieres cancelar? Se perderán los items agregados.')) {
        return;
      }
    }
    
    setShowForm(false);
    setTempItems([]);
    setProveedorId('');
    setSkuInput('');
    setCantidadInput('');
    setUbicacionInput('');
    setCajaInput('');
  };

  // ==========================================
  // APROBAR/RECHAZAR MOVIMIENTO
  // ==========================================

  const handleApprove = (movimiento: Movement) => {
    if (!window.confirm(`¿Aprobar el movimiento #${movimiento.id_movimiento}?`)) {
      return;
    }

    setLoading(true);
    
    setTimeout(() => {
      setSuccess(`✅ Movimiento #${movimiento.id_movimiento} APROBADO. Stock actualizado.`);
      setLoading(false);
      loadMovements();
      
      setTimeout(() => setSuccess(null), 3000);
    }, 500);
  };

  const handleReject = (movimiento: Movement) => {
    const motivo = window.prompt(`¿Por qué rechazas el movimiento #${movimiento.id_movimiento}?`);
    
    if (!motivo || motivo.trim() === '') {
      setError('Debes proporcionar un motivo de rechazo');
      return;
    }

    setLoading(true);
    
    setTimeout(() => {
      setSuccess(`✅ Movimiento #${movimiento.id_movimiento} RECHAZADO. Motivo guardado.`);
      setLoading(false);
      loadMovements();
      
      setTimeout(() => setSuccess(null), 3000);
    }, 500);
  };

  // ==========================================
  // FORMATEAR FECHA
  // ==========================================

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div className="dashboard-home">
      <div className="dashboard-header">
        <div className="dashboard-title-section">
          <h1 className="dashboard-title">Movimientos de Inventario</h1>
          <p className="dashboard-subtitle">Registra entradas, salidas y ajustes de stock</p>
        </div>
        <div className="dashboard-actions">
          {!showForm ? (
            <Button
              onClick={() => setShowForm(true)}
              variant="primary"
              className="dashboard-action-btn-primary"
            >
              ➕ Nuevo Movimiento
            </Button>
          ) : (
            <Button
              onClick={handleCancelForm}
              variant="secondary"
              className="dashboard-action-btn-secondary"
            >
              ✕ Cancelar
            </Button>
          )}
        </div>
      </div>

      <div className="dashboard-content">
        {/* Mensajes de estado */}
        {error && (
          <div className="alert alert-error">
            <span>⚠️</span>
            {error}
            <button onClick={() => setError(null)} className="alert-close">×</button>
          </div>
        )}

        {success && (
          <div className="alert alert-success">
            <span>✅</span>
            {success}
            <button onClick={() => setSuccess(null)} className="alert-close">×</button>
          </div>
        )}

        {/* Formulario de Nuevo Movimiento */}
        {showForm && (
          <div className="movements-form-container">
            <div className="form-card">
              <h2 className="form-title">
                {getMovementInfo(tipoMovimiento).icon} Nuevo Movimiento
                {tipoMovimiento && ` - ${getMovementInfo(tipoMovimiento).title}`}
              </h2>

              {/* Paso 1: Seleccionar tipo de movimiento */}
              <div className="form-section">
                <h3 className="section-title">1. Tipo de Movimiento</h3>
                
                <div className="form-row">
                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>Tipo de Movimiento *</label>
                    <select
                      value={tipoMovimiento}
                      onChange={(e) => {
                        setTipoMovimiento(e.target.value);
                        setTipoAjuste(''); // Resetear submenu de ajustes
                      }}
                      className="form-select form-select-large"
                      required
                    >
                      <option value="">Selecciona el tipo de movimiento</option>
                      <option value="ingreso_mercancia">📥 Ingreso de Mercancía</option>
                      <option value="ventas">💰 Ventas</option>
                      <option value="devolucion">↩️ Devolución</option>
                      <option value="salida_full">📦 Salida de Mercancía para Full</option>
                      <option value="retiro_full">🔙 Retiro de Full</option>
                      <option value="salida_consigna">🤝 Salida de Consigna</option>
                      <option value="salida_consigna_bw">🏢 Salida de Consigna BW (COL/MEX)</option>
                      <option value="traslado_bodegas">🔄 Traslado de Bodegas</option>
                      <option value="ajuste">⚙️ Ajuste de Inventario</option>
                    </select>
                  </div>
                </div>

                {/* Mensaje descriptivo del movimiento */}
                {tipoMovimiento && (
                  <div className="movement-info-card">
                    <div className="info-header">
                      <span className="info-icon">{getMovementInfo(tipoMovimiento).icon}</span>
                      <div>
                        <h4 className="info-title">{getMovementInfo(tipoMovimiento).title}</h4>
                        <p className="info-description">{getMovementInfo(tipoMovimiento).description}</p>
                      </div>
                      <span className={`info-action action-${getMovementInfo(tipoMovimiento).action.toLowerCase()}`}>
                        {getMovementInfo(tipoMovimiento).action}
                      </span>
                    </div>
                  </div>
                )}

                {/* Submenu de ajustes */}
                {tipoMovimiento === 'ajuste' && (
                  <div className="form-row">
                    <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                      <label>Tipo de Ajuste *</label>
                      <select
                        value={tipoAjuste}
                        onChange={(e) => setTipoAjuste(e.target.value)}
                        className="form-select"
                        required
                      >
                        <option value="">Selecciona el tipo de ajuste</option>
                        <option value="cuadrar_stock">🔢 Cuadrar Stock</option>
                        <option value="reubicar_caja">📍 Reubicar Caja</option>
                        <option value="liberar_productos">🔓 Liberar Productos de Caja</option>
                        <option value="meter_productos">📥 Meter Productos a Caja</option>
                        <option value="cambiar_tipo">🏷️ Cambiar Tipo de Stock (Merma)</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Mensaje descriptivo del ajuste */}
                {tipoMovimiento === 'ajuste' && tipoAjuste && (
                  <div className="adjustment-info-card">
                    <div className="info-content">
                      <strong>{getAdjustmentInfo(tipoAjuste).title}:</strong>
                      <span>{getAdjustmentInfo(tipoAjuste).description}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Paso 2: Información del proveedor/origen */}
              {tipoMovimiento && tipoMovimiento !== 'ajuste' && (
                <div className="form-section">
                  <h3 className="section-title">2. Información General</h3>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label>
                        {tipoMovimiento === 'ingreso_mercancia' && 'Proveedor *'}
                        {tipoMovimiento === 'ventas' && 'Cliente / Canal'}
                        {tipoMovimiento === 'devolucion' && 'Cliente'}
                        {(tipoMovimiento === 'salida_full' || tipoMovimiento === 'retiro_full') && 'Plataforma Full'}
                        {(tipoMovimiento === 'salida_consigna' || tipoMovimiento === 'salida_consigna_bw') && 'Cliente / Destino'}
                        {tipoMovimiento === 'traslado_bodegas' && 'Motivo del Traslado'}
                      </label>
                      {tipoMovimiento === 'ingreso_mercancia' ? (
                        <select
                          value={proveedorId}
                          onChange={(e) => setProveedorId(e.target.value)}
                          className="form-select"
                          required
                        >
                          <option value="">Selecciona un proveedor</option>
                          {proveedores.map(p => (
                            <option key={p.id_proveedor} value={p.id_proveedor}>
                              {p.nombre}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Input
                          type="text"
                          value={proveedorId}
                          onChange={setProveedorId}
                          placeholder="Ingresa la información..."
                        />
                      )}
                    </div>

                    {/* Mostrar tipo de ingreso solo para ciertos movimientos */}
                    {(tipoMovimiento === 'ingreso_mercancia' || 
                      tipoMovimiento === 'devolucion' || 
                      tipoMovimiento === 'retiro_full') && (
                      <div className="form-group">
                        <label>Tipo de Ingreso *</label>
                        <div className="radio-group">
                          <label className="radio-option">
                            <input
                              type="radio"
                              name="tipoIngreso"
                              value="suelto"
                              checked={tipoIngreso === 'suelto'}
                              onChange={(e) => setTipoIngreso(e.target.value as TipoIngreso)}
                            />
                            <span>🏷️ Productos Sueltos</span>
                          </label>
                          <label className="radio-option">
                            <input
                              type="radio"
                              name="tipoIngreso"
                              value="caja"
                              checked={tipoIngreso === 'caja'}
                              onChange={(e) => setTipoIngreso(e.target.value as TipoIngreso)}
                            />
                            <span>📦 Caja con Productos</span>
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Paso 3: Agregar items */}
              {tipoMovimiento && (
                <div className="form-section">
                  <h3 className="section-title">3. Agregar Productos</h3>

                <div className="form-row">
                  {/* Si es caja, pedir código de caja primero */}
                  {tipoIngreso === 'caja' && (
                    <div className="form-group">
                      <label>Código de Caja *</label>
                      <Input
                        type="text"
                        value={cajaInput}
                        onChange={setCajaInput}
                        placeholder="Ej: CAJA-001"
                      />
                    </div>
                  )}

                  <div className="form-group">
                    <label>SKU / EAN del Producto *</label>
                    <Input
                      type="text"
                      value={skuInput}
                      onChange={setSkuInput}
                      placeholder="Escanea o escribe el código"
                    />
                  </div>

                  <div className="form-group">
                    <label>Cantidad *</label>
                    <Input
                      type="text"
                      value={cantidadInput}
                      onChange={setCantidadInput}
                      placeholder="0"
                    />
                  </div>

                  <div className="form-group">
                    <label>Ubicación *</label>
                    <select
                      value={ubicacionInput}
                      onChange={(e) => setUbicacionInput(e.target.value)}
                      className="form-select"
                    >
                      <option value="">Selecciona ubicación</option>
                      {ubicaciones.map(u => (
                        <option key={u.id_ubicacion} value={u.id_ubicacion}>
                          {u.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Tipo de Stock</label>
                    <select
                      value={tipoStockInput}
                      onChange={(e) => setTipoStockInput(e.target.value as any)}
                      className="form-select"
                    >
                      <option value="general">General</option>
                      <option value="reserva">Reserva</option>
                      <option value="damaged">Dañado</option>
                    </select>
                  </div>

                  <div className="form-group form-group-button">
                    <label>&nbsp;</label>
                    <Button
                      onClick={handleAddItem}
                      variant="secondary"
                      className="add-item-btn"
                    >
                      ➕ Agregar a Lista
                    </Button>
                  </div>
                </div>
                </div>
              )}

              {/* Lista temporal de items */}
              {tempItems.length > 0 && (
                <div className="form-section">
                  <h3 className="section-title">
                    4. Items a Procesar ({tempItems.length})
                  </h3>

                  <div className="temp-items-list">
                    <table className="temp-items-table">
                      <thead>
                        <tr>
                          <th>SKU</th>
                          <th>Producto</th>
                          <th>Cantidad</th>
                          <th>Ubicación</th>
                          <th>Caja</th>
                          <th>Tipo</th>
                          <th>Acción</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tempItems.map((item) => (
                          <tr key={item.id}>
                            <td className="sku-cell">{item.sku}</td>
                            <td>{item.descripcion}</td>
                            <td className="text-center">
                              <span className="quantity-badge">{item.cantidad}</span>
                            </td>
                            <td>
                              <span className="location-badge">{item.ubicacion_nombre}</span>
                            </td>
                            <td>
                              {item.caja_codigo ? (
                                <span className="box-badge">{item.caja_codigo}</span>
                              ) : (
                                <span className="loose-badge">Suelto</span>
                              )}
                            </td>
                            <td>
                              <span className={`type-badge type-${item.tipo_stock}`}>
                                {item.tipo_stock}
                              </span>
                            </td>
                            <td className="text-center">
                              <button
                                onClick={() => handleRemoveItem(item.id!)}
                                className="remove-btn"
                                title="Quitar de la lista"
                              >
                                🗑️
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    <div className="temp-items-summary">
                      <p>
                        <strong>Total de productos:</strong> {tempItems.length} |{' '}
                        <strong>Total de unidades:</strong>{' '}
                        {tempItems.reduce((sum, item) => sum + item.cantidad, 0)}
                      </p>
                    </div>
                  </div>

                  <div className="form-actions">
                    <Button
                      onClick={handleCancelForm}
                      variant="secondary"
                    >
                      Cancelar
                    </Button>
                    <Button
                      onClick={handleSaveMovement}
                      variant="primary"
                      disabled={loading}
                    >
                      {loading ? 'Guardando...' : '💾 Guardar como Pendiente'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tabla de Movimientos */}
        <div className="movements-list-container">
          <div className="list-header">
            <h2 className="list-title">Historial de Movimientos</h2>
            <span className="list-count">{movements.length} movimientos</span>
          </div>

          {loading && !showForm ? (
            <div className="loading-state">
              <div className="loading-spinner"></div>
              <p>Cargando movimientos...</p>
            </div>
          ) : movements.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📋</div>
              <h3>No hay movimientos registrados</h3>
              <p>Crea tu primer movimiento usando el botón de arriba</p>
            </div>
          ) : (
            <div className="movements-table">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Tipo</th>
                    <th>Estado</th>
                    <th>Proveedor</th>
                    <th>Items</th>
                    <th>Cantidad Total</th>
                    <th>Creado por</th>
                    <th>Fecha</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((mov) => (
                    <tr key={mov.id_movimiento} className={`movement-row status-${mov.estatus}`}>
                      <td className="id-cell">#{mov.id_movimiento}</td>
                      <td>
                        <span className={`type-badge type-${mov.tipo}`}>
                          {mov.tipo === 'ingreso' && '📥 Ingreso'}
                          {mov.tipo === 'salida' && '📤 Salida'}
                          {mov.tipo === 'transferencia' && '🔄 Transferencia'}
                          {mov.tipo === 'ajuste' && '⚙️ Ajuste'}
                        </span>
                      </td>
                      <td>
                        <span className={`status-badge status-${mov.estatus}`}>
                          {mov.estatus === 'pendiente' && '🟡 Pendiente'}
                          {mov.estatus === 'aprobado' && '✅ Aprobado'}
                          {mov.estatus === 'rechazado' && '❌ Rechazado'}
                        </span>
                      </td>
                      <td>{mov.proveedor_nombre || '-'}</td>
                      <td className="text-center">{mov.total_items}</td>
                      <td className="text-center">
                        <span className="quantity-badge">{mov.total_cantidad}</span>
                      </td>
                      <td>{mov.usuario_creador}</td>
                      <td className="date-cell">{formatDate(mov.created_at)}</td>
                      <td className="actions-cell">
                        {mov.estatus === 'pendiente' ? (
                          <div className="action-buttons">
                            <Button
                              onClick={() => handleApprove(mov)}
                              variant="primary"
                              className="action-btn-small"
                            >
                              ✓ Aprobar
                            </Button>
                            <Button
                              onClick={() => handleReject(mov)}
                              variant="danger"
                              className="action-btn-small"
                            >
                              ✕ Rechazar
                            </Button>
                          </div>
                        ) : mov.estatus === 'aprobado' ? (
                          <span className="action-text">Aprobado por {mov.aprobado_por}</span>
                        ) : (
                          <span className="action-text text-danger" title={mov.motivo_rechazo}>
                            Rechazado
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

