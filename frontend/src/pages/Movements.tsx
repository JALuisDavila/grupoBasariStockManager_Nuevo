import { useState, useEffect, useMemo, useRef, useCallback, startTransition } from 'react';
import { useDebounce } from '../hooks/useDebounce';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { BulkApprovalModal } from '../components/BulkApprovalModal';
import { BulkImportModal } from '../components/BulkImportModal';
import '../styles/Movements.css';
import '../styles/DashboardHome.css';
import { getAllMovimientos, autoAddItem, autoAddSaleItem, type AutoAddItemRequest, type AutoAddSaleItemRequest, type TipoMovimiento as ApiTipoMovimiento, type MovimientoResponse, type CreateMovimientosResponse } from '../api/movements.api';
import { getAllSuppliers } from '../api/suppliers.api';
import { apiClient } from '../api/client';
import { useAuth } from '../hooks/useAuth';
import { useCountry } from '../hooks/useCountry';
import { useTheme } from '../contexts/themeContext';
import { canApproveMovements, canCreateMovements } from '../utils/permissions';
import { getMovementOptions, getMovementLabel } from '../utils/movementLabels';
import type { ApiResponse } from '../types/auth';

// ==========================================
// INTERFACES
// ==========================================

interface MovementItem {
  id?: number; // ID temporal para la lista
  sku: string;
  ean?: string; // EAN del producto
  descripcion: string;
  marca?: string; // Marca del producto
  modelo?: string; // Modelo del producto
  cantidad: number;
  ubicacion_id: number;
  ubicacion_nombre: string;
  ubicacion_destino_id?: number; // Para traslados
  ubicacion_destino_nombre?: string; // Para traslados
  caja_codigo: string | null; // null = suelto
  caja_id: number | null; // ID numérico de la caja
  tipo_stock: 'general' | 'reserva' | 'damaged';
  stock_actual?: number; // Stock general actual del prto
  disponibilidad_futura?: number; // Stock después de aplicar este movimiento y los anteriores en la lista
  id_producto?: number; // ID del producto para cálculos
  showPlusOne?: boolean; // Para animación +1
}

interface Movement {
  id_movimiento: number;
  tipo: 'ingreso' | 'salida' | 'transferencia' | 'ajuste';
  tipo_movimiento: string; // Tipo específico (ventas, salida_full, etc.)
  tipo_ajuste?: string; // Tipo de ajuste específico (si es ajuste)
  estatus: 'pendiente' | 'aprobado' | 'rechazado';
  proveedor_id?: number;
  proveedor_nombre?: string;
  canal_nombre?: string;
  numero_envio_full?: string; // Número de envío Full (Amazon/ML)
  producto_sku?: string;
  producto_descripcion?: string;
  cantidad?: number;
  ubicacion_origen_nombre?: string;
  ubicacion_destino_nombre?: string;
  caja_origen_codigo?: string;
  caja_destino_codigo?: string;
  items: MovementItem[];
  total_items: number;
  total_cantidad: number;
  usuario_creador: string; // Nombre o email del usuario
  created_at: string;
  aprobado_por?: string; // Nombre o email del aprobador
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

interface Canal {
  id_canal: number;
  nombre: string;
  tipo: string;
  activo: boolean;
}

type TipoIngreso = 'suelto' | 'caja';

// Interfaces para búsqueda de stock
interface StockDisponible {
  id_ubicacion: number;
  ubicacion_nombre: string;
  cantidad_suelto: number;
  cajas: {
    id_caja: number;
    codigo_caja: string;
    cantidad: number;
    tipo: string;
  }[];
  es_bodega_oficina: boolean;
}

interface BusquedaStockResponse {
  producto: {
    id_producto: number;
    sku: string;
    ean?: string;
    descripcion: string;
  };
  stock_total: number;
  stock_disponible: StockDisponible[];
  ubicacion_recomendada?: StockDisponible;
  stock_damaged?: StockDisponible[]; // Stock damaged disponible cuando no hay stock general
  tiene_stock_damaged?: boolean; // Flag para indicar si hay stock damaged
}

interface ProductoEnCaja {
  id_producto: number;
  sku: string;
  ean?: string;
  descripcion: string;
  cantidad: number;
  tipo: string;
}

interface CajaBusqueda {
  id_caja: number;
  codigo_caja: string;
  id_ubicacion: number;
  ubicacion_nombre: string;
  estatus: string;
  productos?: ProductoEnCaja[];
  es_mixta?: boolean;
  total_productos?: number;
}

interface BusquedaCajaResponse {
  caja: CajaBusqueda;
  productos: ProductoEnCaja[];
  total_productos: number;
  es_mixta: boolean;
}

// ==========================================
// CONSTANTES
// ==========================================

// Movimientos de salida que usan la misma lógica (búsqueda inteligente, reservas, POS, cajas)
const MOVIMIENTOS_SALIDA = ['ventas', 'salida_full', 'salida_consigna', 'salida_consigna_bw', 'salida_mexico'];

// Movimientos de ingreso de mercancía (México y Colombia)
const MOVIMIENTOS_INGRESO_MERCANCIA = ['ingreso_mercancia', 'ingreso_china', 'ingreso_mexico_col', 'compra_nacional'];

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================

export function Movements() {
  // Obtener usuario actual y país
  const { authenticatedUser } = useAuth();
  const { paisSeleccionado } = useCountry();
  const { theme } = useTheme();
  const isDarkMode = theme === 'dark';
  
  // Obtener opciones de movimiento según el país
  const movementOptions = getMovementOptions(paisSeleccionado);
  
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
  const [canalId, setCanalId] = useState(''); // Canal seleccionado
  const [numeroEnvioFull, setNumeroEnvioFull] = useState(''); // Número de envío Full
  // Motivo general del movimiento (se usa principalmente en traslado entre bodegas)
  const [motivoMovimiento, setMotivoMovimiento] = useState('');
  const [tipoIngreso, setTipoIngreso] = useState<TipoIngreso>('suelto');
  
  // Campos del item actual
  const [skuInput, setSkuInput] = useState('');
  const [cantidadInput, setCantidadInput] = useState('');
  const [ubicacionInput, setUbicacionInput] = useState('');
  const [ubicacionDestinoInput, setUbicacionDestinoInput] = useState(''); // Para traslados
  const [cajaInput, setCajaInput] = useState('');
  const [tipoStockInput, setTipoStockInput] = useState<'general' | 'reserva' | 'damaged'>('general');
  
  // Estados para búsqueda de productos
  const [productoEncontrado, setProductoEncontrado] = useState<Producto | null>(null);
  const [buscandoProducto, setBuscandoProducto] = useState(false);
  const [errorProducto, setErrorProducto] = useState<string | null>(null);
  
  // Estados para stock disponible (Ventas)
  const [stockDisponible, setStockDisponible] = useState<StockDisponible[] | null>(null);
  const [ubicacionRecomendada, setUbicacionRecomendada] = useState<StockDisponible | null>(null);
  const [stockGeneral, setStockGeneral] = useState<number>(0); // Stock general total del producto
  
  // Estados para reporte
  const [downloadingReport, setDownloadingReport] = useState(false);
  const [showReportConfigModal, setShowReportConfigModal] = useState(false);
  const [reportFechaInicio, setReportFechaInicio] = useState('');
  const [reportFechaFin, setReportFechaFin] = useState('');
  const [reportIncluirExternos, setReportIncluirExternos] = useState(true);
  const [reportIncluirInternos, setReportIncluirInternos] = useState(true);
  const [reportIncluirAjustes, setReportIncluirAjustes] = useState(true);
  const [reportNumeroEnvioFull, setReportNumeroEnvioFull] = useState('');
  
  // Estados para Sistema POS (escaneo 1 a 1)
  const [modoEscaneo, setModoEscaneo] = useState(false);
  const [eanEscaneo, setEanEscaneo] = useState('');
  
  // Estados para autodetección de escáner
  const lastKeyPressTimeRef = useRef<number>(0);
  const scannerDetectedRef = useRef<boolean>(false);
  const modoEscaneoUpdateTimeoutRef = useRef<number | null>(null); // Para evitar múltiples actualizaciones
  
  // Estados para búsqueda de cajas (Ventas + Caja)
  const [cajaEncontrada, setCajaEncontrada] = useState<CajaBusqueda | null>(null);
  const [productosCaja, setProductosCaja] = useState<ProductoEnCaja[]>([]);
  const [showModalCajaMixta, setShowModalCajaMixta] = useState(false);
  const [productoSeleccionadoCaja, setProductoSeleccionadoCaja] = useState<ProductoEnCaja | null>(null);

  // Estados para modales de ventas (múltiples cajas y otras ubicaciones)
  const [showModalMultiplesCajas, setShowModalMultiplesCajas] = useState(false);
  const [cajasDisponibles, setCajasDisponibles] = useState<{ id_caja: number; codigo_caja: string; cantidad: number }[]>([]);
  const [filtroCodigoCaja, setFiltroCodigoCaja] = useState('');
  const [showModalOtrasUbicaciones, setShowModalOtrasUbicaciones] = useState(false);
  const [ubicacionesDisponibles, setUbicacionesDisponibles] = useState<StockDisponible[]>([]);
  const [ubicacionSeleccionadaModal, setUbicacionSeleccionadaModal] = useState<StockDisponible | null>(null);
  const [mostrandoCajasUbicacion, setMostrandoCajasUbicacion] = useState(false);
  
  // Estados para modal no bloqueante de productos de caja (salida_full/consigna)
  const [showInfoCaja, setShowInfoCaja] = useState(false);
  const [infoCajaData, setInfoCajaData] = useState<{ codigo_caja: string; productos: ProductoEnCaja[] } | null>(null);
  
  // Estados para modal bloqueante de selección de productos en caja mixta (salida_full/consigna)
  const [showModalCajaMixtaSalida, setShowModalCajaMixtaSalida] = useState(false);
  const [cajaMixtaData, setCajaMixtaData] = useState<{ caja: CajaBusqueda; productos: ProductoEnCaja[] } | null>(null);
  const [productosSeleccionadosCajaMixta, setProductosSeleccionadosCajaMixta] = useState<Map<number, { seleccionado: boolean; cantidad: number; maxCantidad: number }>>(new Map());
  // Variables para escaneo de cantidad en cajas (por ahora solo usamos los setters)
  const [, setCantidadEscaneadaCaja] = useState(0);
  const [, setSkuEscaneadoCaja] = useState('');
  const [, setCajaSeleccionadaParaEscaneo] = useState<{ id_caja: number; codigo_caja: string; cantidad: number; id_ubicacion: number; ubicacion_nombre: string } | null>(null);

  // Estado para modal de aprobación masiva
  const [showBulkApprovalModal, setShowBulkApprovalModal] = useState(false);
  
  // Estado para modal de importación masiva
  const [showBulkImportModal, setShowBulkImportModal] = useState(false);

  // Lista temporal de items
  const [tempItems, setTempItems] = useState<MovementItem[]>([]);

  // Catálogos
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [canales, setCanales] = useState<Canal[]>([]);
  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);

  // ==========================================
  // ESTADOS DE FILTROS (AUDITORÍA)
  // ==========================================
  const [showFilters, setShowFilters] = useState(false);
  const [filtroTipoMovimiento, setFiltroTipoMovimiento] = useState('');
  const [filtroFechaInicio, setFiltroFechaInicio] = useState('');
  const [filtroFechaFin, setFiltroFechaFin] = useState('');
  const [filtroUsuarioCreador, setFiltroUsuarioCreador] = useState('');
  const [filtroUsuarioAprobador, setFiltroUsuarioAprobador] = useState('');
  const [filtroNumeroEnvio, setFiltroNumeroEnvio] = useState('');
  const [filtroEstatus, setFiltroEstatus] = useState('');
  const [filtroCanal, setFiltroCanal] = useState('');
  const [filtroProveedor, setFiltroProveedor] = useState('');

  // ==========================================
  // CARGAR DATOS INICIALES
  // ==========================================

  // ==========================================
  // SISTEMA DE PREFERENCIAS (localStorage)
  // ==========================================
  const getMovementPreferences = (tipoMov: string) => {
    try {
      const prefs = localStorage.getItem('movement_preferences');
      if (prefs) {
        const parsed = JSON.parse(prefs);
        return parsed[tipoMov] || {};
      }
    } catch (error) {
      console.error('Error al leer preferencias:', error);
    }
    return {};
  };

  // Ref para evitar guardar preferencias demasiado frecuentemente
  const savePreferencesTimeoutRef = useRef<number | null>(null);
  
  // Handlers optimizados con useCallback para evitar re-crear funciones
  const handleProveedorChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    setProveedorId(e.target.value);
  }, []);
  
  const handleCanalChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    setCanalId(e.target.value);
  }, []);
  
  const handleUbicacionChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    setUbicacionInput(e.target.value);
  }, []);
  
  interface MovementPreferences {
    proveedor_id?: number;
    canal_id?: number;
    ubicacion_id?: number;
    tipo_ingreso?: TipoIngreso;
    tipo_stock?: 'general' | 'reserva' | 'damaged';
  }

  const saveMovementPreferences = useCallback((tipoMov: string, prefs: MovementPreferences) => {
    // Limpiar timeout anterior si existe
    if (savePreferencesTimeoutRef.current) {
      clearTimeout(savePreferencesTimeoutRef.current);
    }
    
    // Guardar con debounce de 1 segundo para evitar escrituras excesivas
    savePreferencesTimeoutRef.current = window.setTimeout(() => {
      try {
        const existing = localStorage.getItem('movement_preferences');
        const allPrefs: Record<string, MovementPreferences> = existing
          ? (JSON.parse(existing) as Record<string, MovementPreferences>)
          : {};
        allPrefs[tipoMov] = { ...allPrefs[tipoMov], ...prefs };
        localStorage.setItem('movement_preferences', JSON.stringify(allPrefs));
      } catch (error) {
        console.error('Error al guardar preferencias:', error);
      }
    }, 1000);
  }, []);

  useEffect(() => {
    loadMovements();
    loadCatalogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Atajo de teclado para abrir formulario (Ctrl+Shift+M / Cmd+Shift+M)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Solo si no está en un input, textarea o select
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
        return;
      }
      
      // Ctrl+Shift+M (Windows) o Cmd+Shift+M (Mac) para abrir formulario
      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const modifierKey = isMac ? e.metaKey : e.ctrlKey;
      
      if ((e.key === 'm' || e.key === 'M') && modifierKey && e.shiftKey) {
        if (!showForm && canCreateMovements(authenticatedUser?.rol)) {
          e.preventDefault();
          setShowForm(true);
          // Auto-focus en el select de tipo de movimiento después de un pequeño delay
          setTimeout(() => {
            const selectElement = document.querySelector('select[value=""]') as HTMLSelectElement;
            if (selectElement) {
              selectElement.focus();
            }
          }, 100);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showForm, authenticatedUser]);

  // Memoizar búsquedas frecuentes en catálogos para evitar recalcular en cada render
  const bodegaOficinaMemo = useMemo(() => {
    return ubicaciones.find(u => u.id_ubicacion === 4);
  }, [ubicaciones]);
  
  // Memoizar mapas de catálogos para búsquedas O(1) en lugar de O(n)
  const proveedoresMap = useMemo(() => {
    const map = new Map<number, typeof proveedores[0]>();
    proveedores.forEach(p => map.set(p.id_proveedor, p));
    return map;
  }, [proveedores]);
  
  const canalesMap = useMemo(() => {
    const map = new Map<number, typeof canales[0]>();
    canales.forEach(c => map.set(c.id_canal, c));
    return map;
  }, [canales]);
  
  const ubicacionesMap = useMemo(() => {
    const map = new Map<number, typeof ubicaciones[0]>();
    ubicaciones.forEach(u => map.set(u.id_ubicacion, u));
    return map;
  }, [ubicaciones]);

  // Auto-cargar preferencias cuando cambia el tipo de movimiento
  // OPTIMIZADO: Usa React.startTransition y mapas memoizados para búsquedas O(1)
  useEffect(() => {
    // Solo ejecutar si el formulario está abierto y hay un tipo de movimiento
    if (!showForm || !tipoMovimiento) return;
    
    // Verificar que los catálogos estén cargados antes de intentar auto-seleccionar
    if (proveedores.length === 0 && canales.length === 0 && ubicaciones.length === 0) return;
    
    // Usar requestIdleCallback o setTimeout para diferir los updates y evitar bloquear el render
    const scheduleUpdate = (callback: () => void) => {
      if (typeof requestIdleCallback !== 'undefined') {
        requestIdleCallback(callback, { timeout: 100 });
      } else {
        setTimeout(callback, 0);
      }
    };
    
    scheduleUpdate(() => {
      startTransition(() => {
        const prefs = getMovementPreferences(tipoMovimiento);
        
        // Usar mapas para búsquedas O(1) en lugar de O(n) con find()
        const proveedorExiste = MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) && prefs.proveedor_id
          ? proveedoresMap.get(prefs.proveedor_id)
          : null;
        
        const canalExiste = (MOVIMIENTOS_SALIDA.includes(tipoMovimiento) || tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full') && prefs.canal_id
          ? canalesMap.get(prefs.canal_id)
          : null;
        
        const ubicacionExiste = prefs.ubicacion_id
          ? ubicacionesMap.get(prefs.ubicacion_id)
          : null;
        
        // Batch de updates: hacer todos los setState en un solo ciclo dentro de startTransition
        if (proveedorExiste && proveedorId !== proveedorExiste.id_proveedor.toString()) {
          setProveedorId(proveedorExiste.id_proveedor.toString());
        }
        
        if (canalExiste && canalId !== canalExiste.id_canal.toString()) {
          setCanalId(canalExiste.id_canal.toString());
        }
        
        // Ubicación
        if (tipoMovimiento === 'ventas') {
          if (ubicacionInput !== '4') {
            setUbicacionInput('4');
          }
        } else if (ubicacionExiste && ubicacionInput !== ubicacionExiste.id_ubicacion.toString()) {
          setUbicacionInput(ubicacionExiste.id_ubicacion.toString());
        } else if (bodegaOficinaMemo && (MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) || tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full') && ubicacionInput !== '4') {
          setUbicacionInput('4');
        }
        
        // Tipo de ingreso
        if (tipoMovimiento === 'ventas' && tipoIngreso !== 'suelto') {
          setTipoIngreso('suelto');
        } else if (prefs.tipo_ingreso && tipoIngreso !== prefs.tipo_ingreso) {
          setTipoIngreso(prefs.tipo_ingreso);
        } else if ((tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full') && tipoIngreso !== 'suelto') {
          setTipoIngreso('suelto');
        }
        
        // Tipo de stock
        if (tipoStockInput !== 'general') {
          setTipoStockInput('general');
        }
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tipoMovimiento, showForm, proveedoresMap, canalesMap, ubicacionesMap, bodegaOficinaMemo]); // Incluir mapas memoizados

  const loadMovements = async () => {
    setLoading(true);
    
    try {
      const response = await getAllMovimientos();
      
      if (response.success && response.data) {
        // Mapear los movimientos de la API al formato local
        const movimientosFormateados: Movement[] = response.data.map(mov => ({
          id_movimiento: mov.id_movimiento,
          tipo: mapTipoMovimiento(mov.tipo_movimiento),
          tipo_movimiento: mov.tipo_movimiento, // Guardar el tipo específico
          tipo_ajuste: mov.tipo_ajuste || undefined, // Guardar el tipo de ajuste si existe
          estatus: mov.estado,
          proveedor_id: mov.id_proveedor || undefined,
          proveedor_nombre: mov.proveedor_nombre,
          canal_nombre: mov.canal_nombre,
          numero_envio_full: mov.numero_envio_full || undefined, // ✅ Número de envío Full
          producto_sku: mov.producto_sku,
          producto_descripcion: mov.producto_descripcion,
          cantidad: mov.cantidad,
          ubicacion_origen_nombre: mov.ubicacion_origen_nombre,
          ubicacion_destino_nombre: mov.ubicacion_destino_nombre,
          caja_origen_codigo: mov.caja_origen_codigo,
          caja_destino_codigo: mov.caja_destino_codigo,
          items: [], // Por ahora vacío (cada movimiento es 1 item en la nueva estructura)
          total_items: 1, // Por ahora 1, ya que cada movimiento es un item
          total_cantidad: mov.cantidad,
          usuario_creador: mov.creado_por_nombre || mov.creado_por_email || mov.creado_por || '-',
          created_at: mov.fecha_creacion,
          aprobado_por: mov.aprobado_por_nombre || mov.aprobado_por_email || mov.aprobado_por || undefined,
          aprobado_at: mov.fecha_aprobacion || undefined,
          motivo_rechazo: mov.motivo || undefined
        }));
        
        setMovements(movimientosFormateados);
      } else {
        setError(response.message || 'Error al cargar movimientos');
        setMovements([]);
      }
    } catch (error) {
      console.error('Error al cargar movimientos:', error);
      setError('Error al cargar movimientos');
      setMovements([]);
    } finally {
      setLoading(false);
    }
  };
  
  // Helper para mapear tipo de movimiento de la API al formato local
  const mapTipoMovimiento = (tipo: string): 'ingreso' | 'salida' | 'transferencia' | 'ajuste' => {
    // Tipos de ingreso (incluye nuevos de Colombia)
    if (MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipo) || tipo === 'devolucion' || tipo === 'retiro_full') {
      return 'ingreso';
    }
    // Tipos de salida (incluye salida_mexico de Colombia)
    if (MOVIMIENTOS_SALIDA.includes(tipo)) {
      return 'salida';
    }
    if (tipo === 'traslado_bodegas') {
      return 'transferencia';
    }
    return 'ajuste';
  };

  // ==========================================
  // LÓGICA DE FILTRADO COMBINADO
  // ==========================================
  
  const movimientosFiltrados = useMemo(() => {
    let resultado = [...movements];

    // Filtro por tipo de movimiento
    if (filtroTipoMovimiento) {
      resultado = resultado.filter(mov => mov.tipo_movimiento === filtroTipoMovimiento);
    }

    // Filtro por estado
    if (filtroEstatus) {
      resultado = resultado.filter(mov => mov.estatus === filtroEstatus);
    }

    // Filtro por fecha inicio
    if (filtroFechaInicio) {
      resultado = resultado.filter(mov => {
        const fechaMov = new Date(mov.created_at).toISOString().split('T')[0];
        return fechaMov >= filtroFechaInicio;
      });
    }

    // Filtro por fecha fin
    if (filtroFechaFin) {
      resultado = resultado.filter(mov => {
        const fechaMov = new Date(mov.created_at).toISOString().split('T')[0];
        return fechaMov <= filtroFechaFin;
      });
    }

    // Filtro por usuario creador (busca en el nombre/email)
    if (filtroUsuarioCreador) {
      const searchTerm = filtroUsuarioCreador.toLowerCase();
      resultado = resultado.filter(mov => 
        mov.usuario_creador?.toLowerCase().includes(searchTerm)
      );
    }

    // Filtro por usuario aprobador (busca en el nombre/email)
    if (filtroUsuarioAprobador) {
      const searchTerm = filtroUsuarioAprobador.toLowerCase();
      resultado = resultado.filter(mov => 
        mov.aprobado_por?.toLowerCase().includes(searchTerm)
      );
    }

    // Filtro por número de envío
    if (filtroNumeroEnvio) {
      const searchTerm = filtroNumeroEnvio.toLowerCase();
      resultado = resultado.filter(mov => 
        mov.numero_envio_full?.toLowerCase().includes(searchTerm)
      );
    }

    // Filtro por canal
    if (filtroCanal) {
      resultado = resultado.filter(mov => mov.canal_nombre === filtroCanal);
    }

    // Filtro por proveedor
    if (filtroProveedor) {
      resultado = resultado.filter(mov => mov.proveedor_nombre === filtroProveedor);
    }

    return resultado;
  }, [
    movements,
    filtroTipoMovimiento,
    filtroEstatus,
    filtroFechaInicio,
    filtroFechaFin,
    filtroUsuarioCreador,
    filtroUsuarioAprobador,
    filtroNumeroEnvio,
    filtroCanal,
    filtroProveedor
  ]);

  // ==========================================
  // HELPERS
  // ==========================================

  // Helper para obtener el label específico del tipo de movimiento
  const obtenerLabelTipoMovimiento = (tipoMovimiento: string, tipoAjuste?: string): string => {
    // Si es un ajuste, mostrar el tipo de ajuste específico
    if (tipoMovimiento === 'ajuste' && tipoAjuste) {
      const ajustesLabels: Record<string, string> = {
        'liberar_productos': '⚙️ Liberar Productos',
        'meter_productos': '⚙️ Meter Productos',
        'cambiar_tipo': '⚙️ Cambiar Tipo (Merma)',
        'vaciar_caja_abastecimiento': '⚙️ Vaciar Caja por Abastecimiento',
        'editar_stock_directo': '⚙️ Editar Cantidad en Stock'
      };
      return ajustesLabels[tipoAjuste] || `⚙️ Ajuste - ${tipoAjuste}`;
    }
    
    // Para otros tipos, usar la función del helper
    return getMovementLabel(tipoMovimiento, paisSeleccionado);
  };

  const loadCatalogs = async () => {
    try {
      // OPTIMIZACIÓN: Cargar todos los catálogos en paralelo para reducir tiempo total
      const [suppliersResponse, canalesResponse, ubicacionesResponse, productosResponse] = await Promise.all([
        getAllSuppliers().catch(() => ({ success: false, data: null })),
        apiClient.get('/products/channels/all').catch(() => ({ data: null })),
        apiClient.get('/inventory/locations').catch(() => ({ data: null })),
        apiClient.get('/products').catch(() => ({ data: null }))
      ]);

      // Procesar proveedores
      if (suppliersResponse.success && suppliersResponse.data) {
        const proveedoresActivos = suppliersResponse.data.filter(p => p.activo);
        setProveedores(proveedoresActivos.map(p => ({
          id_proveedor: p.id_proveedor,
          nombre: p.nombre
        })));
      }

      // Procesar canales
      if (canalesResponse && canalesResponse.data && Array.isArray(canalesResponse.data)) {
        const canalesActivos = canalesResponse.data.filter((c: Canal) => c.activo);
        setCanales(canalesActivos);
      }

      // Procesar ubicaciones
      if (ubicacionesResponse && ubicacionesResponse.data) {
        const ubicacionesActivas = ubicacionesResponse.data.filter((u: {activa: boolean}) => u.activa);
        setUbicaciones(ubicacionesActivas.map((u: {id_ubicacion: number; nombre: string}) => ({
          id_ubicacion: u.id_ubicacion,
          nombre: u.nombre
        })));
      }

      // Procesar productos (solo los activos) - Este puede ser pesado, cargar después
      if (productosResponse && productosResponse.data) {
        const productosActivos = productosResponse.data.filter((p: {estatus: string}) => p.estatus === 'activo');
        setProductos(productosActivos.map((p: {id_producto: number; sku: string; ean?: string; descripcion: string}) => ({
          id_producto: p.id_producto,
          sku: p.sku,
          ean: p.ean,
          descripcion: p.descripcion
        })));
      }
    } catch (error) {
      console.error('Error al cargar catálogos:', error);
      setError('Error al cargar catálogos');
    }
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
      // Tipos específicos de Colombia (usan misma lógica que ingreso_mercancia)
      ingreso_china: {
        icon: '🇨🇳',
        title: 'China - Ingreso de Mercancía',
        description: 'Suma stock y añade nuevos registros de cajas (desde China)',
        action: 'SUMA'
      },
      ingreso_mexico_col: {
        icon: '🇲🇽',
        title: 'México - Ingreso de Mercancía',
        description: 'Suma stock y añade nuevos registros de cajas (desde México)',
        action: 'SUMA'
      },
      compra_nacional: {
        icon: '🏠',
        title: 'Compra Nacional',
        description: 'Suma stock y añade nuevos registros de cajas (compra local)',
        action: 'SUMA'
      },
      ventas: {
        icon: '💰',
        title: 'Ventas',
        description: 'Resta stock de sueltos o cajas. Si no existen productos sueltos, resta de cajas',
        action: 'RESTA'
      },
      // Tipo específico de Colombia (usa misma lógica que ventas)
      salida_mexico: {
        icon: '🚚',
        title: 'MEX Salida Para México',
        description: 'Resta stock para envío a México (sin número de guía)',
        action: 'RESTA'
      },
      devolucion: {
        icon: '↩️',
        title: 'Devolución',
        description: 'Devolución de productos por clientes',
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
      title: getMovementLabel(tipo, paisSeleccionado) || 'Movimiento',
      description: '',
      action: ''
    };
  };

  // Obtener información del tipo de ajuste
  const getAdjustmentInfo = (tipo: string) => {
    const adjustmentTypes: Record<string, { title: string; description: string }> = {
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
      },
      vaciar_caja_abastecimiento: {
        title: 'Vaciar Caja por Abastecimiento',
        description: 'Vacía completamente una caja, elimina todo su contenido y la marca como inactiva. Útil para abastecer puntos de venta. Se ejecuta automáticamente sin aprobación.'
      },
      editar_stock_directo: {
        title: 'Editar Cantidad en Stock',
        description: 'Activa el modo de edición manual de cantidades en la vista de Stock Individual. Solo sirve como historial/toggle, no mueve stock automáticamente.'
      }
    };

    return adjustmentTypes[tipo] || { title: '', description: '' };
  };

  // ==========================================
  // AUTO-AGREGAR PARA VENTAS (usando backend)
  // ==========================================
  
  // Función legacy (ya no se usa, la lógica de ventas está en el backend vía autoAddSaleItem)
  // Se mantiene por compatibilidad, pero sin parámetros para evitar warnings de variables no usadas
  const autoAgregarVentaSuelto = async (): Promise<void> => {
    return;
  };

  // ==========================================
  // BÚSQUEDA DE PRODUCTOS
  // ==========================================

  const buscarProducto = async (sku: string) => {
    if (!sku.trim()) {
      setErrorProducto('Ingresa un SKU o EAN');
      return;
    }

    // Evitar búsquedas duplicadas
    if (buscandoProducto) {
      return;
    }

    // Batch de setState para evitar múltiples re-renders
    setBuscandoProducto(true);
    setErrorProducto(null);
    setProductoEncontrado(null);
    setStockDisponible(null);
    setUbicacionRecomendada(null);
    setStockGeneral(0);

    try {
      // Si es movimiento de salida o traslado, buscar con información de stock
      if (MOVIMIENTOS_SALIDA.includes(tipoMovimiento) || tipoMovimiento === 'traslado_bodegas') {
        // ==========================================
        // VENTAS: Usar endpoint del backend con lógica de priorización
        // ==========================================
        if (tipoMovimiento === 'ventas') {
          if (!canalId) {
            setErrorProducto('Selecciona un canal primero');
            setBuscandoProducto(false);
            return;
          }
          
          // Llamar al backend para auto-agregar item de venta
          const request: AutoAddSaleItemRequest = {
            sku: sku.trim(),
            id_canal: parseInt(canalId),
            items_temporales: tempItems.map(item => ({
              sku: item.sku,
              id_ubicacion: item.ubicacion_id,
              codigo_caja: item.caja_codigo || null
            }))
          };
          
          const result = await autoAddSaleItem(request);
          
          // DEBUG: Log para verificar respuesta
          console.log('🔍 [DEBUG VENTAS] Respuesta de autoAddSaleItem:', result);
          console.log('🔍 [DEBUG VENTAS] result.success:', result.success);
          console.log('🔍 [DEBUG VENTAS] result.tipo_resultado:', result.tipo_resultado);
          console.log('🔍 [DEBUG VENTAS] result.tiene_stock_damaged:', result.tiene_stock_damaged);
          console.log('🔍 [DEBUG VENTAS] result.stock_damaged:', result.stock_damaged);
          console.log('🔍 [DEBUG VENTAS] result.stock_damaged?.length:', result.stock_damaged?.length);
          
          if (result.success) {
            // Si hay stock damaged disponible, preguntar al usuario
            if (result.tipo_resultado === 'stock_damaged' && result.tiene_stock_damaged && result.stock_damaged && result.stock_damaged.length > 0) {
              console.log('✅ [DEBUG VENTAS] Detectado stock damaged, mostrando confirmación...');
              
              // Calcular total de stock damaged
              const totalDamaged = result.stock_damaged.reduce((sum, ub) => {
                const sueltosTotal = ub.cantidad_suelto;
                const cajasTotal = ub.cajas.reduce((s, c) => s + c.cantidad, 0);
                return sum + sueltosTotal + cajasTotal;
              }, 0);
              
              // Preguntar al usuario si desea sacar por merma/validación
              const confirmarDamaged = window.confirm(
                `⚠️ No hay stock general disponible.\n\n` +
                `Sin embargo, hay ${totalDamaged} unidad(es) en merma (damaged).\n\n` +
                `¿Deseas sacar este producto por merma/validación?`
              );
              
              if (confirmarDamaged) {
                // Usar la primera ubicación con stock damaged disponible
                const ubicacionDamaged = result.stock_damaged[0];
                
                // Si hay sueltos, usar sueltos; si no, usar la primera caja
                if (ubicacionDamaged.cantidad_suelto > 0) {
                  // Agregar como suelto damaged
                  const newItem: MovementItem = {
                    id: Date.now() + Math.random(),
                    sku: sku.trim(),
                    ean: undefined, // Se obtendrá del producto
                    descripcion: '', // Se obtendrá del producto
                    cantidad: 1,
                    ubicacion_id: ubicacionDamaged.id_ubicacion,
                    ubicacion_nombre: ubicacionDamaged.ubicacion_nombre,
                    caja_codigo: null,
                    caja_id: null,
                    tipo_stock: 'damaged', // IMPORTANTE: tipo_stock = 'damaged'
                    stock_actual: ubicacionDamaged.cantidad_suelto,
                    disponibilidad_futura: ubicacionDamaged.cantidad_suelto - 1,
                    id_producto: 0 // Se actualizará
                  };
                  
                  // Buscar información del producto
                  const productoResponse = await apiClient.get(`/inventory/search/${sku.trim()}`) as ApiResponse<BusquedaStockResponse>;
                  if (productoResponse && productoResponse.success && productoResponse.data) {
                    newItem.id_producto = productoResponse.data.producto.id_producto;
                    newItem.sku = productoResponse.data.producto.sku;
                    newItem.ean = productoResponse.data.producto.ean;
                    newItem.descripcion = productoResponse.data.producto.descripcion;
                  }
                  
                  setTempItems([...tempItems, newItem]);
                  setSuccess(`✅ Producto agregado por merma (damaged) - ${newItem.descripcion || sku.trim()}`);
                  setTimeout(() => setSuccess(null), 3000);
                  
                  // Limpiar búsqueda
                  setSkuInput('');
                  setProductoEncontrado(null);
                  setErrorProducto(null);
                  setUbicacionRecomendada(null);
                  
                  // Auto-focus en SKU
                  setTimeout(() => {
                    const skuInputElement = document.querySelector('input[placeholder*="SKU"], input[placeholder*="EAN"]') as HTMLInputElement;
                    if (skuInputElement) {
                      skuInputElement.focus();
                    }
                  }, 100);
                } else if (ubicacionDamaged.cajas.length > 0) {
                  // Si hay cajas, usar la primera caja
                  const primeraCaja = ubicacionDamaged.cajas[0];
                  
                  // Buscar información completa de la caja
                  const cajaResponse = await apiClient.get(`/inventory/search-box/${primeraCaja.codigo_caja}`) as ApiResponse<any>;
                  
                  if (cajaResponse && cajaResponse.success && cajaResponse.data) {
                    const productoEnCaja = cajaResponse.data.productos.find((p: ProductoEnCaja) => p.sku === sku.trim());
                    
                    if (productoEnCaja) {
                      const newItem: MovementItem = {
                        id: Date.now() + Math.random(),
                        sku: productoEnCaja.sku,
                        ean: productoEnCaja.ean,
                        descripcion: productoEnCaja.descripcion,
                        cantidad: 1,
                        ubicacion_id: ubicacionDamaged.id_ubicacion,
                        ubicacion_nombre: ubicacionDamaged.ubicacion_nombre,
                        caja_codigo: primeraCaja.codigo_caja,
                        caja_id: primeraCaja.id_caja,
                        tipo_stock: 'damaged', // IMPORTANTE: tipo_stock = 'damaged'
                        stock_actual: productoEnCaja.cantidad,
                        disponibilidad_futura: productoEnCaja.cantidad - 1,
                        id_producto: productoEnCaja.id_producto
                      };
                      
                      setTempItems([...tempItems, newItem]);
                      setSuccess(`✅ Producto agregado por merma (damaged) desde caja ${primeraCaja.codigo_caja} - ${productoEnCaja.descripcion}`);
                      setTimeout(() => setSuccess(null), 3000);
                      
                      // Limpiar búsqueda
                      setSkuInput('');
                      setProductoEncontrado(null);
                      setErrorProducto(null);
                      setUbicacionRecomendada(null);
                      
                      // Auto-focus en SKU
                      setTimeout(() => {
                        const skuInputElement = document.querySelector('input[placeholder*="SKU"], input[placeholder*="EAN"]') as HTMLInputElement;
                        if (skuInputElement) {
                          skuInputElement.focus();
                        }
                      }, 100);
                    }
                  }
                }
                
                setBuscandoProducto(false);
                return;
              } else {
                // Usuario canceló
                console.log('❌ [DEBUG VENTAS] Usuario canceló la confirmación de stock damaged');
                setErrorProducto('No hay stock general disponible para este producto');
                setBuscandoProducto(false);
                return;
              }
            }
            
            if (result.tipo_resultado === 'suelto_agregado' && result.item) {
              // Auto-agregar suelto de Bodega Oficina
              const newItem: MovementItem = {
                id: Date.now() + Math.random(),
                sku: result.item.sku,
                ean: result.item.ean,
                descripcion: result.item.descripcion,
                marca: result.item.marca,
                modelo: result.item.modelo,
                cantidad: 1,
                ubicacion_id: result.item.ubicacion_id,
                ubicacion_nombre: result.item.ubicacion_nombre,
                caja_codigo: null,
                caja_id: null,
                tipo_stock: 'general',
                stock_actual: result.item.stock_actual,
                disponibilidad_futura: result.item.disponibilidad_futura,
                id_producto: result.item.id_producto,
                showPlusOne: false
              };
              
              setTempItems([...tempItems, newItem]);
              setSuccess(`✅ ${result.item.descripcion} agregado (cantidad: 1)`);
              setTimeout(() => setSuccess(null), 2000);
              
              // Limpiar búsqueda
              setSkuInput('');
              setProductoEncontrado(null);
              setErrorProducto(null);
              setUbicacionRecomendada(null);
              
              // Auto-focus en SKU
              setTimeout(() => {
                const skuInputElement = document.querySelector('input[placeholder*="SKU"], input[placeholder*="EAN"]') as HTMLInputElement;
                if (skuInputElement) {
                  skuInputElement.focus();
                }
              }, 100);
            } else if (result.tipo_resultado === 'multiple_cajas' && result.cajas_disponibles) {
              // Mostrar modal de múltiples cajas
              setProductoEncontrado({
                id_producto: 0, // Se actualizará cuando se seleccione la caja
                sku: sku.trim(),
                ean: undefined,
                descripcion: ''
              });
              setCajasDisponibles(result.cajas_disponibles);
              setShowModalMultiplesCajas(true);
              setFiltroCodigoCaja('');
              setSuccess(result.message || `✅ Producto encontrado en ${result.cajas_disponibles.length} cajas en Bodega Oficina`);
              setTimeout(() => setSuccess(null), 4000);
            } else if (result.tipo_resultado === 'otras_ubicaciones' && result.otras_ubicaciones) {
              // Mostrar modal de otras ubicaciones
              setProductoEncontrado({
                id_producto: 0,
                sku: sku.trim(),
                ean: undefined,
                descripcion: ''
              });
              setUbicacionesDisponibles(result.otras_ubicaciones.map(u => ({
                id_ubicacion: u.id_ubicacion,
                ubicacion_nombre: u.ubicacion_nombre,
                cantidad_suelto: u.cantidad_suelto,
                cajas: u.cajas.map(c => ({
                  id_caja: c.id_caja,
                  codigo_caja: c.codigo_caja,
                  cantidad: c.cantidad,
                  tipo: c.tipo
                })),
                es_bodega_oficina: u.es_bodega_oficina
              })));
              setShowModalOtrasUbicaciones(true);
              setUbicacionSeleccionadaModal(null);
              setMostrandoCajasUbicacion(false);
              setSuccess(result.message || '⚠️ No hay stock suelto ni en caja en Bodega Oficina');
              setTimeout(() => setSuccess(null), 4000);
            }
          } else {
            // Si result.success es false, verificar si es porque no hay stock pero hay damaged
            console.log('⚠️ [DEBUG VENTAS] Result.success es false:', result);
            console.log('⚠️ [DEBUG VENTAS] Error:', result.error);
            console.log('⚠️ [DEBUG VENTAS] Tipo resultado:', result.tipo_resultado);
            
            // Si el error es INSUFFICIENT_STOCK, verificar si hay stock damaged en la respuesta
            if (result.error === 'INSUFFICIENT_STOCK') {
              // Buscar stock damaged directamente desde el endpoint de búsqueda
              console.log('🔍 [DEBUG VENTAS] Buscando stock damaged directamente...');
              const stockResponse = await apiClient.get(`/inventory/search/${sku.trim()}`) as ApiResponse<BusquedaStockResponse>;
              
              if (stockResponse && stockResponse.success && stockResponse.data) {
                if (stockResponse.data.stock_total === 0 && stockResponse.data.tiene_stock_damaged && stockResponse.data.stock_damaged && stockResponse.data.stock_damaged.length > 0) {
                  console.log('✅ [DEBUG VENTAS] Stock damaged encontrado directamente desde búsqueda');
                  
                  // Calcular total de stock damaged
                  const totalDamaged = stockResponse.data.stock_damaged.reduce((sum, ub) => {
                    const sueltosTotal = ub.cantidad_suelto;
                    const cajasTotal = ub.cajas.reduce((s, c) => s + c.cantidad, 0);
                    return sum + sueltosTotal + cajasTotal;
                  }, 0);
                  
                  // Preguntar al usuario si desea sacar por merma/validación
                  const confirmarDamaged = window.confirm(
                    `⚠️ No hay stock general disponible.\n\n` +
                    `Sin embargo, hay ${totalDamaged} unidad(es) en merma (damaged).\n\n` +
                    `¿Deseas sacar este producto por merma/validación?`
                  );
                  
                  if (confirmarDamaged) {
                    // Usar la primera ubicación con stock damaged disponible
                    const ubicacionDamaged = stockResponse.data.stock_damaged[0];
                    
                    // Si hay sueltos, usar sueltos; si no, usar la primera caja
                    if (ubicacionDamaged.cantidad_suelto > 0) {
                      // Agregar como suelto damaged
                      const newItem: MovementItem = {
                        id: Date.now() + Math.random(),
                        sku: stockResponse.data.producto.sku,
                        ean: stockResponse.data.producto.ean,
                        descripcion: stockResponse.data.producto.descripcion,
                        cantidad: 1,
                        ubicacion_id: ubicacionDamaged.id_ubicacion,
                        ubicacion_nombre: ubicacionDamaged.ubicacion_nombre,
                        caja_codigo: null,
                        caja_id: null,
                        tipo_stock: 'damaged', // IMPORTANTE: tipo_stock = 'damaged'
                        stock_actual: ubicacionDamaged.cantidad_suelto,
                        disponibilidad_futura: ubicacionDamaged.cantidad_suelto - 1,
                        id_producto: stockResponse.data.producto.id_producto
                      };
                      
                      setTempItems([...tempItems, newItem]);
                      setSuccess(`✅ Producto agregado por merma (damaged) - ${stockResponse.data.producto.descripcion}`);
                      setTimeout(() => setSuccess(null), 3000);
                      
                      // Limpiar búsqueda
                      setSkuInput('');
                      setProductoEncontrado(null);
                      setErrorProducto(null);
                      setUbicacionRecomendada(null);
                      
                      // Auto-focus en SKU
                      setTimeout(() => {
                        const skuInputElement = document.querySelector('input[placeholder*="SKU"], input[placeholder*="EAN"]') as HTMLInputElement;
                        if (skuInputElement) {
                          skuInputElement.focus();
                        }
                      }, 100);
                      
                      setBuscandoProducto(false);
                      return;
                    } else if (ubicacionDamaged.cajas.length > 0) {
                      // Si hay cajas, usar la primera caja
                      const primeraCaja = ubicacionDamaged.cajas[0];
                      
                      // Buscar información completa de la caja
                      const cajaResponse = await apiClient.get(`/inventory/search-box/${primeraCaja.codigo_caja}`) as ApiResponse<any>;
                      
                      if (cajaResponse && cajaResponse.success && cajaResponse.data) {
                        const productoEnCaja = cajaResponse.data.productos.find((p: ProductoEnCaja) => p.sku === stockResponse.data.producto.sku);
                        
                        if (productoEnCaja) {
                          const newItem: MovementItem = {
                            id: Date.now() + Math.random(),
                            sku: productoEnCaja.sku,
                            ean: productoEnCaja.ean,
                            descripcion: productoEnCaja.descripcion,
                            cantidad: 1,
                            ubicacion_id: ubicacionDamaged.id_ubicacion,
                            ubicacion_nombre: ubicacionDamaged.ubicacion_nombre,
                            caja_codigo: primeraCaja.codigo_caja,
                            caja_id: primeraCaja.id_caja,
                            tipo_stock: 'damaged', // IMPORTANTE: tipo_stock = 'damaged'
                            stock_actual: productoEnCaja.cantidad,
                            disponibilidad_futura: productoEnCaja.cantidad - 1,
                            id_producto: productoEnCaja.id_producto
                          };
                          
                          setTempItems([...tempItems, newItem]);
                          setSuccess(`✅ Producto agregado por merma (damaged) desde caja ${primeraCaja.codigo_caja} - ${productoEnCaja.descripcion}`);
                          setTimeout(() => setSuccess(null), 3000);
                          
                          // Limpiar búsqueda
                          setSkuInput('');
                          setProductoEncontrado(null);
                          setErrorProducto(null);
                          setUbicacionRecomendada(null);
                          
                          // Auto-focus en SKU
                          setTimeout(() => {
                            const skuInputElement = document.querySelector('input[placeholder*="SKU"], input[placeholder*="EAN"]') as HTMLInputElement;
                            if (skuInputElement) {
                              skuInputElement.focus();
                            }
                          }, 100);
                          
                          setBuscandoProducto(false);
                          return;
                        }
                      }
                    }
                  } else {
                    // Usuario canceló
                    setErrorProducto('No hay stock general disponible para este producto');
                    setBuscandoProducto(false);
                    return;
                  }
                }
              }
            }
            
            setErrorProducto(result.message || 'Error al procesar producto');
          }
          setBuscandoProducto(false);
          return;
        }
        
        // ==========================================
        // SALIDA_FULL Y CONSIGNAS (SUELTO): Buscar en ubicación 4, permitir sumar cantidades
        // ==========================================
        if ((tipoMovimiento === 'salida_full' || tipoMovimiento === 'salida_consigna' || tipoMovimiento === 'salida_consigna_bw') && tipoIngreso === 'suelto') {
          if (!canalId) {
            setErrorProducto('Selecciona un canal primero');
            setBuscandoProducto(false);
            return;
          }
          
          // Buscar stock del producto
          const response = await apiClient.get(`/inventory/search/${sku.trim()}`) as ApiResponse<BusquedaStockResponse>;
          
          if (response && response.success && response.data) {
            const productoDetallado = response.data.producto as Producto & { marca?: string; modelo?: string };

            setProductoEncontrado(productoDetallado);
            setStockDisponible(response.data.stock_disponible);
            setStockGeneral(response.data.stock_total || 0);
            
            // Buscar sueltos en ubicación 4 (Bodega Oficina)
            const bodegaOficina = response.data.stock_disponible.find(s => s.id_ubicacion === 4);
            
            if (bodegaOficina && bodegaOficina.cantidad_suelto > 0) {
              // Hay sueltos en Bodega Oficina, agregar con cantidad 1
              const newItem: MovementItem = {
                id: Date.now() + Math.random(),
                sku: productoDetallado.sku,
                ean: productoDetallado.ean,
                descripcion: productoDetallado.descripcion,
                marca: productoDetallado.marca,
                modelo: productoDetallado.modelo,
                cantidad: 1,
                ubicacion_id: 4,
                ubicacion_nombre: bodegaOficina.ubicacion_nombre,
                caja_codigo: null,
                caja_id: null,
                tipo_stock: 'general',
                stock_actual: bodegaOficina.cantidad_suelto,
                disponibilidad_futura: bodegaOficina.cantidad_suelto - 1, // Se recalculará después
                id_producto: productoDetallado.id_producto
              };
              
              // Buscar si ya existe un item con el mismo SKU y ubicación (para sumar cantidades)
              const itemExistenteIndex = tempItems.findIndex(item => 
                item.sku === newItem.sku &&
                item.ubicacion_id === newItem.ubicacion_id &&
                item.caja_codigo === null &&
                item.tipo_stock === 'general'
              );
              
              if (itemExistenteIndex !== -1) {
                // Si existe, sumar las cantidades
                const itemExistente = tempItems[itemExistenteIndex];
                const nuevaCantidad = itemExistente.cantidad + 1;
                
                // Validar que no exceda el stock disponible
                if (nuevaCantidad > bodegaOficina.cantidad_suelto) {
                  setErrorProducto(`⚠️ Cantidad excede el stock disponible. Disponible: ${bodegaOficina.cantidad_suelto} piezas`);
                  setBuscandoProducto(false);
                  return;
                }
                
                const itemActualizado = {
                  ...itemExistente,
                  cantidad: nuevaCantidad,
                  disponibilidad_futura: bodegaOficina.cantidad_suelto - nuevaCantidad,
                  showPlusOne: true
                };
                
                const nuevosItems = [...tempItems];
                nuevosItems[itemExistenteIndex] = itemActualizado;
                setTempItems(nuevosItems);
                
                // Ocultar animación después de 1 segundo
                setTimeout(() => {
                  setTempItems(prev => prev.map(item => 
                    item.id === itemActualizado.id ? { ...item, showPlusOne: false } : item
                  ));
                }, 1000);
                
                setSuccess(`✅ ${response.data.producto.descripcion} - Cantidad actualizada a ${nuevaCantidad}`);
              } else {
                // Si no existe, agregar nuevo item
                setTempItems([...tempItems, newItem]);
                setSuccess(`✅ ${response.data.producto.descripcion} agregado (cantidad: 1)`);
              }
              
              setTimeout(() => setSuccess(null), 2000);
              
              // Limpiar búsqueda
              setSkuInput('');
              setProductoEncontrado(null);
              setErrorProducto(null);
              
              // Auto-focus en SKU
              setTimeout(() => {
                const skuInputElement = document.querySelector('input[placeholder*="SKU"], input[placeholder*="EAN"]') as HTMLInputElement;
                if (skuInputElement) {
                  skuInputElement.focus();
                }
              }, 100);
              } else {
                // No hay sueltos en ubicación 4, verificar si hay stock damaged
                if (response.data.stock_total === 0 && response.data.tiene_stock_damaged && response.data.stock_damaged && response.data.stock_damaged.length > 0) {
                  // Calcular total de stock damaged
                  const totalDamaged = response.data.stock_damaged.reduce((sum, ub) => {
                    const sueltosTotal = ub.cantidad_suelto;
                    const cajasTotal = ub.cajas.reduce((s, c) => s + c.cantidad, 0);
                    return sum + sueltosTotal + cajasTotal;
                  }, 0);
                  
                  // Preguntar al usuario si desea sacar por merma/validación
                  const confirmarDamaged = window.confirm(
                    `⚠️ No hay stock general disponible.\n\n` +
                    `Sin embargo, hay ${totalDamaged} unidad(es) en merma (damaged).\n\n` +
                    `¿Deseas sacar este producto por merma/validación?`
                  );
                  
                  if (confirmarDamaged) {
                    // Usar la primera ubicación con stock damaged disponible
                    const ubicacionDamaged = response.data.stock_damaged[0];
                    
                    // Si hay sueltos, usar sueltos; si no, usar la primera caja
                    if (ubicacionDamaged.cantidad_suelto > 0) {
                      // Agregar como suelto
                      const newItem: MovementItem = {
                        id: Date.now() + Math.random(),
                        sku: productoDetallado.sku,
                        ean: productoDetallado.ean,
                        descripcion: productoDetallado.descripcion,
                        marca: productoDetallado.marca,
                        modelo: productoDetallado.modelo,
                        cantidad: 1,
                        ubicacion_id: ubicacionDamaged.id_ubicacion,
                        ubicacion_nombre: ubicacionDamaged.ubicacion_nombre,
                        caja_codigo: null,
                        caja_id: null,
                        tipo_stock: 'damaged', // IMPORTANTE: tipo_stock = 'damaged'
                        stock_actual: ubicacionDamaged.cantidad_suelto,
                        disponibilidad_futura: ubicacionDamaged.cantidad_suelto - 1,
                        id_producto: productoDetallado.id_producto
                      };
                      
                      setTempItems([...tempItems, newItem]);
                      setSuccess(`✅ Producto agregado por merma (damaged) - ${productoDetallado.descripcion}`);
                      setTimeout(() => setSuccess(null), 3000);
                      
                      // Limpiar búsqueda
                      setSkuInput('');
                      setProductoEncontrado(null);
                      setErrorProducto(null);
                      setUbicacionRecomendada(null);
                      
                      setBuscandoProducto(false);
                      return;
                    } else if (ubicacionDamaged.cajas.length > 0) {
                      // Si hay cajas, usar la primera caja
                      const primeraCaja = ubicacionDamaged.cajas[0];
                      
                      // Buscar información completa de la caja
                      const cajaResponse = await apiClient.get(`/inventory/search-box/${primeraCaja.codigo_caja}`) as ApiResponse<any>;
                      
                      if (cajaResponse && cajaResponse.success && cajaResponse.data) {
                        const productoEnCaja = cajaResponse.data.productos.find((p: ProductoEnCaja) => p.sku === productoDetallado.sku);
                        
                        if (productoEnCaja) {
                          const newItem: MovementItem = {
                            id: Date.now() + Math.random(),
                            sku: productoDetallado.sku,
                            ean: productoDetallado.ean,
                            descripcion: productoDetallado.descripcion,
                            marca: productoDetallado.marca,
                            modelo: productoDetallado.modelo,
                            cantidad: 1,
                            ubicacion_id: ubicacionDamaged.id_ubicacion,
                            ubicacion_nombre: ubicacionDamaged.ubicacion_nombre,
                            caja_codigo: primeraCaja.codigo_caja,
                            caja_id: primeraCaja.id_caja,
                            tipo_stock: 'damaged', // IMPORTANTE: tipo_stock = 'damaged'
                            stock_actual: productoEnCaja.cantidad,
                            disponibilidad_futura: productoEnCaja.cantidad - 1,
                            id_producto: productoDetallado.id_producto
                          };
                          
                          setTempItems([...tempItems, newItem]);
                          setSuccess(`✅ Producto agregado por merma (damaged) desde caja ${primeraCaja.codigo_caja} - ${productoDetallado.descripcion}`);
                          setTimeout(() => setSuccess(null), 3000);
                          
                          // Limpiar búsqueda
                          setSkuInput('');
                          setProductoEncontrado(null);
                          setErrorProducto(null);
                          setUbicacionRecomendada(null);
                          
                          setBuscandoProducto(false);
                          return;
                        }
                      }
                    }
                  } else {
                    // Usuario canceló
                    setErrorProducto('No hay stock general disponible para este producto');
                    setBuscandoProducto(false);
                    return;
                  }
                }
                
                // No hay sueltos en ubicación 4, buscar en otras ubicaciones
                const otrasUbicaciones = response.data.stock_disponible.filter(s => 
                  s.id_ubicacion !== 4 && s.cantidad_suelto > 0
                );
                
                if (otrasUbicaciones.length > 0) {
                  setUbicacionesDisponibles(otrasUbicaciones.map(u => ({
                    id_ubicacion: u.id_ubicacion,
                    ubicacion_nombre: u.ubicacion_nombre,
                    cantidad_suelto: u.cantidad_suelto,
                    cajas: [],
                    es_bodega_oficina: false
                  })));
                  setShowModalOtrasUbicaciones(true);
                  setUbicacionSeleccionadaModal(null);
                  setMostrandoCajasUbicacion(false);
                  setSuccess('⚠️ No hay stock suelto en Bodega Oficina, pero hay stock en otras ubicaciones');
                  setTimeout(() => setSuccess(null), 4000);
                } else {
                  setErrorProducto('❌ No hay stock suelto disponible de este producto en ninguna ubicación');
                }
              }
          } else {
            setErrorProducto(response?.message || 'Producto no encontrado');
          }
          
          setBuscandoProducto(false);
          return;
        }
        
        // Para otros movimientos de salida (no ventas, no salida_full/consigna suelto), usar lógica normal
        const response = await apiClient.get(`/inventory/search/${sku.trim()}`) as ApiResponse<BusquedaStockResponse>;
        
        if (response && response.success && response.data) {
          setProductoEncontrado(response.data.producto);
          setStockDisponible(response.data.stock_disponible);
          setUbicacionRecomendada(response.data.ubicacion_recomendada || null);
          setStockGeneral(response.data.stock_total || 0); // Guardar stock general
          
          // Auto-seleccionar ubicación recomendada
          if (response.data.ubicacion_recomendada) {
            setUbicacionInput(response.data.ubicacion_recomendada.id_ubicacion.toString());
          }
          
          // DEBUG: Log para verificar datos recibidos
          console.log('🔍 [DEBUG] Respuesta de búsqueda:', {
            stock_total: response.data.stock_total,
            tiene_stock_damaged: response.data.tiene_stock_damaged,
            stock_damaged: response.data.stock_damaged,
            stock_damaged_length: response.data.stock_damaged?.length
          });
          
          // Si no hay stock general pero hay stock damaged, preguntar al usuario
          if (response.data.stock_total === 0 && response.data.tiene_stock_damaged && response.data.stock_damaged && response.data.stock_damaged.length > 0) {
            console.log('✅ [DEBUG] Detectado stock damaged, mostrando confirmación...');
            // Calcular total de stock damaged
            const totalDamaged = response.data.stock_damaged.reduce((sum, ub) => {
              const sueltosTotal = ub.cantidad_suelto;
              const cajasTotal = ub.cajas.reduce((s, c) => s + c.cantidad, 0);
              return sum + sueltosTotal + cajasTotal;
            }, 0);
            
            // Preguntar al usuario si desea sacar por merma/validación
            const confirmarDamaged = window.confirm(
              `⚠️ No hay stock general disponible.\n\n` +
              `Sin embargo, hay ${totalDamaged} unidad(es) en merma (damaged).\n\n` +
              `¿Deseas sacar este producto por merma/validación?`
            );
            
            if (confirmarDamaged) {
              // Usar la primera ubicación con stock damaged disponible
              const ubicacionDamaged = response.data.stock_damaged[0];
              
              // Si hay sueltos, usar sueltos; si no, usar la primera caja
              if (ubicacionDamaged.cantidad_suelto > 0) {
                // Agregar como suelto
                const newItem: MovementItem = {
                  id: Date.now(),
                  sku: response.data.producto.sku,
                  ean: response.data.producto.ean,
                  descripcion: response.data.producto.descripcion,
                  cantidad: 1,
                  ubicacion_id: ubicacionDamaged.id_ubicacion,
                  ubicacion_nombre: ubicacionDamaged.ubicacion_nombre,
                  caja_codigo: null,
                  caja_id: null,
                  tipo_stock: 'damaged', // IMPORTANTE: tipo_stock = 'damaged'
                  stock_actual: ubicacionDamaged.cantidad_suelto,
                  disponibilidad_futura: ubicacionDamaged.cantidad_suelto - 1,
                  id_producto: response.data.producto.id_producto
                };
                
                setTempItems([...tempItems, newItem]);
                setSuccess(`✅ Producto agregado por merma (damaged) - ${response.data.producto.descripcion}`);
                setTimeout(() => setSuccess(null), 3000);
                
                // Limpiar búsqueda
                setSkuInput('');
                setProductoEncontrado(null);
                setErrorProducto(null);
                setUbicacionRecomendada(null);
              } else if (ubicacionDamaged.cajas.length > 0) {
                // Si hay cajas, usar la primera caja
                const primeraCaja = ubicacionDamaged.cajas[0];
                
                // Buscar información completa de la caja
                const cajaResponse = await apiClient.get(`/inventory/search-box/${primeraCaja.codigo_caja}`) as ApiResponse<any>;
                
                if (cajaResponse && cajaResponse.success && cajaResponse.data) {
                  const productoEnCaja = cajaResponse.data.productos.find((p: ProductoEnCaja) => p.sku === response.data.producto.sku);
                  
                  if (productoEnCaja) {
                    const newItem: MovementItem = {
                      id: Date.now(),
                      sku: response.data.producto.sku,
                      ean: response.data.producto.ean,
                      descripcion: response.data.producto.descripcion,
                      cantidad: 1,
                      ubicacion_id: ubicacionDamaged.id_ubicacion,
                      ubicacion_nombre: ubicacionDamaged.ubicacion_nombre,
                      caja_codigo: primeraCaja.codigo_caja,
                      caja_id: primeraCaja.id_caja,
                      tipo_stock: 'damaged', // IMPORTANTE: tipo_stock = 'damaged'
                      stock_actual: productoEnCaja.cantidad,
                      disponibilidad_futura: productoEnCaja.cantidad - 1,
                      id_producto: response.data.producto.id_producto
                    };
                    
                    setTempItems([...tempItems, newItem]);
                    setSuccess(`✅ Producto agregado por merma (damaged) desde caja ${primeraCaja.codigo_caja} - ${response.data.producto.descripcion}`);
                    setTimeout(() => setSuccess(null), 3000);
                    
                    // Limpiar búsqueda
                    setSkuInput('');
                    setProductoEncontrado(null);
                    setErrorProducto(null);
                    setUbicacionRecomendada(null);
                  }
                }
              }
              
              setBuscandoProducto(false);
              return;
            } else {
              // Usuario canceló, mostrar mensaje
              console.log('❌ [DEBUG] Usuario canceló la confirmación de stock damaged');
              setErrorProducto('No hay stock general disponible para este producto');
              setBuscandoProducto(false);
              return;
            }
          } else {
            // No hay stock damaged o no se cumplió la condición
            console.log('⚠️ [DEBUG] No se detectó stock damaged o condición no cumplida:', {
              stock_total: response.data.stock_total,
              tiene_stock_damaged: response.data.tiene_stock_damaged,
              stock_damaged_exists: !!response.data.stock_damaged,
              stock_damaged_length: response.data.stock_damaged?.length
            });
            
            // Mensaje con información del stock
            let stockMsg = '';
            if (response.data.stock_total > 0) {
              stockMsg = `✅ Producto encontrado - Stock total: ${response.data.stock_total} unidades`;
            } else if (response.data.tiene_stock_damaged && response.data.stock_damaged && response.data.stock_damaged.length > 0) {
              // Si hay stock damaged pero no se mostró el modal (por alguna razón), mostrar mensaje informativo
              const totalDamaged = response.data.stock_damaged.reduce((sum, ub) => {
                const sueltosTotal = ub.cantidad_suelto;
                const cajasTotal = ub.cajas.reduce((s, c) => s + c.cantidad, 0);
                return sum + sueltosTotal + cajasTotal;
              }, 0);
              stockMsg = `⚠️ No hay stock general, pero hay ${totalDamaged} unidad(es) en merma (damaged). Presiona Enter nuevamente para agregar.`;
            } else {
              stockMsg = '✅ Producto encontrado - Sin stock disponible';
            }
            setSuccess(stockMsg);
            setTimeout(() => setSuccess(null), 4000);
          }
          
          setBuscandoProducto(false);
        } else {
          // Si la respuesta no es exitosa, verificar si es porque no hay stock pero hay damaged
          console.log('⚠️ [DEBUG] Respuesta no exitosa o sin datos:', response);
          const errorMsg = response?.message || 'Producto no encontrado o sin stock disponible';
          setErrorProducto(errorMsg);
        }
      } else {
        // Para otros movimientos (ingresos, ajustes, etc.), buscar en el backend
        // Usar el endpoint de búsqueda que busca por SKU o EAN
        try {
          const stockResponse = await apiClient.get(`/inventory/search/${sku.trim()}`) as ApiResponse<BusquedaStockResponse>;
          
          if (stockResponse && stockResponse.success && stockResponse.data && stockResponse.data.producto) {
            setProductoEncontrado(stockResponse.data.producto);
            const stockTotal = stockResponse.data.stock_total || 0;
            setStockGeneral(stockTotal);
            
            // Si no hay stock general pero hay stock damaged, preguntar al usuario (para movimientos de salida)
            if (stockTotal === 0 && stockResponse.data.tiene_stock_damaged && stockResponse.data.stock_damaged && stockResponse.data.stock_damaged.length > 0 && (MOVIMIENTOS_SALIDA.includes(tipoMovimiento) || tipoMovimiento === 'traslado_bodegas')) {
              // Calcular total de stock damaged
              const totalDamaged = stockResponse.data.stock_damaged.reduce((sum, ub) => {
                const sueltosTotal = ub.cantidad_suelto;
                const cajasTotal = ub.cajas.reduce((s, c) => s + c.cantidad, 0);
                return sum + sueltosTotal + cajasTotal;
              }, 0);
              
              // Preguntar al usuario si desea sacar por merma/validación
              const confirmarDamaged = window.confirm(
                `⚠️ No hay stock general disponible.\n\n` +
                `Sin embargo, hay ${totalDamaged} unidad(es) en merma (damaged).\n\n` +
                `¿Deseas sacar este producto por merma/validación?`
              );
              
              if (confirmarDamaged) {
                // Usar la primera ubicación con stock damaged disponible
                const ubicacionDamaged = stockResponse.data.stock_damaged[0];
                
                // Si hay sueltos, usar sueltos; si no, usar la primera caja
                if (ubicacionDamaged.cantidad_suelto > 0) {
                  // Agregar como suelto
                  const newItem: MovementItem = {
                    id: Date.now(),
                    sku: stockResponse.data.producto.sku,
                    ean: stockResponse.data.producto.ean,
                    descripcion: stockResponse.data.producto.descripcion,
                    cantidad: 1,
                    ubicacion_id: ubicacionDamaged.id_ubicacion,
                    ubicacion_nombre: ubicacionDamaged.ubicacion_nombre,
                    caja_codigo: null,
                    caja_id: null,
                    tipo_stock: 'damaged', // IMPORTANTE: tipo_stock = 'damaged'
                    stock_actual: ubicacionDamaged.cantidad_suelto,
                    disponibilidad_futura: ubicacionDamaged.cantidad_suelto - 1,
                    id_producto: stockResponse.data.producto.id_producto
                  };
                  
                  setTempItems([...tempItems, newItem]);
                  setSuccess(`✅ Producto agregado por merma (damaged) - ${stockResponse.data.producto.descripcion}`);
                  setTimeout(() => setSuccess(null), 3000);
                  
                  // Limpiar búsqueda
                  setSkuInput('');
                  setProductoEncontrado(null);
                  setErrorProducto(null);
                  setUbicacionRecomendada(null);
                  
                  setBuscandoProducto(false);
                  return;
                } else if (ubicacionDamaged.cajas.length > 0) {
                  // Si hay cajas, usar la primera caja
                  const primeraCaja = ubicacionDamaged.cajas[0];
                  
                  // Buscar información completa de la caja
                  const cajaResponse = await apiClient.get(`/inventory/search-box/${primeraCaja.codigo_caja}`) as ApiResponse<any>;
                  
                  if (cajaResponse && cajaResponse.success && cajaResponse.data) {
                    const productoEnCaja = cajaResponse.data.productos.find((p: ProductoEnCaja) => p.sku === stockResponse.data.producto.sku);
                    
                    if (productoEnCaja) {
                      const newItem: MovementItem = {
                        id: Date.now(),
                        sku: stockResponse.data.producto.sku,
                        ean: stockResponse.data.producto.ean,
                        descripcion: stockResponse.data.producto.descripcion,
                        cantidad: 1,
                        ubicacion_id: ubicacionDamaged.id_ubicacion,
                        ubicacion_nombre: ubicacionDamaged.ubicacion_nombre,
                        caja_codigo: primeraCaja.codigo_caja,
                        caja_id: primeraCaja.id_caja,
                        tipo_stock: 'damaged', // IMPORTANTE: tipo_stock = 'damaged'
                        stock_actual: productoEnCaja.cantidad,
                        disponibilidad_futura: productoEnCaja.cantidad - 1,
                        id_producto: stockResponse.data.producto.id_producto
                      };
                      
                      setTempItems([...tempItems, newItem]);
                      setSuccess(`✅ Producto agregado por merma (damaged) desde caja ${primeraCaja.codigo_caja} - ${stockResponse.data.producto.descripcion}`);
                      setTimeout(() => setSuccess(null), 3000);
                      
                      // Limpiar búsqueda
                      setSkuInput('');
                      setProductoEncontrado(null);
                      setErrorProducto(null);
                      setUbicacionRecomendada(null);
                      
                      setBuscandoProducto(false);
                      return;
                    }
                  }
                }
              } else {
                // Usuario canceló, mostrar mensaje
                setErrorProducto('No hay stock general disponible para este producto');
                setBuscandoProducto(false);
                return;
              }
            }
            
            // Auto-seleccionar ubicación si no está seleccionada (para ingresos)
            if (MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) && !ubicacionInput) {
              // Usar preferencias guardadas o Bodega Oficina (ID 4) por defecto
              const prefs = getMovementPreferences(tipoMovimiento);
              const ubicacionId = prefs.ubicacion_id || 4;
              const ubicacionExiste = ubicaciones.find(u => u.id_ubicacion === ubicacionId);
              if (ubicacionExiste) {
                setUbicacionInput(ubicacionId.toString());
              }
            }
            
            setSuccess(`✅ Producto encontrado: ${stockResponse.data.producto.descripcion} - Stock actual: ${stockTotal} unidades`);
            setTimeout(() => setSuccess(null), 4000);
            
            // ==========================================
            // AUTO-AGREGAR CON CANTIDAD 1 PARA INGRESOS DE MERCANCÍA, DEVOLUCIONES Y RETIROS (USANDO BACKEND)
            // SOLO si es modo escáner o se presionó Enter explícitamente
            // ==========================================
            const esIngresoMercancia = MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento);
            const esDevolucionRetiro = tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full';
            
            // Solo auto-agregar si es modo escáner o si se cumplen todas las condiciones
            const debeAutoAgregar = (scannerDetectedRef.current || modoEscaneo) && 
                                     (esIngresoMercancia || esDevolucionRetiro) && 
                                     ubicacionInput;
            
            if (debeAutoAgregar) {
              // Devoluciones y retiros siempre son sueltos
              if (esDevolucionRetiro) {
                setTipoIngreso('suelto');
              }
              
              // Para traslados y movimientos de salida, usar ubicacionRecomendada (donde está el stock)
              // en lugar de ubicacionInput (que es solo para configuración)
              const esMovimientoConOrigen = MOVIMIENTOS_SALIDA.includes(tipoMovimiento) || tipoMovimiento === 'traslado_bodegas';
              const ubicacionParaRequest = esMovimientoConOrigen && ubicacionRecomendada
                ? ubicacionRecomendada.id_ubicacion
                : Number(ubicacionInput);
              
              // Preparar request para backend
              const request: AutoAddItemRequest = {
                sku: stockResponse.data.producto.sku,
                tipo_movimiento: tipoMovimiento as ApiTipoMovimiento,
                id_proveedor: esIngresoMercancia ? (proveedorId ? parseInt(proveedorId) : null) : null,
                id_canal: esDevolucionRetiro ? (canalId ? parseInt(canalId) : null) : null,
                id_ubicacion: ubicacionParaRequest,
                tipo_ingreso: tipoIngreso,
                codigo_caja: tipoIngreso === 'caja' ? cajaInput.trim().toUpperCase() : null,
                tipo_stock: tipoStockInput,
                items_temporales: tempItems.map(item => ({
                  sku: item.sku,
                  id_ubicacion: item.ubicacion_id,
                  codigo_caja: item.caja_codigo || null,
                  tipo_stock: item.tipo_stock
                }))
              };
              
              // Llamar al backend
              const result = await autoAddItem(request);
              
              if (result.success && result.item) {
                const newItem: MovementItem = {
                  id: Date.now(),
                  sku: result.item.sku,
                  ean: result.item.ean,
                  descripcion: result.item.descripcion,
                  marca: result.item.marca,
                  modelo: result.item.modelo,
                  cantidad: result.item.cantidad,
                  ubicacion_id: result.item.ubicacion_id,
                  ubicacion_nombre: result.item.ubicacion_nombre,
                  caja_codigo: result.item.caja_codigo,
                  caja_id: result.item.caja_id,
                  tipo_stock: result.item.tipo_stock,
                  stock_actual: result.item.stock_actual,
                  disponibilidad_futura: result.item.disponibilidad_futura,
                  id_producto: result.item.id_producto,
                  showPlusOne: result.item.es_duplicado
                };
                
                if (result.item.es_duplicado) {
                  // Buscar item existente y actualizar
                  const itemExistenteIndex = tempItems.findIndex(item => 
                    item.sku === newItem.sku &&
                    item.ubicacion_id === newItem.ubicacion_id &&
                    item.caja_codigo === newItem.caja_codigo &&
                    item.tipo_stock === newItem.tipo_stock
                  );
                  
                  if (itemExistenteIndex !== -1) {
                    const itemExistente = tempItems[itemExistenteIndex];
                    const nuevaCantidad = (result.item.cantidad_anterior || itemExistente.cantidad) + 1;
                    
                    const itemsActualizados = [...tempItems];
                    itemsActualizados[itemExistenteIndex] = {
                      ...itemExistente,
                      cantidad: nuevaCantidad,
                      disponibilidad_futura: result.item.disponibilidad_futura,
                      showPlusOne: true
                    };
                    
                    setTempItems(itemsActualizados);
                    
                    // Desactivar animación después de 2 segundos
                    setTimeout(() => {
                      setTempItems(prevItems => {
                        const updated = [...prevItems];
                        if (updated[itemExistenteIndex]) {
                          updated[itemExistenteIndex] = { ...updated[itemExistenteIndex], showPlusOne: false };
                        }
                        return updated;
                      });
                    }, 2000);
                    
                    const mensajeCaja = tipoIngreso === 'caja' ? ` en caja ${cajaInput.trim().toUpperCase()}` : '';
                    setSuccess(`✅ +1 unidad agregada${mensajeCaja} - Total: ${nuevaCantidad}`);
                    setTimeout(() => setSuccess(null), 2000);
                  }
                } else {
                  // Agregar nuevo item
                  setTempItems([...tempItems, newItem]);
                  
                  const otrosProductosEnCaja = tempItems.filter(item => 
                    item.caja_codigo === newItem.caja_codigo && 
                    item.sku !== newItem.sku &&
                    item.ubicacion_id === newItem.ubicacion_id
                  );
                  
                  if (tipoIngreso === 'caja' && otrosProductosEnCaja.length > 0) {
                    setSuccess(`✅ Producto agregado a caja mixta ${cajaInput.trim().toUpperCase()} (${otrosProductosEnCaja.length + 1} productos diferentes)`);
                  } else if (tipoIngreso === 'caja') {
                    setSuccess(`✅ Producto agregado a caja ${cajaInput.trim().toUpperCase()} con cantidad 1`);
                  } else {
                    setSuccess(`✅ Producto agregado con cantidad 1`);
                  }
                  setTimeout(() => setSuccess(null), 2000);
                }
                
                // Limpiar input SKU para siguiente escaneo
                setSkuInput('');
              } else {
                setErrorProducto(result.message || 'Error al agregar producto automáticamente');
              }
            }
          } else {
            // Si no se encuentra, intentar buscar en el array local como fallback
            const producto = productos.find(p => 
              p.sku.toLowerCase() === sku.toLowerCase() || 
              p.ean?.toLowerCase() === sku.toLowerCase()
            );

            if (producto) {
              setProductoEncontrado(producto);
              setStockGeneral(0);
              setSuccess(`✅ Producto encontrado: ${producto.descripcion}`);
              setTimeout(() => setSuccess(null), 4000);
            } else {
              setErrorProducto('Producto no encontrado. Verifica el SKU o EAN');
            }
          }
        } catch (err) {
          console.error('Error al buscar producto en backend:', err);
          // Fallback: buscar en array local
          const producto = productos.find(p => 
            p.sku.toLowerCase() === sku.toLowerCase() || 
            p.ean?.toLowerCase() === sku.toLowerCase()
          );

          if (producto) {
            setProductoEncontrado(producto);
            setStockGeneral(0);
            setSuccess(`✅ Producto encontrado: ${producto.descripcion}`);
            setTimeout(() => setSuccess(null), 4000);
          } else {
            setErrorProducto('Producto no encontrado. Verifica el SKU o EAN');
          }
        }
      }
    } catch (error) {
      console.error('Error al buscar producto:', error);
      setErrorProducto('Producto no encontrado en el catálogo o sin stock disponible');
    } finally {
      setBuscandoProducto(false);
    }
  };

  // ==========================================
  // AUTODETECCIÓN DE ESCÁNER CON DEBOUNCE OPTIMIZADO
  // ==========================================
  // Ref para evitar re-renders innecesarios
  const modoEscaneoRef = useRef(false);
  
  // Handler ULTRA-ligero: SOLO actualiza el estado, TODA la lógica se hace después
  const handleSkuInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    // ACTUALIZAR ESTADO INMEDIATAMENTE (sin bloqueos)
    setSkuInput(value);
    
    // Detección de escáner: solo actualizar refs (sin setState que cause re-renders)
    const now = Date.now();
    const timeSinceLastKey = now - lastKeyPressTimeRef.current;
    lastKeyPressTimeRef.current = now;
    
    // Detección mejorada: escáneres muy rápidos (< 30ms) - aumentado para escáneres potentes
    if (timeSinceLastKey > 0 && timeSinceLastKey < 30 && value.length > 0) {
      scannerDetectedRef.current = true;
      if (!modoEscaneoRef.current) {
        modoEscaneoRef.current = true;
        // Limpiar timeout anterior si existe para evitar acumulación
        if (modoEscaneoUpdateTimeoutRef.current) {
          clearTimeout(modoEscaneoUpdateTimeoutRef.current);
        }
        // Diferir actualización de estado para no bloquear el input
        modoEscaneoUpdateTimeoutRef.current = setTimeout(() => {
          setModoEscaneo(true);
          modoEscaneoUpdateTimeoutRef.current = null;
        }, 0);
      }
    } else if (timeSinceLastKey > 150) {
      // Si pasó más de 150ms, es escritura manual
      scannerDetectedRef.current = false;
      if (modoEscaneoRef.current) {
        modoEscaneoRef.current = false;
        // Limpiar timeout anterior si existe para evitar acumulación
        if (modoEscaneoUpdateTimeoutRef.current) {
          clearTimeout(modoEscaneoUpdateTimeoutRef.current);
        }
        // Diferir actualización de estado para no bloquear
        modoEscaneoUpdateTimeoutRef.current = setTimeout(() => {
          setModoEscaneo(false);
          modoEscaneoUpdateTimeoutRef.current = null;
        }, 0);
      }
    }
  }, []);

  // Debounce optimizado: 250ms para balance entre responsividad y evitar búsquedas innecesarias
  // Aumentado ligeramente para manejar mejor escáneres muy rápidos
  const debouncedSkuInput = useDebounce(skuInput, 250);

  // Memoizar placeholder para evitar recalcular en cada render
  const skuPlaceholder = useMemo(() => {
    if (MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) && tipoIngreso === 'suelto') {
      return "Escanea SKU/EAN - Se agregará automáticamente con cantidad 1";
    }
    if (MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) && tipoIngreso === 'caja') {
      return `Escanea SKU/EAN - Se agregará a la caja ${cajaInput.trim().toUpperCase() || '[código]'} con cantidad 1`;
    }
    if (tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full') {
      return "Escanea SKU/EAN - Se agregará automáticamente con cantidad 1 (solo sueltos)";
    }
    if (tipoMovimiento === 'ventas') {
      return "Escanea SKU/EAN - Se agregará automáticamente con cantidad 1 (registro separado)";
    }
    return "Escanea o escribe el código y presiona Enter";
  }, [tipoMovimiento, tipoIngreso, cajaInput]);

  // Memoizar condición disabled para evitar recalcular en cada render
  const isSkuInputDisabled = useMemo(() => {
    return buscandoProducto || 
           (MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) && !proveedorId) || 
           (MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) && !ubicacionInput) ||
           (MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) && tipoIngreso === 'caja' && !cajaInput.trim()) ||
           ((tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full') && !canalId) ||
           ((tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full') && !ubicacionInput) ||
           (tipoMovimiento === 'ventas' && !canalId);
  }, [buscandoProducto, tipoMovimiento, proveedorId, ubicacionInput, tipoIngreso, cajaInput, canalId]);

  // Memoizar autoFocus para evitar recalcular en cada render
  const shouldAutoFocusSku = useMemo(() => {
    return (MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) && tipoIngreso === 'suelto') ||
           (MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) && tipoIngreso === 'caja' && !!cajaInput.trim()) ||
           (tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full') ||
           tipoMovimiento === 'ventas';
  }, [tipoMovimiento, tipoIngreso, cajaInput]);

  // Efecto optimizado para auto-buscar solo cuando es escáner
  // IMPORTANTE: Solo se ejecuta cuando debouncedSkuInput cambia (después del debounce de 250ms)
  useEffect(() => {
    // Solo buscar automáticamente si:
    // 1. Es escáner detectado
    // 2. Tiene al menos 8 caracteres (SKU/EAN completo)
    // 3. No está buscando ya
    // 4. El valor no está vacío
    if (scannerDetectedRef.current && 
        debouncedSkuInput.length >= 8 && 
        !buscandoProducto &&
        debouncedSkuInput.trim()) {
      // Delay reducido para escáneres rápidos (100ms en lugar de 150ms)
      const timer = setTimeout(() => {
        // Verificar nuevamente antes de buscar (puede haber cambiado)
        if (scannerDetectedRef.current && 
            debouncedSkuInput.length >= 8 && 
            !buscandoProducto &&
            debouncedSkuInput.trim()) {
          buscarProducto(debouncedSkuInput);
        }
      }, 100);
      
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSkuInput]); // Solo depende del valor con debounce (se ejecuta después de 250ms de inactividad)

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      buscarProducto(skuInput);
    }
    // Esc para limpiar búsqueda
    if (e.key === 'Escape') {
      e.preventDefault();
      limpiarBusqueda();
    }
  };

  // ==========================================
  // ATAJOS DE TECLADO PARA CANTIDAD
  // ==========================================
  const handleKeyDownCantidad = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Enter: Agregar automáticamente si hay valores válidos
    if (e.key === 'Enter') {
      e.preventDefault();
      
      // Validar que hay producto encontrado
      if (!productoEncontrado) {
        setErrorProducto('Primero busca un producto');
        return;
      }
      
      // Validar que hay cantidad
      const cantidad = parseInt(cantidadInput);
      if (!cantidadInput.trim() || isNaN(cantidad) || cantidad <= 0) {
        setErrorProducto('Ingresa una cantidad válida');
        return;
      }
      
      // Validar ubicación (si aplica)
      if (!MOVIMIENTOS_SALIDA.includes(tipoMovimiento) && tipoMovimiento !== 'traslado_bodegas') {
        // No validar ubicación si es salida_full/consigna por caja o suelto (se toma automáticamente)
        const esSalidaFullConsigna = (tipoMovimiento === 'salida_full' || tipoMovimiento === 'salida_consigna' || tipoMovimiento === 'salida_consigna_bw');
        if (!ubicacionInput && !(esSalidaFullConsigna && (tipoIngreso === 'caja' || tipoIngreso === 'suelto'))) {
          setErrorProducto('Selecciona una ubicación');
          return;
        }
      }
      
      // Si todo está bien, agregar
      handleAddItem();
    }
    
    // Ctrl + Enter: Agregar y limpiar para siguiente producto
    if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault();
      
      if (productoEncontrado && cantidadInput.trim()) {
        const cantidad = parseInt(cantidadInput);
        if (!isNaN(cantidad) && cantidad > 0) {
          handleAddItem();
          // El limpiar ya está en handleAddItem, pero forzamos focus en SKU
          setTimeout(() => {
            const skuInputElement = document.querySelector('input[placeholder*="Escanea o escribe el código"]') as HTMLInputElement;
            if (skuInputElement) {
              skuInputElement.focus();
            }
          }, 100);
        }
      }
    }
  };

  const limpiarBusqueda = () => {
    setSkuInput('');
    setProductoEncontrado(null);
    setErrorProducto(null);
    setCantidadInput('');
    setUbicacionInput('');
    // Para traslados entre bodegas, mantener la ubicación destino fija para escanear varias cajas/productos
    if (tipoMovimiento !== 'traslado_bodegas') {
      setUbicacionDestinoInput('');
    }
    setCajaInput('');
    setStockDisponible(null);
    setUbicacionRecomendada(null);
    setStockGeneral(0);
    setModoEscaneo(false);
    setEanEscaneo('');
    // Limpiar datos de caja
    setCajaEncontrada(null);
    setProductosCaja([]);
    setProductoSeleccionadoCaja(null);
  };

  // ==========================================
  // CÁLCULO DE DISPONIBILIDAD FUTURA
  // ==========================================
  
  /**
   * Calcula la disponibilidad futura de un producto considerando:
   * - Stock actual general
   * - Movimientos pendientes en la lista temporal del mismo producto
   * - Nuevo movimiento que se va a agregar
   */
  const calcularDisponibilidadFutura = (
    sku: string, 
    cantidadNueva: number,
    tipoMov: string
  ): number => {
    const stockActual = stockGeneral;
    
    // Calcular el impacto acumulado de los items ya en la lista del mismo producto
    const impactoAcumulado = tempItems
      .filter(item => item.sku === sku) // Mismo producto
      .reduce((acc, item) => {
        // INGRESOS: suman al stock
        if (!MOVIMIENTOS_SALIDA.includes(tipoMov) && tipoMov !== 'traslado_bodegas') {
          return acc + item.cantidad;
        }
        // SALIDAS: restan del stock  
        else {
          return acc - item.cantidad;
        }
      }, 0);
    
    // Aplicar el movimiento nuevo
    let disponibilidadFutura: number;
    if (!MOVIMIENTOS_SALIDA.includes(tipoMov) && tipoMov !== 'traslado_bodegas') {
      // INGRESO: stock + impacto acumulado + cantidad nueva
      disponibilidadFutura = stockActual + impactoAcumulado + cantidadNueva;
    } else {
      // SALIDA: stock + impacto acumulado - cantidad nueva
      disponibilidadFutura = stockActual + impactoAcumulado - cantidadNueva;
    }
    
    return disponibilidadFutura;
  };

  // ==========================================
  // SISTEMA POS - ESCANEO 1 A 1
  // ==========================================

  const handleEscaneoEAN = (ean: string) => {
    // Validar que el EAN coincida con el producto encontrado
    if (!productoEncontrado) {
      setError('Primero busca un producto');
      return;
    }

    if (productoEncontrado.ean !== ean.trim()) {
      setError('❌ El EAN escaneado no coincide con el producto seleccionado');
      setEanEscaneo('');
      return;
    }

    // Calcular stock máximo según el tipo de salida
    let stockMax = 0;
    
    if (tipoIngreso === 'suelto') {
      // Stock de sueltos en ubicación recomendada
      stockMax = ubicacionRecomendada?.cantidad_suelto || 0;
    } else if (tipoIngreso === 'caja') {
      // Stock del producto en la caja seleccionada
      stockMax = productoSeleccionadoCaja?.cantidad || 0;
    }

    const cantidadActual = Number(cantidadInput) || 0;

    if (cantidadActual >= stockMax) {
      setError(`⚠️ No puedes exceder el stock disponible (${stockMax} unidades)`);
      setEanEscaneo('');
      return;
    }

    // Sumar 1 a la cantidad
    setCantidadInput((cantidadActual + 1).toString());
    setEanEscaneo('');
    
    // Feedback visual
    setSuccess(`✅ +1 unidad (Total: ${cantidadActual + 1})`);
    setTimeout(() => setSuccess(null), 1000);
  };

  const handleKeyDownEscaneo = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && eanEscaneo.trim()) {
      e.preventDefault();
      handleEscaneoEAN(eanEscaneo);
    }
  };

  // ==========================================
  // BÚSQUEDA DE CAJAS (VENTAS + CAJA)
  // ==========================================

  const buscarCaja = async (codigo: string) => {
    if (!codigo.trim()) {
      setError('Ingresa un código de caja');
      return;
    }

    setLoading(true);
    setError(null);
    setCajaEncontrada(null);
    setProductosCaja([]);

    try {
      const response = await apiClient.get(`/inventory/search-box/${codigo.trim()}`) as ApiResponse<BusquedaCajaResponse>;
      
      if (response && response.success && response.data) {
        // Para el ajuste de vaciar caja, guardar el objeto completo con productos
        if (tipoMovimiento === 'ajuste' && tipoAjuste === 'vaciar_caja_abastecimiento') {
          setCajaEncontrada({
            ...response.data.caja,
            productos: response.data.productos,
            es_mixta: response.data.es_mixta,
            total_productos: response.data.total_productos
          });
        } else {
          setCajaEncontrada(response.data.caja);
        }
        
        setProductosCaja(response.data.productos);
        
        // Auto-seleccionar ubicación de la caja
        setUbicacionInput(response.data.caja.id_ubicacion.toString());

        // ==========================================
        // LÓGICA ESPECIAL PARA TRASLADO ENTRE BODEGAS + CAJA
        // Mueve la caja completa (incluyendo cajas mixtas) de origen a destino
        // ==========================================
        if (tipoMovimiento === 'traslado_bodegas' && tipoIngreso === 'caja' && response.data) {
          // Validar que exista ubicación de destino
          if (!ubicacionDestinoInput) {
            setError('Selecciona primero la ubicación de destino en la sección de Configuración');
            setLoading(false);
            return;
          }

          const idDestino = Number(ubicacionDestinoInput);

          // Validar que origen y destino sean diferentes
          if (idDestino === response.data.caja.id_ubicacion) {
            setError('La ubicación de destino debe ser diferente a la de origen');
            setLoading(false);
            return;
          }

          const ubicacionDestino = ubicaciones.find(u => u.id_ubicacion === idDestino);
          if (!ubicacionDestino) {
            setError('Ubicación de destino no válida');
            setLoading(false);
            return;
          }

          const caja = response.data.caja;
          const productosEnCaja = response.data.productos || [];

          if (!caja) {
            setError('Información de la caja no disponible');
            setLoading(false);
            return;
          }

          if (productosEnCaja.length === 0) {
            setError('⚠️ La caja está vacía o no tiene productos para trasladar');
            setLoading(false);
            return;
          }

          // Crear items por cada producto en la caja (incluye cajas mixtas)
          const nuevosItemsCaja: MovementItem[] = productosEnCaja.map((producto, index) => ({
            id: Date.now() + index,
            sku: producto.sku,
            ean: producto.ean,
            descripcion: producto.descripcion,
            marca: undefined, // ProductoEnCaja no incluye marca
            modelo: undefined, // ProductoEnCaja no incluye modelo
            cantidad: producto.cantidad, // Se mueve toda la cantidad registrada en la caja
            ubicacion_id: caja.id_ubicacion,
            ubicacion_nombre: caja.ubicacion_nombre,
            ubicacion_destino_id: ubicacionDestino.id_ubicacion,
            ubicacion_destino_nombre: ubicacionDestino.nombre,
            caja_codigo: caja.codigo_caja,
            caja_id: caja.id_caja,
            tipo_stock: 'general',
            stock_actual: producto.cantidad,
            disponibilidad_futura: producto.cantidad,
            id_producto: producto.id_producto
          }));

          // Mezclar con la lista temporal, sumando cantidades si ya existe el mismo SKU/origen/destino/caja/tipo_stock
          const itemsActualizados: MovementItem[] = [...tempItems];

          nuevosItemsCaja.forEach((nuevo) => {
            const existingIndex = itemsActualizados.findIndex(item =>
              item.sku === nuevo.sku &&
              item.ubicacion_id === nuevo.ubicacion_id &&
              item.ubicacion_destino_id === nuevo.ubicacion_destino_id &&
              item.caja_codigo === nuevo.caja_codigo &&
              item.tipo_stock === nuevo.tipo_stock
            );

            if (existingIndex !== -1) {
              const existente = itemsActualizados[existingIndex];
              itemsActualizados[existingIndex] = {
                ...existente,
                cantidad: existente.cantidad + nuevo.cantidad
              };
            } else {
              itemsActualizados.push(nuevo);
            }
          });

          setTempItems(itemsActualizados);
          setSuccess(`✅ Caja ${caja.codigo_caja} agregada al traslado (${productosEnCaja.length} producto(s))`);

          // Limpiar campos relacionados con la caja (mantener ubicación destino fija)
          setCajaInput('');
          setCajaEncontrada(null);
          setProductosCaja([]);
          setProductoSeleccionadoCaja(null);
          setProductoEncontrado(null);

          setLoading(false);
          setTimeout(() => setSuccess(null), 4000);
          return; // Salir temprano para no ejecutar la lógica normal
        }
        
        // ==========================================
        // LÓGICA ESPECIAL PARA SALIDA_FULL Y CONSIGNAS
        // ==========================================
        if ((tipoMovimiento === 'salida_full' || tipoMovimiento === 'salida_consigna' || tipoMovimiento === 'salida_consigna_bw') && tipoIngreso === 'caja' && response.data) {
          // Si es caja mixta, mostrar modal bloqueante para seleccionar productos
          if (response.data.es_mixta && response.data.productos.length > 1) {
            setCajaMixtaData({
              caja: response.data.caja,
              productos: response.data.productos
            });
            
            // Inicializar selección: todos seleccionados por defecto con cantidad total
            const seleccionInicial = new Map<number, { seleccionado: boolean; cantidad: number; maxCantidad: number }>();
            response.data.productos.forEach(producto => {
              seleccionInicial.set(producto.id_producto, {
                seleccionado: true,
                cantidad: producto.cantidad,
                maxCantidad: producto.cantidad
              });
            });
            setProductosSeleccionadosCajaMixta(seleccionInicial);
            setShowModalCajaMixtaSalida(true);
            
            // Limpiar input de caja
            setCajaInput('');
            
            return; // Salir temprano para no ejecutar la lógica normal
          }
          
          // Si NO es mixta (solo 1 producto), agregar directamente
          const nuevosItems: MovementItem[] = response.data.productos.map((producto, index) => ({
            id: Date.now() + index,
            sku: producto.sku,
            ean: producto.ean,
            descripcion: producto.descripcion,
            marca: undefined, // ProductoEnCaja no incluye marca
            modelo: undefined, // ProductoEnCaja no incluye modelo
            cantidad: producto.cantidad, // Cantidad total por defecto, editable
            ubicacion_id: response.data!.caja.id_ubicacion,
            ubicacion_nombre: response.data!.caja.ubicacion_nombre,
            caja_codigo: response.data!.caja.codigo_caja,
            caja_id: response.data!.caja.id_caja,
            tipo_stock: 'general',
            stock_actual: producto.cantidad, // Stock actual = cantidad en la caja
            disponibilidad_futura: producto.cantidad, // Se calculará después
            id_producto: producto.id_producto
          }));
          
          setTempItems([...tempItems, ...nuevosItems]);
          
          // Mostrar modal no bloqueante con información de la caja
          if (response.data) {
            setInfoCajaData({
              codigo_caja: response.data.caja.codigo_caja,
              productos: response.data.productos
            });
          }
          setShowInfoCaja(true);
          
          // Limpiar input de caja
          setCajaInput('');
          
          setSuccess(`✅ Caja ${response.data.caja.codigo_caja} agregada con ${response.data.productos.length} producto(s). Puedes editar las cantidades en la lista.`);
          setTimeout(() => setSuccess(null), 4000);
          
          return; // Salir temprano para no ejecutar la lógica normal
        }
        
        // Si es caja mixta (más de 1 producto), mostrar modal de selección
        if (response.data.es_mixta) {
          setShowModalCajaMixta(true);
          setSuccess(`📦 Caja mixta encontrada con ${response.data.total_productos} productos`);
        } else {
          // Si solo tiene 1 producto, auto-seleccionarlo
          setProductoSeleccionadoCaja(response.data.productos[0]);
          setProductoEncontrado({
            id_producto: response.data.productos[0].id_producto,
            sku: response.data.productos[0].sku,
            ean: response.data.productos[0].ean,
            descripcion: response.data.productos[0].descripcion
          });
          
          // Para traslados, auto-establecer la cantidad (toda la caja)
          if (tipoMovimiento === 'traslado_bodegas') {
            setCantidadInput(response.data.productos[0].cantidad.toString());
          }
          
          setSuccess(`✅ Caja encontrada - ${response.data.productos[0].descripcion} (${response.data.productos[0].cantidad} unidades)`);
        }
        
        setTimeout(() => setSuccess(null), 4000);
      } else {
        // Si response.success es false, usar el mensaje del response
        const errorMessage = response?.message || 'Caja no encontrada';
        const errorCode = (response as { error?: string } | undefined)?.error;
        
        if (errorCode === 'NOT_FOUND') {
          setError('❌ Caja no encontrada. Verifica el código de la caja.');
        } else if (errorCode === 'INVALID_STATUS') {
          setError('⚠️ La caja existe pero está inactiva. Solo se pueden usar cajas activas.');
        } else if (errorCode === 'EMPTY_BOX') {
          setError('⚠️ La caja está vacía o no tiene stock disponible.');
        } else {
          setError(errorMessage);
        }
      }
    } catch (error) {
      console.error('Error al buscar caja:', error);
      
      // Manejar errores de red o del servidor
      const errorResponse = (error as { response?: { data?: { error?: string; message?: string } } } | undefined)?.response?.data;
      if (errorResponse) {
        const errorCode = errorResponse.error;
        if (errorCode === 'NOT_FOUND') {
          setError('❌ Caja no encontrada. Verifica el código de la caja.');
        } else if (errorCode === 'INVALID_STATUS') {
          setError('⚠️ La caja existe pero está inactiva. Solo se pueden usar cajas activas.');
        } else if (errorCode === 'EMPTY_BOX') {
          setError('⚠️ La caja está vacía o no tiene stock disponible.');
        } else {
          setError(errorResponse.message || 'Error al buscar la caja');
        }
      } else {
        setError('Error al buscar la caja. Verifica tu conexión.');
      }
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // MANEJO DEL FORMULARIO
  // ==========================================

  const handleAddItem = async () => {
    // ===== CASO ESPECIAL: VACIAR CAJA POR ABASTECIMIENTO =====
    // Este ajuste se maneja directamente en su propia UI (botón "Vaciar Caja Completa")
    if (tipoMovimiento === 'ajuste' && tipoAjuste === 'vaciar_caja_abastecimiento') {
      setError('Usa el botón "Vaciar Caja Completa" en lugar de agregar items manualmente');
      return;
    }

    // ===== CASO ESPECIAL: CAMBIAR TIPO DE STOCK =====
    if (tipoMovimiento === 'ajuste' && tipoAjuste === 'cambiar_tipo') {
      // Para sueltos
      if (tipoIngreso === 'suelto') {
        if (!productoEncontrado || !ubicacionRecomendada) {
          setError('Primero busca un producto');
          return;
        }

        if (!cantidadInput || Number(cantidadInput) <= 0) {
          setError('La cantidad debe ser mayor a 0');
          return;
        }

        if (Number(cantidadInput) > ubicacionRecomendada.cantidad_suelto) {
          setError(`⚠️ Cantidad excede el stock disponible. Disponible: ${ubicacionRecomendada.cantidad_suelto} piezas`);
          return;
        }

        const newItem: MovementItem = {
          id: Date.now(),
          sku: productoEncontrado.sku,
          descripcion: productoEncontrado.descripcion,
          cantidad: Number(cantidadInput),
          ubicacion_id: ubicacionRecomendada.id_ubicacion,
          ubicacion_nombre: ubicacionRecomendada.ubicacion_nombre,
          caja_codigo: null,
          caja_id: null,
          tipo_stock: 'general'
        };

        setTempItems([...tempItems, newItem]);
        setSuccess(`✅ ${cantidadInput} unidades de ${productoEncontrado.sku} se marcarán como DAMAGED`);
        
        // Limpiar
        setCantidadInput('');
        setSkuInput('');
        setProductoEncontrado(null);
        setUbicacionRecomendada(null);
        return;
      }

      // Para cajas
      if (tipoIngreso === 'caja') {
        if (!cajaEncontrada || productosCaja.length === 0) {
          setError('Primero busca una caja');
          return;
        }

        if (!cantidadInput || Number(cantidadInput) <= 0) {
          setError('La cantidad debe ser mayor a 0');
          return;
        }

        if (Number(cantidadInput) > productosCaja[0].cantidad) {
          setError(`⚠️ Cantidad excede el stock de la caja. Disponible: ${productosCaja[0].cantidad} piezas`);
          return;
        }

        const newItem: MovementItem = {
          id: Date.now(),
          sku: productosCaja[0].sku,
          descripcion: productosCaja[0].descripcion,
          cantidad: Number(cantidadInput),
          ubicacion_id: cajaEncontrada.id_ubicacion,
          ubicacion_nombre: cajaEncontrada.ubicacion_nombre,
          caja_codigo: cajaEncontrada.codigo_caja,
          caja_id: cajaEncontrada.id_caja,
          tipo_stock: 'general'
        };

        setTempItems([...tempItems, newItem]);
        setSuccess(`✅ ${cantidadInput} unidades de caja ${cajaEncontrada.codigo_caja} se marcarán como DAMAGED`);
        
        // Limpiar
        setCantidadInput('');
        setCajaInput('');
        setCajaEncontrada(null);
        setProductosCaja([]);
        return;
      }
    }

    // ===== CASO ESPECIAL: LIBERACIÓN DE PRODUCTOS =====
    if (tipoMovimiento === 'ajuste' && tipoAjuste === 'liberar_productos') {
      if (!cajaEncontrada || productosCaja.length === 0) {
        setError('Primero busca y selecciona una caja');
        return;
      }

      if (!cantidadInput || Number(cantidadInput) <= 0) {
        setError('La cantidad debe ser mayor a 0');
        return;
      }

      if (Number(cantidadInput) > productosCaja[0].cantidad) {
        setError(`⚠️ Cantidad excede el stock de la caja. Disponible: ${productosCaja[0].cantidad} piezas`);
        return;
      }

      if (!ubicacionDestinoInput) {
        setError('Selecciona la ubicación de destino');
        return;
      }

      const ubicacionDestino = ubicaciones.find(u => u.id_ubicacion === Number(ubicacionDestinoInput));
      if (!ubicacionDestino) {
        setError('Ubicación de destino no válida');
        return;
      }

      // Crear el item para liberación
      const newItem: MovementItem = {
        id: Date.now(),
        sku: productosCaja[0].sku,
        descripcion: productosCaja[0].descripcion,
        cantidad: Number(cantidadInput),
        ubicacion_id: cajaEncontrada.id_ubicacion, // Origen (donde está la caja)
        ubicacion_nombre: cajaEncontrada.ubicacion_nombre,
        ubicacion_destino_id: Number(ubicacionDestinoInput), // Destino (donde van los sueltos)
        ubicacion_destino_nombre: ubicacionDestino.nombre,
        caja_codigo: cajaEncontrada.codigo_caja,
        caja_id: cajaEncontrada.id_caja,
        tipo_stock: 'general'
      };

      setTempItems([...tempItems, newItem]);
      setSuccess(`✅ ${cantidadInput} unidades agregadas para liberar de caja ${cajaEncontrada.codigo_caja}`);
      
      // Limpiar campos
      setCantidadInput('');
      setCajaInput('');
      setCajaEncontrada(null);
      setProductosCaja([]);
      setUbicacionDestinoInput('');
      
      return; // Salir de la función aquí
    }

    // ===== CASOS NORMALES (otros movimientos) =====
    // Validaciones
    if (!productoEncontrado) {
      setError('Primero busca y selecciona un producto');
      return;
    }

    if (!cantidadInput || Number(cantidadInput) <= 0) {
      setError('La cantidad debe ser mayor a 0');
      return;
    }

    // En movimientos de salida y traslados, la ubicación ORIGEN se auto-selecciona
    let ubicacionFinal: Ubicacion | undefined;
    
    if (MOVIMIENTOS_SALIDA.includes(tipoMovimiento) || tipoMovimiento === 'traslado_bodegas') {
      // Para Salida/Traslado + Caja, usar la ubicación de la caja encontrada
      if (tipoIngreso === 'caja') {
        if (!cajaEncontrada || !productoSeleccionadoCaja) {
          setError('Primero busca y selecciona una caja');
          return;
        }
        
        // Validar stock del producto en la caja
        if (Number(cantidadInput) > productoSeleccionadoCaja.cantidad) {
          setError(`⚠️ Stock insuficiente. Disponible: ${productoSeleccionadoCaja.cantidad} unidades en la caja`);
          return;
        }
        
        ubicacionFinal = {
          id_ubicacion: cajaEncontrada.id_ubicacion,
          nombre: cajaEncontrada.ubicacion_nombre
        };
      } else if (tipoMovimiento === 'traslado_bodegas' && tipoIngreso === 'suelto') {
        // 🔄 Traslado de Bodegas con productos SUELTOS:
        // Elegir automáticamente como ORIGEN la primera bodega que tenga stock suficiente,
        // sin priorizar Bodega Oficina (id_ubicacion = 4) ni la ubicación destino.
        if (!stockDisponible || stockDisponible.length === 0) {
          setError('No hay stock disponible para este producto');
          return;
        }

        const cantidadSolicitada = Number(cantidadInput);
        const origenConSuficiente = stockDisponible.find(
          (u) => u.cantidad_suelto >= cantidadSolicitada
        );

        if (!origenConSuficiente) {
          // Obtener la mejor opción para informar al usuario (máximo disponible)
          const mejorOrigen = stockDisponible.reduce((max, u) =>
            u.cantidad_suelto > max.cantidad_suelto ? u : max
          , stockDisponible[0]);

          setError(
            `⚠️ Stock insuficiente. Ninguna bodega tiene suficientes productos sueltos. ` +
            `Máximo disponible: ${mejorOrigen.cantidad_suelto} unidades en ${mejorOrigen.ubicacion_nombre}`
          );
          return;
        }

        ubicacionFinal = {
          id_ubicacion: origenConSuficiente.id_ubicacion,
          nombre: origenConSuficiente.ubicacion_nombre
        };
      } else {
        // Para Salida + Suelto, usar ubicación recomendada
        // EXCEPCIÓN: salida_full/consigna por suelto usa ubicación recomendada (ya establecida en buscarProducto)
        const esSalidaFullConsignaSuelto = (tipoMovimiento === 'salida_full' || tipoMovimiento === 'salida_consigna' || tipoMovimiento === 'salida_consigna_bw') && tipoIngreso === 'suelto';
        
        if (esSalidaFullConsignaSuelto) {
          // Para salida_full/consigna por suelto, la ubicación ya se estableció en buscarProducto
          // Si no hay ubicacionRecomendada, significa que no se encontró stock
          if (!ubicacionRecomendada) {
            setError('No hay stock disponible para este producto. Busca el producto primero para que el sistema encuentre la ubicación automáticamente.');
            return;
          }
          
          // Validar que no exceda el stock disponible
          if (Number(cantidadInput) > ubicacionRecomendada.cantidad_suelto) {
            setError(`⚠️ Stock insuficiente. Disponible: ${ubicacionRecomendada.cantidad_suelto} unidades en ${ubicacionRecomendada.ubicacion_nombre}`);
            return;
          }
          
          ubicacionFinal = {
            id_ubicacion: ubicacionRecomendada.id_ubicacion,
            nombre: ubicacionRecomendada.ubicacion_nombre
          };
        } else {
          // Para otros movimientos de salida por suelto (incluyendo traslados)
          if (!ubicacionRecomendada) {
            setError('No hay stock disponible para este producto');
            return;
          }
          
          // PARA TRASLADOS: Si hay ubicación destino seleccionada, buscar la ubicación con MÁS stock
          // que NO sea la ubicación destino (para evitar validar stock en destino)
          if (tipoMovimiento === 'traslado_bodegas' && ubicacionDestinoInput) {
            const idDestino = Number(ubicacionDestinoInput);
            // Buscar la ubicación con más stock suelto que NO sea la destino
            const ubicacionConMasStock = stockDisponible
              ?.filter(u => u.id_ubicacion !== idDestino && u.cantidad_suelto > 0)
              .sort((a, b) => b.cantidad_suelto - a.cantidad_suelto)[0];
            
            if (ubicacionConMasStock) {
              // Validar stock en la ubicación origen (la que tiene más stock, excluyendo destino)
              if (Number(cantidadInput) > ubicacionConMasStock.cantidad_suelto) {
                setError(`⚠️ Stock insuficiente. Disponible: ${ubicacionConMasStock.cantidad_suelto} unidades en ${ubicacionConMasStock.ubicacion_nombre}`);
                return;
              }
              
              ubicacionFinal = {
                id_ubicacion: ubicacionConMasStock.id_ubicacion,
                nombre: ubicacionConMasStock.ubicacion_nombre
              };
            } else {
              setError('No hay stock disponible en ubicaciones diferentes a la destino');
              return;
            }
          } else {
            // Para otros movimientos (no traslados), usar ubicación recomendada normal
            // Validar que no exceda el stock disponible
            if (Number(cantidadInput) > ubicacionRecomendada.cantidad_suelto) {
              setError(`⚠️ Stock insuficiente. Disponible: ${ubicacionRecomendada.cantidad_suelto} unidades en ${ubicacionRecomendada.ubicacion_nombre}`);
              return;
            }
            
            ubicacionFinal = {
              id_ubicacion: ubicacionRecomendada.id_ubicacion,
              nombre: ubicacionRecomendada.ubicacion_nombre
            };
          }
        }
      }
    } else {
      // Para otros movimientos (ingresos, etc.), validar ubicación seleccionada
      // IMPORTANTE: Para traslados, NUNCA usar ubicacionInput, siempre usar ubicacionRecomendada
      if (tipoMovimiento === 'traslado_bodegas') {
        // Para traslados, SIEMPRE usar ubicacionRecomendada (donde está el stock)
        if (!ubicacionRecomendada) {
          setError('No hay stock disponible para este producto. Busca el producto primero para que el sistema encuentre la ubicación automáticamente.');
          return;
        }
        ubicacionFinal = {
          id_ubicacion: ubicacionRecomendada.id_ubicacion,
          nombre: ubicacionRecomendada.ubicacion_nombre
        };
      } else {
        // Para otros movimientos, validar ubicación seleccionada
        if (!ubicacionInput) {
          setError('La ubicación es requerida');
          return;
        }

        const ubicacion = ubicaciones.find(u => u.id_ubicacion === Number(ubicacionInput));
        if (!ubicacion) {
          setError('Ubicación no válida');
          return;
        }
        
        ubicacionFinal = ubicacion;
      }
    }
    
    // Validar que ubicacionFinal esté definida antes de continuar
    if (!ubicacionFinal) {
      setError('No se pudo determinar la ubicación. Por favor, busca el producto primero.');
      return;
    }

    if (tipoIngreso === 'caja' && !cajaInput.trim() && !MOVIMIENTOS_SALIDA.includes(tipoMovimiento) && tipoMovimiento !== 'traslado_bodegas') {
      setError('El código de caja es requerido');
      return;
    }

    // Validar ubicación destino para traslados
    if (tipoMovimiento === 'traslado_bodegas') {
      if (!ubicacionDestinoInput) {
        setError('Selecciona la ubicación de destino');
        return;
      }
      
      if (Number(ubicacionDestinoInput) === ubicacionFinal.id_ubicacion) {
        setError('La ubicación de destino debe ser diferente a la de origen');
        return;
      }
    }

    // Obtener ubicación destino si es traslado
    let ubicacionDestino: Ubicacion | undefined;
    if (tipoMovimiento === 'traslado_bodegas') {
      ubicacionDestino = ubicaciones.find(u => u.id_ubicacion === Number(ubicacionDestinoInput));
      if (!ubicacionDestino) {
        setError('Ubicación de destino no válida');
        return;
      }
    }

    // Para traslados con caja, auto-tomar TODA la cantidad de la caja
    let cantidadFinal = Number(cantidadInput);
    if (tipoMovimiento === 'traslado_bodegas' && tipoIngreso === 'caja' && productoSeleccionadoCaja) {
      cantidadFinal = productoSeleccionadoCaja.cantidad; // TODA la caja
      console.log(`📦 Traslado de caja completa: ${cantidadFinal} unidades`);
    }

    // Calcular disponibilidad futura
    const disponibilidadFutura = calcularDisponibilidadFutura(
      productoEncontrado.sku,
      cantidadFinal,
      tipoMovimiento
    );

    // Asegurar que tenemos el stock actual antes de agregar el item
    // Si stockGeneral es 0 pero el producto existe, intentar obtenerlo nuevamente
    let stockActualFinal = stockGeneral;
    if (stockActualFinal === 0 && productoEncontrado.id_producto) {
      console.log('⚠️ [AGREGAR ITEM] stockGeneral es 0, intentando obtener stock del backend...');
      try {
        const stockResponse = await apiClient.get(`/inventory/search/${productoEncontrado.sku.trim()}`) as ApiResponse<BusquedaStockResponse>;
        if (stockResponse && stockResponse.success && stockResponse.data) {
          stockActualFinal = stockResponse.data.stock_total || 0;
          console.log('✅ [AGREGAR ITEM] Stock obtenido del backend:', stockActualFinal);
        }
      } catch (err) {
        console.error('❌ [AGREGAR ITEM] Error al obtener stock:', err);
      }
    }

    // Crear item temporal
    const newItem: MovementItem = {
      id: Date.now(), // ID temporal
      sku: productoEncontrado.sku,
      descripcion: productoEncontrado.descripcion,
      cantidad: cantidadFinal,
      ubicacion_id: ubicacionFinal.id_ubicacion,
      ubicacion_nombre: ubicacionFinal.nombre,
      ubicacion_destino_id: ubicacionDestino?.id_ubicacion,
      ubicacion_destino_nombre: ubicacionDestino?.nombre,
      caja_codigo: tipoIngreso === 'caja' 
        ? ((MOVIMIENTOS_SALIDA.includes(tipoMovimiento) || tipoMovimiento === 'traslado_bodegas') && cajaEncontrada 
            ? cajaEncontrada.codigo_caja 
            : cajaInput.trim().toUpperCase())
        : null,
      caja_id: tipoIngreso === 'caja' && cajaEncontrada 
        ? cajaEncontrada.id_caja 
        : null,
      tipo_stock: (MOVIMIENTOS_SALIDA.includes(tipoMovimiento) || tipoMovimiento === 'traslado_bodegas') ? 'general' : tipoStockInput,
      // ✅ Nuevos campos para disponibilidad futura
      stock_actual: stockActualFinal,
      disponibilidad_futura: disponibilidadFutura,
      id_producto: productoEncontrado.id_producto
    };

    console.log('📦 [AGREGAR ITEM] Agregando item con stock_actual:', stockActualFinal);
    console.log('📦 [AGREGAR ITEM] stockGeneral original:', stockGeneral);
    console.log('📦 [AGREGAR ITEM] Item completo:', newItem);

    // ==========================================
    // MEJORA: SUMAR CANTIDADES SI EL SKU SE REPITE
    // EXCEPCIÓN: VENTAS siempre crea registros separados (NO sumar)
    // ==========================================
    
    // Para ventas, SIEMPRE agregar como nuevo registro (NO sumar)
    if (tipoMovimiento === 'ventas') {
      setTempItems([...tempItems, newItem]);
      setSuccess(`✅ ${productoEncontrado.descripcion} agregado a la lista (cantidad: ${newItem.cantidad})`);
    } else {
      // Para otros movimientos, buscar si ya existe un item con el mismo SKU, ubicación, caja y tipo de stock
      const itemExistenteIndex = tempItems.findIndex(item => 
        item.sku === newItem.sku &&
        item.ubicacion_id === newItem.ubicacion_id &&
        item.caja_codigo === newItem.caja_codigo &&
        item.tipo_stock === newItem.tipo_stock &&
        // Para traslados, también comparar ubicación destino
        (tipoMovimiento !== 'traslado_bodegas' || item.ubicacion_destino_id === newItem.ubicacion_destino_id)
      );

      if (itemExistenteIndex !== -1) {
        // Si existe, sumar las cantidades
        const itemExistente = tempItems[itemExistenteIndex];
        const nuevaCantidad = itemExistente.cantidad + newItem.cantidad;
        
        // Actualizar el item existente con la nueva cantidad
        const itemsActualizados = [...tempItems];
        itemsActualizados[itemExistenteIndex] = {
          ...itemExistente,
          cantidad: nuevaCantidad,
          // Recalcular disponibilidad futura con la nueva cantidad total
          disponibilidad_futura: calcularDisponibilidadFutura(
            newItem.sku,
            nuevaCantidad,
            tipoMovimiento
          )
        };
        
        setTempItems(itemsActualizados);
        setSuccess(`✅ ${productoEncontrado.descripcion} - Cantidad actualizada: ${itemExistente.cantidad} + ${newItem.cantidad} = ${nuevaCantidad}`);
      } else {
        // Si no existe, agregar nuevo item
        setTempItems([...tempItems, newItem]);
        setSuccess(`✅ ${productoEncontrado.descripcion} agregado a la lista`);
      }
    }
    
    // Guardar preferencias para este tipo de movimiento (con debounce ya incluido en la función)
    saveMovementPreferences(tipoMovimiento, {
      proveedor_id: MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) ? parseInt(proveedorId) : undefined,
      canal_id: (MOVIMIENTOS_SALIDA.includes(tipoMovimiento) || tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full') ? parseInt(canalId) : undefined,
      ubicacion_id: parseInt(ubicacionInput) || undefined,
      tipo_ingreso: tipoIngreso,
      tipo_stock: tipoStockInput
    });
    
    // Limpiar campos y búsqueda
    limpiarBusqueda();
    
    // Auto-limpiar mensaje
    setTimeout(() => setSuccess(null), 2000);
  };

  const handleRemoveItem = (id: number) => {
    setTempItems(tempItems.filter(item => item.id !== id));
  };

  const handleSaveMovement = async () => {
    if (tempItems.length === 0) {
      setError('Agrega al menos un item al movimiento');
      return;
    }

    // Validar proveedor para todos los tipos de ingreso de mercancía
    const esIngresoMercancia = MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento);
    
    if (esIngresoMercancia && !proveedorId) {
      setError('Selecciona un proveedor');
      return;
    }

    // Validar canal para movimientos de salida, devoluciones y retiros de Full
    if ((MOVIMIENTOS_SALIDA.includes(tipoMovimiento) || tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full') && !canalId) {
      setError('Selecciona un canal');
      return;
    }

    // Validar número de envío Full (obligatorio solo para salida_full)
    if (tipoMovimiento === 'salida_full' && !numeroEnvioFull.trim()) {
      setError('Ingresa el número de envío Full');
      return;
    }

    // Validar motivo para traslados entre bodegas
    if (tipoMovimiento === 'traslado_bodegas' && !motivoMovimiento.trim()) {
      setError('Ingresa el motivo del traslado');
      return;
    }

    setLoading(true);

    try {
      // Preparar datos para enviar al backend
      const movimientoData = {
        tipo_movimiento: tipoMovimiento,
        tipo_ajuste: tipoAjuste || null,
        id_proveedor: esIngresoMercancia ? parseInt(proveedorId) : null,
        id_canal: (MOVIMIENTOS_SALIDA.includes(tipoMovimiento) || tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full') ? parseInt(canalId) : null,
        numero_envio_full: numeroEnvioFull.trim() || null,
        motivo: tipoMovimiento === 'traslado_bodegas' ? motivoMovimiento.trim() : null,
        items: tempItems.map(item => {
          // El id_producto ya está guardado en el item cuando se agregó (línea 1205)
          // Si por alguna razón no está, intentar obtenerlo del array de productos como fallback
          const idProducto = item.id_producto || productos.find(p => p.sku === item.sku)?.id_producto;
          
          // Validar que tenemos id_producto antes de continuar
          if (!idProducto) {
            console.error('❌ Error: No se pudo obtener id_producto para el item:', item);
            throw new Error(`No se pudo obtener el ID del producto para ${item.sku}. Por favor, elimina este item y agrégalo nuevamente.`);
          }
          
          // Para movimientos de salida, la caja y ubicación son de ORIGEN (de donde sale el stock)
          const esMovimientoSalida = MOVIMIENTOS_SALIDA.includes(tipoMovimiento);
          const esTraslado = tipoMovimiento === 'traslado_bodegas';
          const esLiberacion = tipoMovimiento === 'ajuste' && tipoAjuste === 'liberar_productos';
          const esCambioTipo = tipoMovimiento === 'ajuste' && tipoAjuste === 'cambiar_tipo';
          const esVaciarCaja = tipoMovimiento === 'ajuste' && tipoAjuste === 'vaciar_caja_abastecimiento';
          
          return {
            id_producto: idProducto,
            producto_sku: item.sku,
            producto_descripcion: item.descripcion,
            cantidad: item.cantidad,
            // Ubicación origen: Salidas, Traslados, Liberación, Cambio de Tipo y Vaciar Caja
            id_ubicacion_origen: (esMovimientoSalida || esTraslado || esLiberacion || esCambioTipo || esVaciarCaja) ? item.ubicacion_id : null,
            // Ubicación destino: Ingresos, Traslados y Liberación
            id_ubicacion_destino: (!esMovimientoSalida && !esTraslado && !esLiberacion && !esCambioTipo && !esVaciarCaja) ? item.ubicacion_id : ((esTraslado || esLiberacion) ? item.ubicacion_destino_id : null),
            ubicacion_destino_nombre: (esTraslado || esLiberacion) ? item.ubicacion_destino_nombre : (!esMovimientoSalida && !esCambioTipo && !esVaciarCaja ? item.ubicacion_nombre : undefined),
            // Caja de origen o destino según el tipo (enviar ID numérico de la caja)
            id_caja_origen: (esMovimientoSalida || esTraslado || esLiberacion || esCambioTipo || esVaciarCaja) ? item.caja_id : null,
            caja_origen_codigo: (esMovimientoSalida || esTraslado || esLiberacion || esCambioTipo || esVaciarCaja) ? item.caja_codigo : null,
            id_caja_destino: (!esMovimientoSalida && !esTraslado && !esLiberacion && !esCambioTipo && !esVaciarCaja) ? item.caja_id : null,
            caja_destino_codigo: (!esMovimientoSalida && !esTraslado && !esLiberacion && !esCambioTipo && !esVaciarCaja) ? item.caja_codigo : null,
            // Tipo de stock
            tipo_stock_origen: (esMovimientoSalida || esTraslado || esLiberacion || esCambioTipo || esVaciarCaja) ? item.tipo_stock : null,
            tipo_stock_destino: (!esMovimientoSalida && !esTraslado && !esLiberacion && !esCambioTipo && !esVaciarCaja) ? item.tipo_stock : null
          };
        }),
        creado_por: authenticatedUser?.id || '' // ID del usuario actual
      };

      // Llamar al endpoint de movimientos usando apiClient (para que pase por el interceptor)
      // NOTA: apiClient ya retorna response.data directamente (ver interceptor en client.ts)
      const result = await apiClient.post('/movements/batch', movimientoData) as CreateMovimientosResponse;

      console.log('📦 [GUARDAR MOVIMIENTO] Respuesta del backend:', result);

      if (result && result.success) {
        setSuccess('✅ Movimiento guardado como PENDIENTE');
        setTempItems([]);
        setShowForm(false);
        setProveedorId('');
        setCanalId('');
        setNumeroEnvioFull('');
        setMotivoMovimiento('');
        setTipoMovimiento('ingreso_mercancia');
        setTipoAjuste('');
        setLoading(false);
        loadMovements();
        
        setTimeout(() => setSuccess(null), 3000);
      } else {
        const errorMessage = result?.message || 'Error al guardar el movimiento';
        console.error('❌ [GUARDAR MOVIMIENTO] Error en respuesta:', errorMessage);
        setError(errorMessage);
        setLoading(false);
      }
    } catch (error) {
      console.error('Error al guardar movimiento:', error);
      
      // Extraer mensaje de error del backend
      let errorMessage = 'Error al guardar el movimiento';
      
      if (error && typeof error === 'object') {
        const err = error as { message?: string; response?: { data?: { message?: string } } };
        if (err.message) {
          errorMessage = err.message;
        } else if (err.response?.data?.message) {
          errorMessage = err.response.data.message;
        }
      }
      
      setError(errorMessage);
      setLoading(false);
    }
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
    setCanalId('');
    setNumeroEnvioFull('');
    setTipoMovimiento('ingreso_mercancia');
    setTipoAjuste('');
    setMotivoMovimiento('');
    setSkuInput('');
    setCantidadInput('');
    setUbicacionInput('');
    setCajaInput('');
  };

  // ==========================================
  // APROBAR/RECHAZAR MOVIMIENTO
  // ==========================================

  const handleApprove = async (movimiento: Movement) => {
    if (!window.confirm(`¿Aprobar el movimiento #${movimiento.id_movimiento}?`)) {
      return;
    }

    setLoading(true);
    
    try {
      // Llamar al endpoint para aprobar el movimiento usando apiClient
      // NOTA: apiClient ya retorna response.data directamente (ver interceptor en client.ts)
      const result = await apiClient.patch(`/movements/${movimiento.id_movimiento}`, {
        estado: 'aprobado',
        aprobado_por: authenticatedUser?.id || '' // ID del usuario actual
      }) as MovimientoResponse;

      console.log('✅ [APROBAR MOVIMIENTO] Respuesta del backend:', result);

      if (result && result.success) {
        setSuccess(`✅ Movimiento #${movimiento.id_movimiento} APROBADO. Stock actualizado.`);
        loadMovements();
        setTimeout(() => setSuccess(null), 3000);
      } else {
        const errorMessage = result?.message || 'Error al aprobar el movimiento';
        console.error('❌ [APROBAR MOVIMIENTO] Error en respuesta:', errorMessage);
        setError(errorMessage);
      }
    } catch (error) {
      console.error('Error al aprobar movimiento:', error);
      setError('Error al conectar con el servidor');
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async (movimiento: Movement) => {
    const motivo = window.prompt(`¿Por qué rechazas el movimiento #${movimiento.id_movimiento}?`);
    
    if (!motivo || motivo.trim() === '') {
      setError('Debes proporcionar un motivo de rechazo');
      return;
    }

    setLoading(true);
    setError(null);
    
    try {
      const payload = {
        estado: 'rechazado',
        motivo: motivo,
        aprobado_por: authenticatedUser?.id || '' // ID del usuario actual
      };

      console.log('📤 [RECHAZAR MOVIMIENTO] Enviando rechazo:', payload);

      // Llamar al endpoint para rechazar usando apiClient
      // NOTA: apiClient ya retorna response.data directamente (ver interceptor en client.ts)
      const result = await apiClient.patch(`/movements/${movimiento.id_movimiento}`, payload) as MovimientoResponse;

      console.log('❌ [RECHAZAR MOVIMIENTO] Respuesta del backend:', result);

      if (result && result.success) {
        setSuccess(`✅ Movimiento #${movimiento.id_movimiento} RECHAZADO. Reserva devuelta al stock.`);
        loadMovements();
        setTimeout(() => setSuccess(null), 3000);
      } else {
        const errorMessage = result?.message || 'Error al rechazar el movimiento';
        console.error('❌ [RECHAZAR MOVIMIENTO] Error en respuesta:', errorMessage);
        setError(errorMessage);
      }
    } catch (error) {
      console.error('Error al rechazar movimiento:', error);
      setError('Error al conectar con el servidor');
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // DESCARGAR REPORTE DE MOVIMIENTOS
  // ==========================================

  const handleOpenReportConfig = () => {
    // Pre-llenar con filtros actuales si existen
    if (filtroFechaInicio) setReportFechaInicio(filtroFechaInicio);
    if (filtroFechaFin) setReportFechaFin(filtroFechaFin);
    if (filtroNumeroEnvio) setReportNumeroEnvioFull(filtroNumeroEnvio);
    
    setShowReportConfigModal(true);
  };

  const handleCloseReportConfig = () => {
    setShowReportConfigModal(false);
  };

  const handleGenerateReport = async () => {
    // Validar que al menos un tipo esté seleccionado
    if (!reportIncluirExternos && !reportIncluirInternos && !reportIncluirAjustes) {
      setError('Debes seleccionar al menos un tipo de movimiento para generar el reporte');
      return;
    }

    setDownloadingReport(true);
    setError(null);
    setShowReportConfigModal(false);
    
    try {
      console.log('📥 Descargando reporte de movimientos...');
      
      // Construir URL con filtros
      const params = new URLSearchParams();
      if (reportFechaInicio) params.append('fechaInicio', reportFechaInicio);
      if (reportFechaFin) params.append('fechaFin', reportFechaFin);
      if (reportNumeroEnvioFull) params.append('numeroEnvioFull', reportNumeroEnvioFull);
      
      // Tipos a incluir
      if (!reportIncluirExternos) params.append('excluirExternos', 'true');
      if (!reportIncluirInternos) params.append('excluirInternos', 'true');
      if (!reportIncluirAjustes) params.append('excluirAjustes', 'true');
      
      const url = `/reports/movements${params.toString() ? `?${params.toString()}` : ''}`;
      
      // Hacer petición
      const response = await apiClient.get(url, {
        responseType: 'blob'
      });
      
      // Crear blob y descargar
      const blob = new Blob([response.data], { 
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
      });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      
      // Obtener filename del header si existe
      const contentDisposition = response.headers['content-disposition'];
      let filename = 'Reporte_Movimientos.xlsx';
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="?(.+)"?/);
        if (filenameMatch && filenameMatch[1]) {
          filename = filenameMatch[1];
        }
      }
      
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);
      
      setSuccess('✅ Reporte descargado exitosamente');
      setTimeout(() => setSuccess(null), 3000);
      
    } catch (error) {
      console.error('❌ Error al descargar reporte:', error);
      const err = error as { response?: { status?: number; data?: { error?: string } } };
      if (err.response?.status === 400 && err.response.data?.error === 'NO_DATA') {
        setError('No hay movimientos aprobados con los filtros seleccionados');
      } else {
        setError('Error al descargar el reporte de movimientos');
      }
    } finally {
      setDownloadingReport(false);
    }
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
            canCreateMovements(authenticatedUser?.rol) && (
              <Button
                onClick={() => setShowForm(true)}
                variant="primary"
                className="dashboard-action-btn-primary"
              >
                ➕ Nuevo Movimiento
                <small style={{ 
                  display: 'block', 
                  fontSize: '0.7rem', 
                  marginTop: '4px',
                  opacity: 0.7,
                  fontWeight: 'normal'
                }}>
                  (Ctrl+Shift+M / Cmd+Shift+M)
                </small>
              </Button>
            )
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
                      {movementOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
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
                        <option value="liberar_productos">🔓 Liberar Productos de Caja</option>
                        <option value="meter_productos">📥 Meter Productos a Caja</option>
                        <option value="cambiar_tipo">🏷️ Cambiar Tipo de Stock (Merma)</option>
                        <option value="vaciar_caja_abastecimiento">🗑️ Vaciar Caja por Abastecimiento</option>
                        <option value="editar_stock_directo">✏️ Editar Cantidad en Stock (modo edición)</option>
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

              {/* Paso 2: Formulario para Cambiar Tipo de Stock */}
              {tipoMovimiento === 'ajuste' && tipoAjuste === 'cambiar_tipo' && (
                <div className="form-section">
                  <h3 className="section-title">2. Seleccionar Tipo y Buscar Producto</h3>
                  
                  {/* Radio: Suelto o Caja */}
                  <div className="form-row">
                    <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                      <label>¿El producto está suelto o en caja? *</label>
                      <div className="radio-group">
                        <label className="radio-option">
                          <input
                            type="radio"
                            name="tipoIngreso"
                            value="suelto"
                            checked={tipoIngreso === 'suelto'}
                            onChange={(e) => setTipoIngreso(e.target.value as TipoIngreso)}
                          />
                          <span>📦 Suelto</span>
                        </label>
                        <label className="radio-option">
                          <input
                            type="radio"
                            name="tipoIngreso"
                            value="caja"
                            checked={tipoIngreso === 'caja'}
                            onChange={(e) => setTipoIngreso(e.target.value as TipoIngreso)}
                          />
                          <span>📦 Caja</span>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Búsqueda de Producto Suelto */}
                  {tipoIngreso === 'suelto' && (
                    <>
                      <div className="form-row">
                        <div className="form-group">
                          <label>SKU o EAN del Producto *</label>
                          <Input
                            type="text"
                            value={skuInput}
                            onChange={setSkuInput}
                            placeholder="Ej: S-O_12345 o código EAN"
                          />
                        </div>
                        <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end' }}>
                          <Button
                            onClick={() => buscarProducto(skuInput)}
                            disabled={!skuInput.trim() || loading}
                          >
                            🔍 Buscar
                          </Button>
                        </div>
                      </div>

                      {/* Info del producto y stock encontrado */}
                      {productoEncontrado && (
                        <div className="stock-info-card" style={{ marginTop: '1rem', padding: '1rem', backgroundColor: isDarkMode ? '#1f2937' : '#f0f9ff', borderRadius: '8px', border: `1px solid ${isDarkMode ? '#374151' : '#bfdbfe'}` }}>
                          <div className="stock-header" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <span style={{ fontSize: '1.5rem' }}>📦</span>
                            <div style={{ flex: 1 }}>
                              <h4 style={{ margin: '0 0 4px 0', fontSize: '1rem', fontWeight: '600' }}>
                                {productoEncontrado.sku} - {productoEncontrado.descripcion}
                              </h4>
                              {stockGeneral > 0 && (
                                <p style={{ margin: '4px 0', fontSize: '0.875rem', color: isDarkMode ? '#9ca3af' : '#4b5563' }}>
                                  📊 Stock total: <strong style={{ color: '#059669', fontSize: '1rem' }}>{stockGeneral}</strong> unidades
                                </p>
                              )}
                              {ubicacionRecomendada && (
                                <p style={{ margin: '4px 0', fontSize: '0.875rem', color: isDarkMode ? '#9ca3af' : '#4b5563' }}>
                                  📍 Stock suelto: <strong style={{ color: '#059669' }}>{ubicacionRecomendada.cantidad_suelto}</strong> piezas en {ubicacionRecomendada.ubicacion_nombre}
                                </p>
                              )}
                              {stockDisponible && stockDisponible.length > 0 && (
                                <p style={{ margin: '4px 0', fontSize: '0.875rem', color: isDarkMode ? '#9ca3af' : '#4b5563' }}>
                                  📦 Ubicaciones con stock: {stockDisponible.length}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Cantidad a marcar como damaged */}
                      {ubicacionRecomendada && (
                        <div className="form-row" style={{ marginTop: '1rem' }}>
                          <div className="form-group">
                            <label>Cantidad a Marcar como DAMAGED (Merma) *</label>
                            <input
                              type="number"
                              value={cantidadInput}
                              onChange={(e) => setCantidadInput(e.target.value)}
                              placeholder="Cantidad"
                              className="form-input"
                              min="1"
                              max={ubicacionRecomendada.cantidad_suelto}
                            />
                            <small style={{ color: '#666', fontSize: '0.875rem' }}>
                              Máximo: {ubicacionRecomendada.cantidad_suelto} piezas
                            </small>
                          </div>
                          <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end' }}>
                            <div style={{ width: '100%' }}>
                              <Button
                                onClick={handleAddItem}
                                disabled={!cantidadInput || loading}
                              >
                                ➕ Agregar
                              </Button>
                            </div>
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {/* Búsqueda de Caja */}
                  {tipoIngreso === 'caja' && (
                    <>
                      <div className="form-row">
                        <div className="form-group">
                          <label>Código de Caja *</label>
                          <input
                            type="text"
                            value={cajaInput}
                            onChange={(e) => setCajaInput(e.target.value)}
                            placeholder="Ej: 01, 02, ABC123"
                            className="form-input"
                          />
                        </div>
                        <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end' }}>
                          <Button
                            onClick={() => buscarCaja(cajaInput)}
                            disabled={!cajaInput.trim() || loading}
                          >
                            🔍 Buscar
                          </Button>
                        </div>
                      </div>

                      {/* Info de la caja */}
                      {cajaEncontrada && productosCaja.length > 0 && (
                        <>
                          <div className="stock-info-card" style={{ marginTop: '1rem' }}>
                            <div className="stock-header">
                              <span className="stock-icon">📦</span>
                              <div>
                                <h4>Caja {cajaEncontrada.codigo_caja}</h4>
                                <p className="stock-subtitle">
                                  Ubicación: <strong>{cajaEncontrada.ubicacion_nombre}</strong>
                                </p>
                                <p className="stock-subtitle">
                                  Producto: <strong>{productosCaja[0].sku} - {productosCaja[0].descripcion}</strong>
                                </p>
                                <p className="stock-subtitle">
                                  Cantidad en caja: <strong>{productosCaja[0].cantidad} piezas</strong>
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="form-row" style={{ marginTop: '1rem' }}>
                            <div className="form-group">
                              <label>Cantidad a Marcar como DAMAGED (Merma) *</label>
                              <input
                                type="number"
                                value={cantidadInput}
                                onChange={(e) => setCantidadInput(e.target.value)}
                                placeholder="Cantidad"
                                className="form-input"
                                min="1"
                                max={productosCaja[0].cantidad}
                              />
                              <small style={{ color: '#666', fontSize: '0.875rem' }}>
                                Máximo: {productosCaja[0].cantidad} piezas
                              </small>
                            </div>
                            <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end' }}>
                              <div style={{ width: '100%' }}>
                                <Button
                                  onClick={handleAddItem}
                                  disabled={!cantidadInput || loading}
                                >
                                  ➕ Agregar
                                </Button>
                              </div>
                            </div>
                          </div>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Paso 2: Formulario para Liberación de Productos */}
              {tipoMovimiento === 'ajuste' && tipoAjuste === 'liberar_productos' && (
                <div className="form-section">
                  <h3 className="section-title">2. Buscar Caja</h3>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label>Código de Caja *</label>
                      <input
                        type="text"
                        value={cajaInput}
                        onChange={(e) => setCajaInput(e.target.value)}
                        placeholder="Ej: 01, 02, ABC123"
                        className="form-input"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            buscarCaja(cajaInput);
                          }
                        }}
                      />
                    </div>
                    <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end' }}>
                      <Button
                        onClick={() => buscarCaja(cajaInput)}
                        disabled={!cajaInput.trim() || loading}
                      >
                        🔍 Buscar Caja
                      </Button>
                    </div>
                  </div>

                  {/* Información de la caja encontrada */}
                  {cajaEncontrada && productosCaja.length > 0 && (
                    <div className="stock-info-card" style={{ marginTop: '1rem' }}>
                      <div className="stock-header">
                        <span className="stock-icon">📦</span>
                        <div>
                          <h4>Caja {cajaEncontrada.codigo_caja}</h4>
                          <p className="stock-subtitle">
                            Ubicación: <strong>{cajaEncontrada.ubicacion_nombre}</strong>
                          </p>
                          <p className="stock-subtitle">
                            Producto: <strong>{productosCaja[0].sku} - {productosCaja[0].descripcion}</strong>
                          </p>
                          <p className="stock-subtitle">
                            Cantidad en caja: <strong>{productosCaja[0].cantidad} piezas</strong>
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Cantidad y Ubicación Destino */}
                  {cajaEncontrada && productosCaja.length > 0 && (
                    <>
                      <h3 className="section-title" style={{ marginTop: '2rem' }}>3. Cantidad y Destino</h3>
                      
                      <div className="form-row">
                        <div className="form-group">
                          <label>Cantidad a Liberar *</label>
                          <input
                            type="number"
                            value={cantidadInput}
                            onChange={(e) => setCantidadInput(e.target.value)}
                            placeholder="Cantidad"
                            className="form-input"
                            min="1"
                            max={productosCaja[0].cantidad}
                          />
                          <small style={{ color: '#666', fontSize: '0.875rem' }}>
                            Máximo: {productosCaja[0].cantidad} piezas
                          </small>
                        </div>
                        
                        <div className="form-group">
                          <label>Ubicación Destino (sueltos) *</label>
                          <select
                            value={ubicacionDestinoInput}
                            onChange={(e) => setUbicacionDestinoInput(e.target.value)}
                            className="form-select"
                            required
                          >
                            <option value="">Selecciona ubicación</option>
                            {ubicaciones.map(u => (
                              <option key={u.id_ubicacion} value={u.id_ubicacion}>
                                {u.nombre}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="form-row" style={{ marginTop: '1rem' }}>
                        <div style={{ width: '100%' }}>
                          <Button
                            onClick={handleAddItem}
                            disabled={!cantidadInput || !ubicacionDestinoInput || loading}
                          >
                            ➕ Agregar a Lista
                          </Button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Formulario Específico: Vaciar Caja por Abastecimiento */}
              {tipoMovimiento === 'ajuste' && tipoAjuste === 'vaciar_caja_abastecimiento' && (
                <div className="form-section">
                  <h3 className="section-title">2. Buscar y Vaciar Caja</h3>
                  
                  <div className="form-row">
                    <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                      <label>Código de Caja *</label>
                      <div className="search-container">
                        <input
                          type="text"
                          value={cajaInput}
                          onChange={(e) => setCajaInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && cajaInput.trim()) {
                              e.preventDefault();
                              buscarCaja(cajaInput);
                            }
                          }}
                          placeholder="Escanea o escribe el código de caja y presiona Enter"
                          className="form-input"
                        />
                        <Button
                          onClick={() => buscarCaja(cajaInput)}
                          variant="secondary"
                          className="search-btn"
                          disabled={!cajaInput.trim() || loading}
                        >
                          🔍 Buscar
                        </Button>
                      </div>
                      <small style={{ color: isDarkMode ? '#94a3b8' : '#64748b', marginTop: '4px', display: 'block' }}>
                        📦 Busca la caja que deseas vaciar por abastecimiento
                      </small>
                    </div>
                  </div>

                  {/* Mostrar contenido de la caja encontrada */}
                  {cajaEncontrada && cajaEncontrada.productos && cajaEncontrada.productos.length > 0 && (
                    <div className="caja-info-card" style={{
                      background: 'linear-gradient(135deg, #fff7ed 0%, #fed7aa 100%)',
                      border: '2px solid #f97316',
                      borderRadius: '12px',
                      padding: '20px',
                      marginTop: '16px'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                        <span style={{ fontSize: '2rem' }}>📦</span>
                        <div style={{ flex: 1 }}>
                          <h4 style={{ margin: '0 0 4px 0', color: '#9a3412', fontSize: '1.1rem', fontWeight: '700' }}>
                            {cajaEncontrada.codigo_caja}
                          </h4>
                          <p style={{ margin: 0, color: isDarkMode ? '#fbbf24' : '#78350f', fontSize: '0.875rem' }}>
                            📍 {cajaEncontrada.ubicacion_nombre} • 
                            {cajaEncontrada.es_mixta ? ' 🔀 Caja Mixta' : ' 📦 Caja Simple'} • 
                            {cajaEncontrada.productos?.length || 0} producto{(cajaEncontrada.productos?.length || 0) > 1 ? 's' : ''}
                          </p>
                        </div>
                      </div>

                      {/* Lista de productos en la caja */}
                      <div style={{ 
                        background: 'white', 
                        borderRadius: '8px', 
                        padding: '12px',
                        marginBottom: '12px'
                      }}>
                        <p style={{ margin: '0 0 8px 0', fontSize: '0.875rem', fontWeight: '600', color: isDarkMode ? '#fbbf24' : '#78350f' }}>
                          Contenido de la caja:
                        </p>
                        {cajaEncontrada.productos?.map((prod: ProductoEnCaja, idx: number) => (
                          <div key={prod.id_producto ?? idx} style={{
                            padding: '8px',
                            borderBottom: idx < (cajaEncontrada.productos?.length || 0) - 1 ? '1px solid #e5e7eb' : 'none',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                          }}>
                            <div>
                              <span style={{ fontWeight: '600', color: '#1e293b' }}>{prod.sku}</span>
                              <span style={{ color: isDarkMode ? '#94a3b8' : '#64748b', marginLeft: '8px', fontSize: '0.875rem' }}>
                                {prod.descripcion}
                              </span>
                            </div>
                            <span style={{
                              background: '#dbeafe',
                              color: '#1e40af',
                              padding: '4px 12px',
                              borderRadius: '6px',
                              fontWeight: '700',
                              fontSize: '0.875rem'
                            }}>
                              {prod.cantidad} pzs
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Botón para vaciar caja */}
                      <Button
                        onClick={() => {
                          // Agregar todos los productos de la caja a la lista temporal
                          const nuevosItems = (cajaEncontrada.productos || []).map((prod: ProductoEnCaja) => ({
                            id: Date.now() + Math.random(),
                            sku: prod.sku,
                            descripcion: prod.descripcion,
                            cantidad: prod.cantidad,
                            ubicacion_id: cajaEncontrada.id_ubicacion,
                            ubicacion_nombre: cajaEncontrada.ubicacion_nombre,
                            caja_codigo: cajaEncontrada.codigo_caja,
                            caja_id: cajaEncontrada.id_caja,
                            tipo_stock: (prod.tipo === 'reserva' || prod.tipo === 'damaged' ? prod.tipo : 'general') as 'general' | 'reserva' | 'damaged',
                            // ✅ Importante: incluir id_producto para que el backend lo reciba bien
                            id_producto: prod.id_producto,
                            // Opcional: reflejar stock actual en la caja
                            stock_actual: prod.cantidad,
                            disponibilidad_futura: 0 // Se vacía la caja → quedará en 0
                          }));

                          setTempItems(nuevosItems);
                          setSuccess(`✅ ${nuevosItems.length} producto(s) agregados. La caja se vaciará y marcará como inactiva al guardar.`);
                          // Limpiar búsqueda
                          setCajaInput('');
                          setCajaEncontrada(null);
                        }}
                        variant="primary"
                        disabled={!cajaEncontrada.productos || cajaEncontrada.productos.length === 0}
                      >
                        🗑️ Vaciar Caja Completa
                      </Button>
                      
                      <p style={{
                        margin: '12px 0 0 0',
                        fontSize: '0.875rem',
                        color: isDarkMode ? '#fbbf24' : '#92400e',
                        textAlign: 'center'
                      }}>
                        ⚠️ Esta acción eliminará TODO el contenido y marcará la caja como INACTIVA
                      </p>
                    </div>
                  )}

                  {/* Mostrar mensaje si la caja está vacía */}
                  {cajaEncontrada && (!cajaEncontrada.productos || cajaEncontrada.productos.length === 0) && (
                    <div className="error-message" style={{ marginTop: '16px' }}>
                      ⚠️ La caja está vacía. No hay productos para vaciar.
                    </div>
                  )}

                  {errorProducto && (
                    <div className="error-message">
                      {errorProducto}
                    </div>
                  )}
                </div>
              )}

              {/* Paso 2: Configuración específica para Traslado entre Bodegas */}
              {tipoMovimiento === 'traslado_bodegas' && (
                <div className="form-section" style={{ 
                  background: isDarkMode ? '#1e293b' : '#f8fafc', 
                  border: `2px solid ${isDarkMode ? '#475569' : '#e2e8f0'}`, 
                  borderRadius: '12px', 
                  padding: '20px',
                  marginBottom: '20px'
                }}>
                  <h3 className="section-title" style={{ color: isDarkMode ? '#e2e8f0' : '#1e293b', marginBottom: '16px' }}>
                    ⚙️ Configuración del Traslado
                    <span style={{ 
                      marginLeft: '8px', 
                      fontSize: '0.75rem', 
                      fontWeight: 'normal',
                      color: isDarkMode ? '#94a3b8' : '#64748b'
                    }}>
                      (Esta sección permanece fija hasta guardar)
                    </span>
                  </h3>
                  
                  <div className="form-row">
                    {/* Tipo de Traslado */}
                    <div className="form-group">
                      <label>Tipo de Traslado *</label>
                      <div className="radio-group">
                        <label className="radio-option">
                          <input
                            type="radio"
                            name="tipoIngresoTraslado"
                            value="suelto"
                            checked={tipoIngreso === 'suelto'}
                            onChange={(e) => setTipoIngreso(e.target.value as TipoIngreso)}
                          />
                          <span>🏷️ Productos Sueltos</span>
                        </label>
                        <label className="radio-option">
                          <input
                            type="radio"
                            name="tipoIngresoTraslado"
                            value="caja"
                            checked={tipoIngreso === 'caja'}
                            onChange={(e) => setTipoIngreso(e.target.value as TipoIngreso)}
                          />
                          <span>📦 Caja completa</span>
                        </label>
                      </div>
                    </div>

                    {/* Ubicación destino (solo para traslados) */}
                    <div className="form-group">
                      <label>Ubicación Destino *</label>
                      <select
                        value={ubicacionDestinoInput}
                        onChange={(e) => setUbicacionDestinoInput(e.target.value)}
                        className="form-select"
                        required
                      >
                        <option value="">Selecciona ubicación de destino</option>
                        {ubicaciones.map(u => (
                          <option key={u.id_ubicacion} value={u.id_ubicacion}>
                            {u.nombre}
                          </option>
                        ))}
                      </select>
                      <small style={{ color: isDarkMode ? '#94a3b8' : '#64748b', marginTop: '4px', display: 'block' }}>
                        📍 La caja/producto se moverá a esta ubicación
                      </small>
                    </div>

                    {/* Motivo del traslado */}
                    <div className="form-group">
                      <label>Motivo del Traslado *</label>
                      <Input
                        type="text"
                        value={motivoMovimiento}
                        onChange={setMotivoMovimiento}
                        placeholder="Ej: Reubicación por venta, reorganización de bodega, optimización de espacio..."
                      />
                      <small style={{ color: isDarkMode ? '#94a3b8' : '#64748b', marginTop: '4px', display: 'block', fontSize: '0.75rem' }}>
                        ✏️ Describe brevemente por qué se realiza este traslado (quedará registrado en el movimiento)
                      </small>
                    </div>
                  </div>
                </div>
              )}

              {/* Paso 2: Sección de Configuración Fija (solo para Ingresos de Mercancía, Devoluciones, Retiros, Ventas, Salida Full y Consignas) */}
              {(MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) || tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full' || tipoMovimiento === 'ventas' || tipoMovimiento === 'salida_full' || tipoMovimiento === 'salida_consigna' || tipoMovimiento === 'salida_consigna_bw') && (
                <div className="form-section" style={{ 
                  background: isDarkMode ? '#1e293b' : '#f8fafc', 
                  border: `2px solid ${isDarkMode ? '#475569' : '#e2e8f0'}`, 
                  borderRadius: '12px', 
                  padding: '20px',
                  marginBottom: '20px'
                }}>
                  <h3 className="section-title" style={{ color: isDarkMode ? '#e2e8f0' : '#1e293b', marginBottom: '16px' }}>
                    ⚙️ Configuración del Movimiento
                    <span style={{ 
                      marginLeft: '8px', 
                      fontSize: '0.75rem', 
                      fontWeight: 'normal',
                      color: isDarkMode ? '#94a3b8' : '#64748b'
                    }}>
                      (Esta sección permanece fija hasta guardar)
                    </span>
                  </h3>
                  
                  <div className="form-row">
                    {/* Proveedor (solo para ingresos) */}
                    {MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) && (
                      <div className="form-group">
                        <label>Proveedor *</label>
                        <>
                          {/* Botones rápidos para proveedores frecuentes (top 3) */}
                          {proveedores.length > 0 && (
                            <div style={{ 
                              display: 'flex', 
                              gap: '8px', 
                              marginBottom: '8px',
                              flexWrap: 'wrap'
                            }}>
                              {proveedores.slice(0, 3).map(prov => {
                                const isSelected = proveedorId === prov.id_proveedor.toString();
                                return (
                                  <button
                                    key={prov.id_proveedor}
                                    type="button"
                                    onClick={() => setProveedorId(prov.id_proveedor.toString())}
                                    style={{
                                      padding: '8px 16px',
                                      fontSize: '0.875rem',
                                      fontWeight: '600',
                                      background: isSelected 
                                        ? '#10b981' 
                                        : (isDarkMode ? '#334155' : '#e5e7eb'),
                                      color: isSelected 
                                        ? 'white' 
                                        : (isDarkMode ? '#e2e8f0' : '#374151'),
                                      border: `2px solid ${isSelected 
                                        ? '#059669' 
                                        : (isDarkMode ? '#475569' : '#d1d5db')}`,
                                      borderRadius: '8px',
                                      cursor: 'pointer',
                                      transition: 'all 0.2s',
                                      flex: '1',
                                      minWidth: '100px'
                                    }}
                                    title={`Seleccionar ${prov.nombre}`}
                                  >
                                    📦 {prov.nombre}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                          
                          {/* Selector de proveedor (siempre disponible) */}
                          <select
                            value={proveedorId}
                            onChange={handleProveedorChange}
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
                        </>
                      </div>
                    )}

                    {/* Canal (para devoluciones, retiros, ventas, salida_full y consignas) */}
                    {(tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full' || tipoMovimiento === 'ventas' || tipoMovimiento === 'salida_full' || tipoMovimiento === 'salida_consigna' || tipoMovimiento === 'salida_consigna_bw') && (
                      <div className="form-group">
                        <label>Canal de Venta *</label>
                        <>
                          {/* Botones rápidos para canales frecuentes */}
                          <div style={{ 
                            display: 'flex', 
                            gap: '8px', 
                            marginBottom: '8px',
                            flexWrap: 'wrap'
                          }}>
                            {(() => {
                              const canalML = canales.find(c => c.nombre.toLowerCase().includes('mercado') || c.nombre.toLowerCase().includes('ml'));
                              const canalLiverpool = canales.find(c => c.nombre.toLowerCase().includes('liverpool'));
                              const canalAmazon = canales.find(c => c.nombre.toLowerCase().includes('amazon'));
                              
                              return (
                                <>
                                  {canalML && (() => {
                                    const isSelected = canalId === canalML.id_canal.toString();
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => setCanalId(canalML.id_canal.toString())}
                                        style={{
                                          padding: '8px 16px',
                                          fontSize: '0.875rem',
                                          fontWeight: '600',
                                          background: isSelected ? '#3b82f6' : (isDarkMode ? '#334155' : '#e5e7eb'),
                                          color: isSelected ? 'white' : (isDarkMode ? '#e2e8f0' : '#374151'),
                                          border: `2px solid ${isSelected ? '#2563eb' : (isDarkMode ? '#475569' : '#d1d5db')}`,
                                          borderRadius: '8px',
                                          cursor: 'pointer',
                                          transition: 'all 0.2s',
                                          flex: '1',
                                          minWidth: '100px'
                                        }}
                                        title={`Seleccionar ${canalML.nombre}`}
                                      >
                                        🛒 {canalML.nombre}
                                      </button>
                                    );
                                  })()}
                                  {canalLiverpool && (() => {
                                    const isSelected = canalId === canalLiverpool.id_canal.toString();
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => setCanalId(canalLiverpool.id_canal.toString())}
                                        style={{
                                          padding: '8px 16px',
                                          fontSize: '0.875rem',
                                          fontWeight: '600',
                                          background: isSelected ? '#3b82f6' : (isDarkMode ? '#334155' : '#e5e7eb'),
                                          color: isSelected ? 'white' : (isDarkMode ? '#e2e8f0' : '#374151'),
                                          border: `2px solid ${isSelected ? '#2563eb' : (isDarkMode ? '#475569' : '#d1d5db')}`,
                                          borderRadius: '8px',
                                          cursor: 'pointer',
                                          transition: 'all 0.2s',
                                          flex: '1',
                                          minWidth: '100px'
                                        }}
                                        title={`Seleccionar ${canalLiverpool.nombre}`}
                                      >
                                        🏪 {canalLiverpool.nombre}
                                      </button>
                                    );
                                  })()}
                                  {canalAmazon && (() => {
                                    const isSelected = canalId === canalAmazon.id_canal.toString();
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => setCanalId(canalAmazon.id_canal.toString())}
                                        style={{
                                          padding: '8px 16px',
                                          fontSize: '0.875rem',
                                          fontWeight: '600',
                                          background: isSelected ? '#3b82f6' : (isDarkMode ? '#334155' : '#e5e7eb'),
                                          color: isSelected ? 'white' : (isDarkMode ? '#e2e8f0' : '#374151'),
                                          border: `2px solid ${isSelected ? '#2563eb' : (isDarkMode ? '#475569' : '#d1d5db')}`,
                                          borderRadius: '8px',
                                          cursor: 'pointer',
                                          transition: 'all 0.2s',
                                          flex: '1',
                                          minWidth: '100px'
                                        }}
                                        title={`Seleccionar ${canalAmazon.nombre}`}
                                      >
                                        📦 {canalAmazon.nombre}
                                      </button>
                                    );
                                  })()}
                                </>
                              );
                            })()}
                          </div>
                          
                          {/* Selector de canal (siempre disponible) */}
                          <select
                            value={canalId}
                            onChange={handleCanalChange}
                            className="form-select"
                            required
                          >
                            <option value="">Selecciona un canal</option>
                            {canales.map(c => (
                              <option key={c.id_canal} value={c.id_canal}>
                                {c.nombre}
                              </option>
                            ))}
                          </select>
                        </>
                      </div>
                    )}

                    {/* Número de Envío Full (solo para salida_full) */}
                    {tipoMovimiento === 'salida_full' && (
                      <div className="form-group">
                        <label>Número de Envío Full *</label>
                        <input
                          type="text"
                          value={numeroEnvioFull}
                          onChange={(e) => setNumeroEnvioFull(e.target.value)}
                          placeholder="Ej: AMZ123456789"
                          className="form-input"
                          required
                        />
                        <small style={{ display: 'block', marginTop: '4px', color: isDarkMode ? '#94a3b8' : '#64748b', fontSize: '0.75rem' }}>
                          💡 Ingresa el número de envío de Full (Amazon/ML)
                        </small>
                      </div>
                    )}

                    {/* Tipo de Salida (solo para salida_full y consignas) */}
                    {(tipoMovimiento === 'salida_full' || tipoMovimiento === 'salida_consigna' || tipoMovimiento === 'salida_consigna_bw') && (
                      <div className="form-group">
                        <label>Tipo de Salida *</label>
                        <div className="radio-group">
                          <label className="radio-option">
                            <input
                              type="radio"
                              name="tipoSalida"
                              value="suelto"
                              checked={tipoIngreso === 'suelto'}
                              onChange={(e) => setTipoIngreso(e.target.value as TipoIngreso)}
                            />
                            <span>🏷️ Productos Sueltos</span>
                          </label>
                          <label className="radio-option">
                            <input
                              type="radio"
                              name="tipoSalida"
                              value="caja"
                              checked={tipoIngreso === 'caja'}
                              onChange={(e) => setTipoIngreso(e.target.value as TipoIngreso)}
                            />
                            <span>📦 Cajas</span>
                          </label>
                        </div>
                        <small style={{ display: 'block', marginTop: '4px', color: isDarkMode ? '#94a3b8' : '#64748b', fontSize: '0.75rem' }}>
                          💡 Para cajas: ingresa el número de caja y se agregarán todos los productos con cantidad editable
                        </small>
                      </div>
                    )}

                    {/* Tipo de Ingreso (solo para ingresos, ventas siempre suelto) */}
                    {MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) && (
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
                            <span>📦 Cajas</span>
                          </label>
                        </div>
                        <small style={{ display: 'block', marginTop: '4px', color: isDarkMode ? '#94a3b8' : '#64748b', fontSize: '0.75rem' }}>
                          💡 Para cajas: ingresa el código de caja y luego escanea productos para agregarlos
                        </small>
                      </div>
                    )}
                    
                    {/* Indicador para devoluciones, retiros y ventas (siempre sueltos) */}
                    {(tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full' || tipoMovimiento === 'ventas') && (
                      <div className="form-group">
                        <label>Tipo de Ingreso</label>
                        <div style={{
                          padding: '12px',
                          background: isDarkMode ? '#064e3b' : '#f0fdf4',
                          border: `2px solid ${isDarkMode ? '#10b981' : '#86efac'}`,
                          borderRadius: '8px',
                          fontSize: '0.875rem',
                          color: isDarkMode ? '#6ee7b7' : '#166534'
                        }}>
                          <strong>🏷️ Solo Productos Sueltos</strong>
                          <div style={{ marginTop: '4px', fontSize: '0.8rem', opacity: 0.9 }}>
                            {tipoMovimiento === 'ventas' 
                              ? 'Las ventas solo consideran stock suelto (sin caja)'
                              : 'Las devoluciones y retiros de Full solo aceptan productos sueltos'}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Ubicación - Automática e inteligente para salida_full/consigna */}
                    {!((tipoMovimiento === 'salida_full' || tipoMovimiento === 'salida_consigna' || tipoMovimiento === 'salida_consigna_bw') && (tipoIngreso === 'caja' || tipoIngreso === 'suelto')) && !(tipoMovimiento === 'ventas') && tipoMovimiento !== 'traslado_bodegas' && (
                      <div className="form-group">
                        <label>
                          Ubicación *
                          {ubicacionInput && (
                            <span style={{ 
                              marginLeft: '8px', 
                              fontSize: '0.75rem', 
                              color: '#059669',
                              fontWeight: 'normal'
                            }}>
                              ✓ Auto-seleccionada
                            </span>
                          )}
                        </label>
                        <select
                          value={ubicacionInput}
                          onChange={handleUbicacionChange}
                          className="form-select"
                          required
                            style={{
                              borderColor: ubicacionInput ? (isDarkMode ? '#10b981' : '#10b981') : undefined,
                              backgroundColor: ubicacionInput ? (isDarkMode ? '#064e3b' : '#f0fdf4') : undefined
                            }}
                          >
                            <option value="">Selecciona ubicación</option>
                            {ubicaciones.map(u => (
                              <option key={u.id_ubicacion} value={u.id_ubicacion}>
                                {u.nombre} {u.id_ubicacion === 4 ? '⭐' : ''}
                              </option>
                            ))}
                          </select>
                      </div>
                    )}
                    
                    {/* Para ventas: ubicación fija (ID 4 - Bodega Oficina) */}
                    {tipoMovimiento === 'ventas' && (
                      <div className="form-group">
                        <label>
                          Ubicación *
                          <span style={{ 
                            marginLeft: '8px', 
                            fontSize: '0.75rem', 
                            color: '#059669',
                            fontWeight: 'normal'
                          }}>
                            ✓ Fija (Bodega Oficina)
                          </span>
                        </label>
                        <div style={{
                          padding: '12px',
                          background: isDarkMode ? '#064e3b' : '#f0fdf4',
                          border: `2px solid ${isDarkMode ? '#10b981' : '#86efac'}`,
                          borderRadius: '8px',
                          fontSize: '0.875rem',
                          color: isDarkMode ? '#6ee7b7' : '#166534',
                          fontWeight: '600'
                        }}>
                          📍 Bodega Oficina (ID: 4)
                          <div style={{ marginTop: '4px', fontSize: '0.75rem', opacity: 0.9 }}>
                            Ubicación fija para ventas
                          </div>
                        </div>
                      </div>
                    )}
                    
                    {/* Para salida_full/consigna: ubicación automática e inteligente */}
                    {(tipoMovimiento === 'salida_full' || tipoMovimiento === 'salida_consigna' || tipoMovimiento === 'salida_consigna_bw') && (
                      <div className="form-group">
                        <label>
                          Ubicación
                          <span style={{ 
                            marginLeft: '8px', 
                            fontSize: '0.75rem', 
                            color: '#059669',
                            fontWeight: 'normal'
                          }}>
                            ✓ Automática e Inteligente
                          </span>
                        </label>
                        <div style={{
                          padding: '12px',
                          background: isDarkMode ? '#064e3b' : '#f0fdf4',
                          border: `2px solid ${isDarkMode ? '#10b981' : '#86efac'}`,
                          borderRadius: '8px',
                          fontSize: '0.875rem',
                          color: isDarkMode ? '#6ee7b7' : '#166534'
                        }}>
                          {tipoIngreso === 'caja' ? (
                            <>
                              <strong>📍 Se tomará de la caja</strong>
                              <div style={{ marginTop: '4px', fontSize: '0.8rem', opacity: 0.9 }}>
                                La ubicación se determinará automáticamente al buscar la caja
                              </div>
                            </>
                          ) : (
                            <>
                              <strong>📍 Selección Automática Inteligente</strong>
                              <div style={{ marginTop: '4px', fontSize: '0.8rem', opacity: 0.9 }}>
                                El sistema buscará primero en Bodega Oficina (ID: 4). Si no hay stock, buscará automáticamente en otras ubicaciones.
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
              
              {/* Paso 2: Información del proveedor/origen (solo para otros movimientos que no son ingresos/devoluciones/retiros/ventas/salida_full/consignas/traslados) */}
              {tipoMovimiento && tipoMovimiento !== 'ajuste' && !MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) && tipoMovimiento !== 'devolucion' && tipoMovimiento !== 'retiro_full' && tipoMovimiento !== 'ventas' && tipoMovimiento !== 'salida_full' && tipoMovimiento !== 'salida_consigna' && tipoMovimiento !== 'salida_consigna_bw' && tipoMovimiento !== 'traslado_bodegas' && (
                <div className="form-section">
                  <h3 className="section-title">2. Información General</h3>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label>
                        {MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) && 'Proveedor *'}
                        {MOVIMIENTOS_SALIDA.includes(tipoMovimiento) && 'Canal de Venta *'}
                        {tipoMovimiento === 'devolucion' && 'Cliente'}
                        {tipoMovimiento === 'retiro_full' && 'Plataforma Full'}
                        {tipoMovimiento === 'traslado_bodegas' && 'Motivo del Traslado'}
                      </label>
                      {MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) ? (
                        <>
                          {/* Botones rápidos para proveedores frecuentes (top 3) */}
                          {proveedores.length > 0 && (
                            <div style={{ 
                              display: 'flex', 
                              gap: '8px', 
                              marginBottom: '8px',
                              flexWrap: 'wrap'
                            }}>
                              {proveedores.slice(0, 3).map(prov => {
                                const isSelected = proveedorId === prov.id_proveedor.toString();
                                return (
                                  <button
                                    key={prov.id_proveedor}
                                    type="button"
                                    onClick={() => setProveedorId(prov.id_proveedor.toString())}
                                    style={{
                                      padding: '8px 16px',
                                      fontSize: '0.875rem',
                                      fontWeight: '600',
                                      background: isSelected 
                                        ? '#10b981' 
                                        : (isDarkMode ? '#334155' : '#e5e7eb'),
                                      color: isSelected 
                                        ? 'white' 
                                        : (isDarkMode ? '#e2e8f0' : '#374151'),
                                      border: `2px solid ${isSelected 
                                        ? '#059669' 
                                        : (isDarkMode ? '#475569' : '#d1d5db')}`,
                                      borderRadius: '8px',
                                      cursor: 'pointer',
                                      transition: 'all 0.2s',
                                      flex: '1',
                                      minWidth: '100px'
                                    }}
                                    title={`Seleccionar ${prov.nombre}`}
                                  >
                                    📦 {prov.nombre}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                          
                          {/* Selector de proveedor (siempre disponible) */}
                          <select
                            value={proveedorId}
                            onChange={handleProveedorChange}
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
                          <small style={{ display: 'block', marginTop: '4px', color: isDarkMode ? '#94a3b8' : '#64748b', fontSize: '0.75rem' }}>
                            💡 Usa los botones rápidos arriba o selecciona otro proveedor del menú
                          </small>
                        </>
                      ) : MOVIMIENTOS_SALIDA.includes(tipoMovimiento) ? (
                        <>
                          {/* Botones rápidos para canales frecuentes */}
                          <div style={{ 
                            display: 'flex', 
                            gap: '8px', 
                            marginBottom: '8px',
                            flexWrap: 'wrap'
                          }}>
                            {/* Buscar canales frecuentes por nombre (case-insensitive) */}
                            {(() => {
                              const canalML = canales.find(c => c.nombre.toLowerCase().includes('mercado') || c.nombre.toLowerCase().includes('ml'));
                              const canalLiverpool = canales.find(c => c.nombre.toLowerCase().includes('liverpool'));
                              const canalAmazon = canales.find(c => c.nombre.toLowerCase().includes('amazon'));
                              
                              return (
                                <>
                                  {canalML && (() => {
                                    const isSelected = canalId === canalML.id_canal.toString();
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => setCanalId(canalML.id_canal.toString())}
                                        style={{
                                          padding: '8px 16px',
                                          fontSize: '0.875rem',
                                          fontWeight: '600',
                                          background: isSelected ? '#3b82f6' : (isDarkMode ? '#334155' : '#e5e7eb'),
                                          color: isSelected ? 'white' : (isDarkMode ? '#e2e8f0' : '#374151'),
                                          border: `2px solid ${isSelected ? '#2563eb' : (isDarkMode ? '#475569' : '#d1d5db')}`,
                                          borderRadius: '8px',
                                          cursor: 'pointer',
                                          transition: 'all 0.2s',
                                          flex: '1',
                                          minWidth: '100px'
                                        }}
                                        title={`Seleccionar ${canalML.nombre}`}
                                      >
                                        🛒 {canalML.nombre}
                                      </button>
                                    );
                                  })()}
                                  {canalLiverpool && (() => {
                                    const isSelected = canalId === canalLiverpool.id_canal.toString();
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => setCanalId(canalLiverpool.id_canal.toString())}
                                        style={{
                                          padding: '8px 16px',
                                          fontSize: '0.875rem',
                                          fontWeight: '600',
                                          background: isSelected ? '#3b82f6' : (isDarkMode ? '#334155' : '#e5e7eb'),
                                          color: isSelected ? 'white' : (isDarkMode ? '#e2e8f0' : '#374151'),
                                          border: `2px solid ${isSelected ? '#2563eb' : (isDarkMode ? '#475569' : '#d1d5db')}`,
                                          borderRadius: '8px',
                                          cursor: 'pointer',
                                          transition: 'all 0.2s',
                                          flex: '1',
                                          minWidth: '100px'
                                        }}
                                        title={`Seleccionar ${canalLiverpool.nombre}`}
                                      >
                                        🏪 {canalLiverpool.nombre}
                                      </button>
                                    );
                                  })()}
                                  {canalAmazon && (() => {
                                    const isSelected = canalId === canalAmazon.id_canal.toString();
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => setCanalId(canalAmazon.id_canal.toString())}
                                        style={{
                                          padding: '8px 16px',
                                          fontSize: '0.875rem',
                                          fontWeight: '600',
                                          background: isSelected ? '#3b82f6' : (isDarkMode ? '#334155' : '#e5e7eb'),
                                          color: isSelected ? 'white' : (isDarkMode ? '#e2e8f0' : '#374151'),
                                          border: `2px solid ${isSelected ? '#2563eb' : (isDarkMode ? '#475569' : '#d1d5db')}`,
                                          borderRadius: '8px',
                                          cursor: 'pointer',
                                          transition: 'all 0.2s',
                                          flex: '1',
                                          minWidth: '100px'
                                        }}
                                        title={`Seleccionar ${canalAmazon.nombre}`}
                                      >
                                        📦 {canalAmazon.nombre}
                                      </button>
                                    );
                                  })()}
                                </>
                              );
                            })()}
                          </div>
                          
                          {/* Selector de canal (siempre disponible) */}
                          <select
                            value={canalId}
                            onChange={handleCanalChange}
                            className="form-select"
                            required
                          >
                            <option value="">Selecciona un canal</option>
                            {canales.map(c => (
                              <option key={c.id_canal} value={c.id_canal}>
                                {c.nombre}
                              </option>
                            ))}
                          </select>
                          <small style={{ display: 'block', marginTop: '4px', color: isDarkMode ? '#94a3b8' : '#64748b', fontSize: '0.75rem' }}>
                            💡 Usa los botones rápidos arriba o selecciona otro canal del menú
                          </small>
                        </>
                      ) : tipoMovimiento === 'devolucion' ? (
                        <>
                          <Input
                            type="text"
                            value={proveedorId}
                            onChange={setProveedorId}
                            placeholder="Nombre del cliente (opcional)"
                          />
                          <small style={{ display: 'block', marginTop: '4px', color: isDarkMode ? '#94a3b8' : '#64748b', fontSize: '0.75rem' }}>
                            💡 Campo opcional para identificar el cliente
                          </small>
                        </>
                      ) : tipoMovimiento === 'retiro_full' ? (
                        <>
                          <Input
                            type="text"
                            value={proveedorId}
                            onChange={setProveedorId}
                            placeholder="Plataforma Full (ej: Amazon, ML)"
                          />
                          <small style={{ display: 'block', marginTop: '4px', color: isDarkMode ? '#94a3b8' : '#64748b', fontSize: '0.75rem' }}>
                            💡 Indica de qué plataforma se retiró el producto
                          </small>
                        </>
                      ) : (
                        <Input
                          type="text"
                          value={proveedorId}
                          onChange={setProveedorId}
                          placeholder="Ingresa la información..."
                        />
                      )}
                    </div>

                    {/* Campo de Canal para Devoluciones y Retiros de Full */}
                    {(tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full') && (
                      <div className="form-group">
                        <label>
                          Canal de Venta *
                          <span style={{ 
                            marginLeft: '8px', 
                            fontSize: '0.75rem', 
                            color: '#059669',
                            fontWeight: 'normal'
                          }}>
                            ✓ Auto-seleccionado
                          </span>
                        </label>
                        <>
                          {/* Botones rápidos para canales frecuentes */}
                          <div style={{ 
                            display: 'flex', 
                            gap: '8px', 
                            marginBottom: '8px',
                            flexWrap: 'wrap'
                          }}>
                            {(() => {
                              const canalML = canales.find(c => c.nombre.toLowerCase().includes('mercado') || c.nombre.toLowerCase().includes('ml'));
                              const canalLiverpool = canales.find(c => c.nombre.toLowerCase().includes('liverpool'));
                              const canalAmazon = canales.find(c => c.nombre.toLowerCase().includes('amazon'));
                              
                              return (
                                <>
                                  {canalML && (() => {
                                    const isSelected = canalId === canalML.id_canal.toString();
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => setCanalId(canalML.id_canal.toString())}
                                        style={{
                                          padding: '8px 16px',
                                          fontSize: '0.875rem',
                                          fontWeight: '600',
                                          background: isSelected ? '#3b82f6' : (isDarkMode ? '#334155' : '#e5e7eb'),
                                          color: isSelected ? 'white' : (isDarkMode ? '#e2e8f0' : '#374151'),
                                          border: `2px solid ${isSelected ? '#2563eb' : (isDarkMode ? '#475569' : '#d1d5db')}`,
                                          borderRadius: '8px',
                                          cursor: 'pointer',
                                          transition: 'all 0.2s',
                                          flex: '1',
                                          minWidth: '100px'
                                        }}
                                        title={`Seleccionar ${canalML.nombre}`}
                                      >
                                        🛒 {canalML.nombre}
                                      </button>
                                    );
                                  })()}
                                  {canalLiverpool && (() => {
                                    const isSelected = canalId === canalLiverpool.id_canal.toString();
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => setCanalId(canalLiverpool.id_canal.toString())}
                                        style={{
                                          padding: '8px 16px',
                                          fontSize: '0.875rem',
                                          fontWeight: '600',
                                          background: isSelected ? '#3b82f6' : (isDarkMode ? '#334155' : '#e5e7eb'),
                                          color: isSelected ? 'white' : (isDarkMode ? '#e2e8f0' : '#374151'),
                                          border: `2px solid ${isSelected ? '#2563eb' : (isDarkMode ? '#475569' : '#d1d5db')}`,
                                          borderRadius: '8px',
                                          cursor: 'pointer',
                                          transition: 'all 0.2s',
                                          flex: '1',
                                          minWidth: '100px'
                                        }}
                                        title={`Seleccionar ${canalLiverpool.nombre}`}
                                      >
                                        🏪 {canalLiverpool.nombre}
                                      </button>
                                    );
                                  })()}
                                  {canalAmazon && (() => {
                                    const isSelected = canalId === canalAmazon.id_canal.toString();
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => setCanalId(canalAmazon.id_canal.toString())}
                                        style={{
                                          padding: '8px 16px',
                                          fontSize: '0.875rem',
                                          fontWeight: '600',
                                          background: isSelected ? '#3b82f6' : (isDarkMode ? '#334155' : '#e5e7eb'),
                                          color: isSelected ? 'white' : (isDarkMode ? '#e2e8f0' : '#374151'),
                                          border: `2px solid ${isSelected ? '#2563eb' : (isDarkMode ? '#475569' : '#d1d5db')}`,
                                          borderRadius: '8px',
                                          cursor: 'pointer',
                                          transition: 'all 0.2s',
                                          flex: '1',
                                          minWidth: '100px'
                                        }}
                                        title={`Seleccionar ${canalAmazon.nombre}`}
                                      >
                                        📦 {canalAmazon.nombre}
                                      </button>
                                    );
                                  })()}
                                </>
                              );
                            })()}
                          </div>
                          
                          {/* Selector de canal (siempre disponible) */}
                          <select
                            value={canalId}
                            onChange={handleCanalChange}
                            className="form-select"
                            required
                            style={{
                              borderColor: canalId ? (isDarkMode ? '#10b981' : '#10b981') : undefined,
                              backgroundColor: canalId ? (isDarkMode ? '#064e3b' : '#f0fdf4') : undefined
                            }}
                          >
                            <option value="">Selecciona un canal</option>
                            {canales.map(c => (
                              <option key={c.id_canal} value={c.id_canal}>
                                {c.nombre}
                              </option>
                            ))}
                          </select>
                          <small style={{ display: 'block', marginTop: '4px', color: isDarkMode ? '#94a3b8' : '#64748b', fontSize: '0.75rem' }}>
                            💡 Usa los botones rápidos arriba o selecciona otro canal del menú
                          </small>
                        </>
                      </div>
                    )}

                    {/* Campo de Número de Envío Full (solo para retiro_full, salida_full ya está en configuración) */}
                    {tipoMovimiento === 'retiro_full' && (
                      <div className="form-group">
                        <label>Número de Envío Full</label>
                        <Input
                          type="text"
                          value={numeroEnvioFull}
                          onChange={setNumeroEnvioFull}
                          placeholder="Ej: AMZ-FBA-2025-001234 (si es retiro de un envío específico)"
                        />
                        <small style={{ color: isDarkMode ? '#94a3b8' : '#64748b', marginTop: '4px', display: 'block' }}>
                          🔙 Opcional: Si es retiro de un envío específico
                        </small>
                      </div>
                    )}

                    {/* Mostrar tipo de ingreso/salida para ciertos movimientos (NO para ventas, salida_full/consigna, siempre sueltos) */}
                    {(MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) ||
                      tipoMovimiento === 'devolucion' || 
                      tipoMovimiento === 'retiro_full' ||
                      (MOVIMIENTOS_SALIDA.includes(tipoMovimiento) && tipoMovimiento !== 'ventas' && tipoMovimiento !== 'salida_full' && tipoMovimiento !== 'salida_consigna' && tipoMovimiento !== 'salida_consigna_bw')) && (
                      <div className="form-group">
                        <label>
                          {MOVIMIENTOS_SALIDA.includes(tipoMovimiento) ? 'Tipo de Salida *' : 'Tipo de Ingreso *'}
                          {(tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full') && (
                            <span style={{ 
                              marginLeft: '8px', 
                              fontSize: '0.75rem', 
                              color: '#059669',
                              fontWeight: 'normal'
                            }}>
                              (Solo sueltos)
                            </span>
                          )}
                        </label>
                        <div className="radio-group">
                          <label className="radio-option">
                            <input
                              type="radio"
                              name="tipoIngreso"
                              value="suelto"
                              checked={tipoIngreso === 'suelto'}
                              onChange={(e) => setTipoIngreso(e.target.value as TipoIngreso)}
                              disabled={tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full'}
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
                              disabled={tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full'}
                            />
                            <span>📦 Caja con Productos</span>
                          </label>
                        </div>
                        {(tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full') && (
                          <small style={{ display: 'block', marginTop: '4px', color: isDarkMode ? '#94a3b8' : '#64748b', fontSize: '0.75rem' }}>
                            💡 Las devoluciones y retiros de Full solo aceptan productos sueltos
                          </small>
                        )}
                      </div>
                    )}

                    {/* (Campos de traslado se manejan en un bloque separado cuando tipoMovimiento === 'traslado_bodegas') */}
                  </div>
                </div>
              )}

              {/* Paso 3: Agregar items */}
              {tipoMovimiento && !(tipoMovimiento === 'ajuste' && tipoAjuste === 'vaciar_caja_abastecimiento') && (
                <div className="form-section">
                  <h3 className="section-title">
                    {MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) || tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full' 
                      ? '3. Escanear o Ingresar Productos' 
                      : '3. Agregar Productos'}
                  </h3>

                <div className="form-row">
                  {/* Si es movimiento de salida/traslado + Caja, solo mostrar búsqueda de caja */}
                  {(MOVIMIENTOS_SALIDA.includes(tipoMovimiento) || tipoMovimiento === 'traslado_bodegas') && tipoIngreso === 'caja' ? (
                    <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                      <label>{(tipoMovimiento === 'salida_full' || tipoMovimiento === 'salida_consigna' || tipoMovimiento === 'salida_consigna_bw') ? 'Número de Caja *' : 'Código de Caja *'}</label>
                      <div className="search-container">
                        <input
                          type="text"
                          value={cajaInput}
                          onChange={(e) => setCajaInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && cajaInput.trim()) {
                              e.preventDefault();
                              buscarCaja(cajaInput);
                            }
                          }}
                          placeholder="Escanea o escribe el código de caja y presiona Enter"
                          className="form-input"
                        />
                        <Button
                          onClick={() => buscarCaja(cajaInput)}
                          variant="secondary"
                          className="search-btn"
                          disabled={!cajaInput.trim()}
                        >
                          🔍
                        </Button>
                      </div>
                      <small style={{ color: isDarkMode ? '#94a3b8' : '#64748b', marginTop: '4px', display: 'block' }}>
                        📦 Busca por código de caja para ver los productos disponibles
                      </small>

                      {/* Mostrar información de la caja encontrada */}
                      {cajaEncontrada && (
                        <div style={{
                          marginTop: '12px',
                          padding: '12px',
                          background: isDarkMode ? '#064e3b' : '#f0fdf4',
                          border: `2px solid ${isDarkMode ? '#10b981' : '#86efac'}`,
                          borderRadius: '8px'
                        }}>
                          <div style={{ fontSize: '0.9rem', color: isDarkMode ? '#6ee7b7' : '#166534', marginBottom: '8px' }}>
                            <strong>📦 Caja: {cajaEncontrada.codigo_caja}</strong>
                          </div>
                          <div style={{ fontSize: '0.85rem', color: isDarkMode ? '#94a3b8' : '#64748b' }}>
                            📍 Ubicación: {cajaEncontrada.ubicacion_nombre}
                          </div>
                          
                          {/* Si ya se seleccionó un producto (caja simple), mostrarlo */}
                          {productoSeleccionadoCaja && (
                            <div style={{
                              marginTop: '8px',
                              padding: '8px',
                              background: 'white',
                              borderRadius: '6px',
                              fontSize: '0.85rem'
                            }}>
                              <div style={{ color: '#374151' }}>
                                <strong>✅ {productoSeleccionadoCaja.sku}</strong> - {productoSeleccionadoCaja.descripcion}
                              </div>
                              <div style={{ color: '#64748b', marginTop: '4px' }}>
                                Stock disponible: <strong style={{ color: '#059669' }}>{productoSeleccionadoCaja.cantidad}</strong> unidades
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Si es Ingreso + Caja, pedir código de caja primero */}
                      {tipoIngreso === 'caja' && MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) && (
                        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                          <label>Código de Caja *</label>
                          <input
                            type="text"
                            value={cajaInput}
                            onChange={(e) => setCajaInput(e.target.value)}
                            onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                              if (e.key === 'Enter' && cajaInput.trim()) {
                                e.preventDefault();
                                // Solo validar formato, no buscar caja (es nueva)
                                setSuccess(`✅ Código de caja: ${cajaInput.trim().toUpperCase()}. Ahora escanea productos para agregarlos a esta caja.`);
                                setTimeout(() => setSuccess(null), 3000);
                              }
                            }}
                            placeholder="Ej: CAJA-001, 01, ABC123"
                            className="form-input"
                            autoFocus
                          />
                          <small style={{ display: 'block', marginTop: '4px', color: isDarkMode ? '#94a3b8' : '#64748b', fontSize: '0.75rem' }}>
                            💡 Ingresa el código de la caja. Luego escanea productos para agregarlos a esta caja.
                            {cajaInput.trim() && (
                              <span style={{ display: 'block', marginTop: '4px', color: '#059669', fontWeight: '600' }}>
                                📦 Caja activa: {cajaInput.trim().toUpperCase()}
                              </span>
                            )}
                          </small>
                        </div>
                      )}

                      <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                        <label>
                          SKU / EAN del Producto *
                          {(MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) && tipoIngreso === 'suelto') || 
                           (MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) && tipoIngreso === 'caja' && cajaInput.trim()) ||
                           (tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full') ||
                           tipoMovimiento === 'ventas' ? (
                            <span style={{ 
                              marginLeft: '8px', 
                              fontSize: '0.75rem', 
                              color: '#059669',
                              fontWeight: 'normal'
                            }}>
                              {tipoMovimiento === 'ventas' 
                                ? '(Se agrega automáticamente con cantidad 1 - registro separado)'
                                : '(Se agrega automáticamente con cantidad 1)'}
                            </span>
                          ) : null}
                        </label>
                        <div className="search-container">
                          <input
                            type="text"
                            value={skuInput}
                            onChange={handleSkuInputChange}
                            onKeyDown={handleKeyDown}
                            placeholder={skuPlaceholder}
                            disabled={isSkuInputDisabled}
                            className="form-input"
                            autoComplete="off"
                            spellCheck="false"
                            autoFocus={shouldAutoFocusSku}
                          />
                          <Button
                            onClick={() => buscarProducto(skuInput)}
                            variant="secondary"
                            className="search-btn"
                            disabled={buscandoProducto || !skuInput.trim()}
                          >
                            {buscandoProducto ? '🔍' : '🔍'}
                          </Button>
                        </div>
                        
                        {/* Mostrar resultado de búsqueda */}
                        {productoEncontrado && (
                          <>
                            <div className="product-found">
                              <div className="product-info">
                                <strong>✅ {productoEncontrado.sku}</strong>
                                <span>{productoEncontrado.descripcion}</span>
                              </div>
                              <button 
                                onClick={limpiarBusqueda}
                                className="clear-btn"
                                title="Limpiar búsqueda"
                              >
                                ✕
                              </button>
                            </div>

                            {/* Mostrar stock total siempre que se haya encontrado el producto */}
                            <div style={{
                              marginTop: '12px',
                              padding: '12px',
                              background: stockGeneral > 0 
                                ? (isDarkMode ? '#064e3b' : '#f0fdf4') 
                                : (isDarkMode ? '#7f1d1d' : '#fef2f2'),
                              border: `2px solid ${stockGeneral > 0 
                                ? (isDarkMode ? '#10b981' : '#86efac') 
                                : (isDarkMode ? '#ef4444' : '#fca5a5')}`,
                              borderRadius: '8px',
                              fontSize: '0.9rem'
                            }}>
                              <div style={{ 
                                color: stockGeneral > 0 
                                  ? (isDarkMode ? '#6ee7b7' : '#166534') 
                                  : (isDarkMode ? '#fca5a5' : '#991b1b'), 
                                fontWeight: '600' 
                              }}>
                                📊 Stock total: <strong style={{ 
                                  color: stockGeneral > 0 
                                    ? (isDarkMode ? '#34d399' : '#059669') 
                                    : (isDarkMode ? '#f87171' : '#dc2626'), 
                                  fontSize: '1.1rem' 
                                }}>{stockGeneral}</strong> unidades
                              </div>
                              {stockGeneral === 0 && (
                                <div style={{ 
                                  color: isDarkMode ? '#fca5a5' : '#991b1b', 
                                  fontSize: '0.85rem', 
                                  marginTop: '4px' 
                                }}>
                                  ⚠️ No hay stock disponible para este producto
                                </div>
                              )}
                            </div>

                            {/* Mostrar stock disponible solo para movimientos de salida */}
                            {MOVIMIENTOS_SALIDA.includes(tipoMovimiento) && stockDisponible && stockDisponible.length > 0 && (
                              <>
                                <div className="stock-info-card">
                                  <h4 style={{ fontSize: '0.9rem', marginBottom: '0.75rem', color: '#374151' }}>
                                    📊 Stock Disponible:
                                  </h4>
                                  {/* Filtrar ubicaciones según tipo de salida */}
                                  {stockDisponible
                                    .filter((ub) => {
                                      // Si es suelto, solo mostrar ubicaciones con stock suelto
                                      if (tipoIngreso === 'suelto') {
                                        return ub.cantidad_suelto > 0;
                                      }
                                      // Si es caja, solo mostrar ubicaciones con cajas
                                      return ub.cajas && ub.cajas.length > 0;
                                    })
                                    .slice(0, 3) // Mostrar solo 3 primeras
                                    .map((ubicacion) => (
                                      <div 
                                        key={`${ubicacion.id_ubicacion}-${tipoIngreso}`} 
                                        className={`stock-ubicacion ${ubicacion.es_bodega_oficina ? 'recomendada' : ''}`}
                                      >
                                        <div className="stock-ubicacion-header">
                                          <strong>
                                            {ubicacion.es_bodega_oficina && '⭐ '}
                                            {ubicacion.ubicacion_nombre}
                                          </strong>
                                          {ubicacion.es_bodega_oficina && (
                                            <span className="badge-recomendada">Recomendada</span>
                                          )}
                                        </div>
                                        <div className="stock-detalle">
                                          {/* Mostrar sueltos solo si el tipo de salida es suelto */}
                                          {tipoIngreso === 'suelto' && ubicacion.cantidad_suelto > 0 && (
                                            <span className="stock-item">
                                              🏷️ Sueltos: <strong>{ubicacion.cantidad_suelto}</strong>
                                            </span>
                                          )}
                                          {/* Mostrar cajas solo si el tipo de salida es caja */}
                                          {tipoIngreso === 'caja' && ubicacion.cajas && ubicacion.cajas.length > 0 && (
                                            <span className="stock-item">
                                              📦 Cajas: <strong>{ubicacion.cajas.length}</strong> 
                                              ({ubicacion.cajas.reduce((sum: number, c) => sum + c.cantidad, 0)} unidades)
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    ))
                                  }
                                  {/* Mostrar indicador si hay más ubicaciones */}
                                  {stockDisponible.filter((ub) => 
                                    tipoIngreso === 'suelto' ? ub.cantidad_suelto > 0 : (ub.cajas && ub.cajas.length > 0)
                                  ).length > 3 && (
                                    <div style={{
                                      padding: '8px',
                                      textAlign: 'center',
                                      color: '#64748b',
                                      fontSize: '0.85rem',
                                      fontStyle: 'italic'
                                    }}>
                                      + {stockDisponible.filter((ub) => 
                                        tipoIngreso === 'suelto' ? ub.cantidad_suelto > 0 : (ub.cajas && ub.cajas.length > 0)
                                      ).length - 3} ubicaciones más con stock
                                    </div>
                                  )}
                                </div>

                                {/* Mensaje de ubicación seleccionada automáticamente */}
                                {ubicacionRecomendada && (
                                  <div style={{
                                    marginTop: '12px',
                                    padding: '12px',
                                    background: isDarkMode ? '#064e3b' : '#f0fdf4',
                                    border: `1px solid ${isDarkMode ? '#10b981' : '#86efac'}`,
                                    borderRadius: '8px',
                                    fontSize: '0.875rem',
                                    color: isDarkMode ? '#6ee7b7' : '#166534'
                                  }}>
                                    <strong>📍 Se tomará stock de:</strong> {ubicacionRecomendada.ubicacion_nombre}
                                    {tipoIngreso === 'suelto' && ubicacionRecomendada.cantidad_suelto > 0 && (
                                      <span> (Disponible: {ubicacionRecomendada.cantidad_suelto} sueltos)</span>
                                    )}
                                    {tipoIngreso === 'caja' && ubicacionRecomendada.cajas && ubicacionRecomendada.cajas.length > 0 && (
                                      <span> (Disponible: {ubicacionRecomendada.cajas.length} cajas)</span>
                                    )}
                                  </div>
                                )}
                              </>
                            )}
                          </>
                        )}
                        
                        {errorProducto && (
                          <div className="error-message">
                            <span>❌ {errorProducto}</span>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {/* Campo de Cantidad - Ocultar para ingresos de mercancía suelto (se agrega automáticamente) */}
                  {!((MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) || tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full') && tipoIngreso === 'suelto') && 
                   (((!MOVIMIENTOS_SALIDA.includes(tipoMovimiento) && tipoMovimiento !== 'traslado_bodegas') || ((MOVIMIENTOS_SALIDA.includes(tipoMovimiento) || tipoMovimiento === 'traslado_bodegas') && productoEncontrado))) ? (
                    <div className="form-group">
                      <label>Cantidad *</label>
                      
                      {/* Mensaje especial para traslados con caja */}
                      {tipoMovimiento === 'traslado_bodegas' && tipoIngreso === 'caja' && productoSeleccionadoCaja && (
                        <div style={{ 
                          padding: '8px 12px', 
                          background: isDarkMode ? '#78350f' : '#fef3c7', 
                          border: `1px solid ${isDarkMode ? '#fbbf24' : '#fbbf24'}`,
                          borderRadius: '6px',
                          marginBottom: '8px',
                          fontSize: '0.85rem',
                          color: isDarkMode ? '#fbbf24' : '#92400e'
                        }}>
                          📦 <strong>Caja completa:</strong> Se moverán todas las {productoSeleccionadoCaja.cantidad} unidades automáticamente
                        </div>
                      )}
                      
                      {/* Solo mostrar toggle POS en movimientos de salida con producto encontrado que tenga EAN 
                          y en traslados entre bodegas cuando se trabaja con productos sueltos */}
                      {(MOVIMIENTOS_SALIDA.includes(tipoMovimiento) || (tipoMovimiento === 'traslado_bodegas' && tipoIngreso === 'suelto')) && productoEncontrado && productoEncontrado.ean && (
                        <div style={{ marginBottom: '8px' }}>
                          <button
                            type="button"
                            onClick={() => setModoEscaneo(!modoEscaneo)}
                            style={{
                              padding: '6px 12px',
                              fontSize: '0.75rem',
                              background: modoEscaneo ? '#3b82f6' : (isDarkMode ? '#334155' : '#e5e7eb'),
                              color: modoEscaneo ? 'white' : (isDarkMode ? '#cbd5e1' : '#64748b'),
                              border: 'none',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontWeight: '500',
                              transition: 'all 0.2s'
                            }}
                          >
                            {modoEscaneo ? '🔵 Modo POS Activo' : '⚪ Activar Modo POS'}
                          </button>
                          <small style={{ display: 'block', marginTop: '4px', color: isDarkMode ? '#94a3b8' : '#64748b', fontSize: '0.75rem' }}>
                            {modoEscaneo ? '📱 Escanea el EAN para sumar unidades' : '📱 Activa para escanear productos 1 a 1'}
                          </small>
                        </div>
                      )}

                    {/* Modo POS: Escaneo de EAN */}
                    {modoEscaneo ? (
                      <>
                        <div style={{
                          padding: '12px',
                          background: isDarkMode ? '#1e3a8a' : '#eff6ff',
                          border: `2px solid ${isDarkMode ? '#60a5fa' : '#3b82f6'}`,
                          borderRadius: '8px',
                          marginBottom: '8px'
                        }}>
                          <div style={{ fontSize: '0.85rem', color: isDarkMode ? '#93c5fd' : '#1e40af', marginBottom: '8px' }}>
                            🔵 <strong>Modo POS:</strong> Escanea el EAN del producto para sumar unidades
                          </div>
                          <input
                            type="text"
                            value={eanEscaneo}
                            onChange={(e) => setEanEscaneo(e.target.value)}
                            onKeyDown={handleKeyDownEscaneo}
                            placeholder={`Escanea EAN: ${productoEncontrado?.ean || '...'}`}
                            className="form-input"
                            autoFocus
                            style={{
                              background: isDarkMode ? '#1e293b' : 'white',
                              border: `2px solid ${isDarkMode ? '#60a5fa' : '#60a5fa'}`,
                              fontSize: '1rem',
                              fontWeight: '600',
                              color: isDarkMode ? '#e2e8f0' : '#1f2937'
                            }}
                          />
                        </div>
                        <input
                          type="text"
                          value={cantidadInput}
                          readOnly
                          placeholder="0"
                          className="form-input"
                          style={{
                            background: isDarkMode ? '#1e293b' : '#f9fafb',
                            fontSize: '1.25rem',
                            fontWeight: '700',
                            textAlign: 'center',
                            color: isDarkMode ? '#34d399' : '#059669',
                            cursor: 'not-allowed',
                            border: isDarkMode ? '1px solid #475569' : undefined
                          }}
                        />
                      </>
                    ) : (
                      // Modo Manual: Escribir cantidad directa
                      <>
                        {/* Para traslados con caja, mostrar cantidad automática (readonly) */}
                        {tipoMovimiento === 'traslado_bodegas' && tipoIngreso === 'caja' && productoSeleccionadoCaja ? (
                          <Input
                            type="text"
                            value={productoSeleccionadoCaja.cantidad.toString()}
                            onChange={() => {}} // No permite cambios
                            placeholder="Cantidad automática (caja completa)"
                            disabled
                          />
                        ) : (
                          <input
                            type="text"
                            value={cantidadInput}
                            onChange={(e) => setCantidadInput(e.target.value)}
                            onKeyDown={handleKeyDownCantidad}
                            placeholder="Escribe la cantidad y presiona Enter para agregar"
                            className="form-input"
                          />
                        )}
                      </>
                    )}
                    </div>
                  ) : null}

                  {/* Tipo de Stock: NO mostrar en Ventas (siempre es 'general') */}
                  {tipoMovimiento !== 'ventas' && (
                    <div className="form-group">
                      <label>Tipo de Stock</label>
                      <select
                        value={tipoStockInput}
                        onChange={(e) => setTipoStockInput(e.target.value as 'general' | 'reserva' | 'damaged')}
                        className="form-select"
                      >
                        <option value="general">General</option>
                        <option value="reserva">Reserva</option>
                        <option value="damaged">Dañado</option>
                      </select>
                    </div>
                  )}

                  {/* Botón Agregar - Ocultar para ingresos/devoluciones/retiros cuando se auto-agrega (suelto o caja con código) */}
                  {!(
                    ((MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) || tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full') && tipoIngreso === 'suelto') ||
                    (MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) && tipoIngreso === 'caja' && cajaInput.trim())
                  ) && (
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
                  )}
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
                          <th>EAN</th>
                          <th>Descripción</th>
                          <th>Marca</th>
                          <th>Modelo</th>
                          <th>Cantidad</th>
                          <th>Ubicación {tipoMovimiento === 'traslado_bodegas' ? 'Origen' : ''}</th>
                          {tipoMovimiento === 'traslado_bodegas' && <th>Ubicación Destino</th>}
                          <th>Caja</th>
                          <th>Tipo</th>
                          <th>Stock Actual</th>
                          <th>Disponibilidad Futura</th>
                          <th>Acción</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tempItems.map((item) => (
                          <tr key={item.id} style={{ position: 'relative' }}>
                            <td className="sku-cell">{item.sku}</td>
                            <td className="ean-cell" style={{ fontSize: '0.85rem', color: isDarkMode ? '#94a3b8' : '#64748b' }}>
                              {item.ean || '-'}
                            </td>
                            <td>{item.descripcion}</td>
                            <td style={{ fontSize: '0.85rem', color: isDarkMode ? '#94a3b8' : '#64748b' }}>
                              {item.marca || '-'}
                            </td>
                            <td style={{ fontSize: '0.85rem', color: isDarkMode ? '#94a3b8' : '#64748b' }}>
                              {item.modelo || '-'}
                            </td>
                            <td className="text-center" style={{ position: 'relative' }}>
                              {/* Cantidad editable para ingresos, devoluciones, retiros, salida_full, consignas 
                                  y traslados entre bodegas cuando se trata de productos sueltos */}
                              {(MOVIMIENTOS_INGRESO_MERCANCIA.includes(tipoMovimiento) || tipoMovimiento === 'devolucion' || tipoMovimiento === 'retiro_full' || tipoMovimiento === 'salida_full' || tipoMovimiento === 'salida_consigna' || tipoMovimiento === 'salida_consigna_bw' || (tipoMovimiento === 'traslado_bodegas' && !item.caja_codigo)) ? (
                                <>
                                  <input
                                    type="number"
                                    min="1"
                                    max={item.stock_actual || undefined}
                                    value={item.cantidad}
                                    onChange={(e) => {
                                      const nuevaCantidad = parseInt(e.target.value) || 1;
                                      
                                      // Validar que no exceda el stock disponible (solo para salida_full/consigna)
                                      if ((tipoMovimiento === 'salida_full' || tipoMovimiento === 'salida_consigna' || tipoMovimiento === 'salida_consigna_bw') && item.stock_actual && nuevaCantidad > item.stock_actual) {
                                        setError(`⚠️ Cantidad excede el stock disponible. Disponible: ${item.stock_actual} piezas`);
                                        setTimeout(() => setError(null), 3000);
                                        return;
                                      }
                                      
                                      setTempItems(prevItems => 
                                        prevItems.map(prevItem => 
                                          prevItem.id === item.id 
                                            ? { 
                                                ...prevItem, 
                                                cantidad: nuevaCantidad,
                                                disponibilidad_futura: calcularDisponibilidadFutura(prevItem.sku, nuevaCantidad, tipoMovimiento)
                                              }
                                            : prevItem
                                        )
                                      );
                                    }}
                                    style={{
                                      width: '70px',
                                      padding: '4px 8px',
                                      textAlign: 'center',
                                      border: `1px solid ${isDarkMode ? '#475569' : '#d1d5db'}`,
                                      borderRadius: '4px',
                                      background: isDarkMode ? '#1e293b' : 'white',
                                      color: isDarkMode ? '#e2e8f0' : '#1f2937',
                                      fontSize: '0.875rem',
                                      fontWeight: '600'
                                    }}
                                  />
                                  {/* Animación +1 */}
                                  {item.showPlusOne && (
                                    <span style={{
                                      position: 'absolute',
                                      right: '-40px',
                                      top: '50%',
                                      transform: 'translateY(-50%)',
                                      background: '#10b981',
                                      color: 'white',
                                      padding: '4px 10px',
                                      borderRadius: '6px',
                                      fontSize: '0.75rem',
                                      fontWeight: '700',
                                      animation: 'fadeInOut 2s ease-in-out',
                                      zIndex: 10,
                                      boxShadow: '0 2px 8px rgba(16, 185, 129, 0.4)',
                                      whiteSpace: 'nowrap'
                                    }}>
                                      +1
                                    </span>
                                  )}
                                </>
                              ) : (
                                <>
                                  <span className="quantity-badge">{item.cantidad}</span>
                                  {/* Animación +1 */}
                                  {item.showPlusOne && (
                                    <span style={{
                                      position: 'absolute',
                                      right: '-40px',
                                      top: '50%',
                                      transform: 'translateY(-50%)',
                                      background: '#10b981',
                                      color: 'white',
                                      padding: '4px 10px',
                                      borderRadius: '6px',
                                      fontSize: '0.75rem',
                                      fontWeight: '700',
                                      animation: 'fadeInOut 2s ease-in-out',
                                      zIndex: 10,
                                      boxShadow: '0 2px 8px rgba(16, 185, 129, 0.4)',
                                      whiteSpace: 'nowrap'
                                    }}>
                                      +1
                                    </span>
                                  )}
                                </>
                              )}
                            </td>
                            <td>
                              <span className="location-badge" style={{ 
                                background: tipoMovimiento === 'traslado_bodegas' ? '#fee2e2' : undefined,
                                color: tipoMovimiento === 'traslado_bodegas' ? '#991b1b' : undefined
                              }}>
                                {tipoMovimiento === 'traslado_bodegas' && '📤 '}
                                {item.ubicacion_nombre}
                              </span>
                            </td>
                            {tipoMovimiento === 'traslado_bodegas' && (
                              <td>
                                <span className="location-badge" style={{ 
                                  background: '#dcfce7',
                                  color: '#166534'
                                }}>
                                  📥 {item.ubicacion_destino_nombre || '-'}
                                </span>
                              </td>
                            )}
                            <td>
                              {item.caja_codigo ? (
                                <span className="box-badge" style={{
                                  background: isDarkMode ? '#1e3a8a' : '#dbeafe',
                                  color: isDarkMode ? '#93c5fd' : '#1e40af',
                                  padding: '4px 8px',
                                  borderRadius: '4px',
                                  fontSize: '0.75rem',
                                  fontWeight: '600'
                                }}>
                                  📦 {item.caja_codigo}
                                  {/* Indicador de caja mixta si hay otros productos en la misma caja */}
                                  {tempItems.filter(i => 
                                    i.caja_codigo === item.caja_codigo && 
                                    i.sku !== item.sku &&
                                    i.ubicacion_id === item.ubicacion_id
                                  ).length > 0 && (
                                    <span style={{ 
                                      marginLeft: '4px', 
                                      fontSize: '0.7rem',
                                      opacity: 0.8
                                    }}>
                                      (Mixta)
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <span className="loose-badge" style={{
                                  background: isDarkMode ? '#064e3b' : '#d1fae5',
                                  color: isDarkMode ? '#6ee7b7' : '#065f46',
                                  padding: '4px 8px',
                                  borderRadius: '4px',
                                  fontSize: '0.75rem',
                                  fontWeight: '600'
                                }}>
                                  🏷️ Suelto
                                </span>
                              )}
                            </td>
                            <td>
                              <span className={`type-badge type-${item.tipo_stock}`}>
                                {item.tipo_stock}
                              </span>
                            </td>
                            <td className="text-center">
                              <span className="stock-badge stock-actual">
                                {item.stock_actual !== undefined ? item.stock_actual : '-'}
                              </span>
                            </td>
                            <td className="text-center">
                              <span className={`stock-badge ${
                                item.disponibilidad_futura !== undefined 
                                  ? (item.disponibilidad_futura < 0 ? 'stock-negative' : 
                                     item.disponibilidad_futura === 0 ? 'stock-zero' : 'stock-positive')
                                  : ''
                              }`}>
                                {item.disponibilidad_futura !== undefined ? item.disponibilidad_futura : '-'}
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

        {/* Sección de Filtros */}
        <div className="filters-container" style={{ marginBottom: '1.5rem' }}>
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center', 
            marginBottom: '1rem',
            padding: '1rem',
            backgroundColor: isDarkMode ? '#1e293b' : 'white',
            borderRadius: '8px',
            border: `1px solid ${isDarkMode ? '#334155' : '#e2e8f0'}`
          }}>
            <Button
              variant="secondary"
              onClick={() => setShowFilters(!showFilters)}
            >
              {showFilters ? '📊 Ocultar Filtros' : '🔍 Mostrar Filtros'}
            </Button>
            {(filtroTipoMovimiento || filtroFechaInicio || filtroFechaFin || filtroUsuarioCreador || 
              filtroUsuarioAprobador || filtroNumeroEnvio || filtroEstatus || filtroCanal || filtroProveedor) && (
              <Button
                variant="danger"
                onClick={() => {
                  setFiltroTipoMovimiento('');
                  setFiltroFechaInicio('');
                  setFiltroFechaFin('');
                  setFiltroUsuarioCreador('');
                  setFiltroUsuarioAprobador('');
                  setFiltroNumeroEnvio('');
                  setFiltroEstatus('');
                  setFiltroCanal('');
                  setFiltroProveedor('');
                }}
              >
                🗑️ Limpiar Filtros
              </Button>
            )}
          </div>

          {showFilters && (
            <div className="filters-grid" style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
              gap: '1rem',
              padding: '1.5rem',
              backgroundColor: isDarkMode ? '#0f172a' : 'white',
              borderRadius: '8px',
              border: `1px solid ${isDarkMode ? '#1e293b' : '#e2e8f0'}`,
              boxShadow: isDarkMode ? '0 4px 6px -1px rgba(0, 0, 0, 0.3)' : '0 1px 3px 0 rgba(0, 0, 0, 0.1)'
            }}>
              {/* Filtro por Tipo de Movimiento */}
              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '0.5rem', 
                  fontWeight: '600', 
                  fontSize: '0.9rem',
                  color: isDarkMode ? '#e2e8f0' : '#1e293b'
                }}>
                  Tipo de Movimiento
                </label>
                <select
                  value={filtroTipoMovimiento}
                  onChange={(e) => setFiltroTipoMovimiento(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '6px',
                    border: `1px solid ${isDarkMode ? '#334155' : '#cbd5e1'}`,
                    backgroundColor: isDarkMode ? '#1e293b' : 'white',
                    color: isDarkMode ? '#f1f5f9' : '#0f172a',
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                    outline: 'none',
                    transition: 'all 0.2s'
                  }}
                  onFocus={(e) => e.target.style.borderColor = isDarkMode ? '#3b82f6' : '#3b82f6'}
                  onBlur={(e) => e.target.style.borderColor = isDarkMode ? '#334155' : '#cbd5e1'}
                >
                  <option value="">Todos los tipos</option>
                  {movementOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>

              {/* Filtro por Estatus */}
              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '0.5rem', 
                  fontWeight: '600', 
                  fontSize: '0.9rem',
                  color: isDarkMode ? '#e2e8f0' : '#1e293b'
                }}>
                  Estado
                </label>
                <select
                  value={filtroEstatus}
                  onChange={(e) => setFiltroEstatus(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '6px',
                    border: `1px solid ${isDarkMode ? '#334155' : '#cbd5e1'}`,
                    backgroundColor: isDarkMode ? '#1e293b' : 'white',
                    color: isDarkMode ? '#f1f5f9' : '#0f172a',
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                    outline: 'none',
                    transition: 'all 0.2s'
                  }}
                  onFocus={(e) => e.target.style.borderColor = isDarkMode ? '#3b82f6' : '#3b82f6'}
                  onBlur={(e) => e.target.style.borderColor = isDarkMode ? '#334155' : '#cbd5e1'}
                >
                  <option value="">Todos los estados</option>
                  <option value="pendiente">🟡 Pendiente</option>
                  <option value="aprobado">✅ Aprobado</option>
                  <option value="rechazado">❌ Rechazado</option>
                </select>
              </div>

              {/* Filtro por Fecha Inicio */}
              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '0.5rem', 
                  fontWeight: '600', 
                  fontSize: '0.9rem',
                  color: isDarkMode ? '#e2e8f0' : '#1e293b'
                }}>
                  Fecha Desde
                </label>
                <input
                  type="date"
                  value={filtroFechaInicio}
                  onChange={(e) => setFiltroFechaInicio(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '6px',
                    border: `1px solid ${isDarkMode ? '#334155' : '#cbd5e1'}`,
                    backgroundColor: isDarkMode ? '#1e293b' : 'white',
                    color: isDarkMode ? '#f1f5f9' : '#0f172a',
                    fontSize: '0.9rem',
                    outline: 'none',
                    transition: 'all 0.2s'
                  }}
                  onFocus={(e) => e.target.style.borderColor = isDarkMode ? '#3b82f6' : '#3b82f6'}
                  onBlur={(e) => e.target.style.borderColor = isDarkMode ? '#334155' : '#cbd5e1'}
                />
              </div>

              {/* Filtro por Fecha Fin */}
              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '0.5rem', 
                  fontWeight: '600', 
                  fontSize: '0.9rem',
                  color: isDarkMode ? '#e2e8f0' : '#1e293b'
                }}>
                  Fecha Hasta
                </label>
                <input
                  type="date"
                  value={filtroFechaFin}
                  onChange={(e) => setFiltroFechaFin(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '6px',
                    border: `1px solid ${isDarkMode ? '#334155' : '#cbd5e1'}`,
                    backgroundColor: isDarkMode ? '#1e293b' : 'white',
                    color: isDarkMode ? '#f1f5f9' : '#0f172a',
                    fontSize: '0.9rem',
                    outline: 'none',
                    transition: 'all 0.2s'
                  }}
                  onFocus={(e) => e.target.style.borderColor = isDarkMode ? '#3b82f6' : '#3b82f6'}
                  onBlur={(e) => e.target.style.borderColor = isDarkMode ? '#334155' : '#cbd5e1'}
                />
              </div>

              {/* Filtro por Usuario Creador */}
              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '0.5rem', 
                  fontWeight: '600', 
                  fontSize: '0.9rem',
                  color: isDarkMode ? '#e2e8f0' : '#1e293b'
                }}>
                  Usuario Creador
                </label>
                <input
                  type="text"
                  value={filtroUsuarioCreador}
                  onChange={(e) => setFiltroUsuarioCreador(e.target.value)}
                  placeholder="Nombre o email..."
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '6px',
                    border: `1px solid ${isDarkMode ? '#334155' : '#cbd5e1'}`,
                    backgroundColor: isDarkMode ? '#1e293b' : 'white',
                    color: isDarkMode ? '#f1f5f9' : '#0f172a',
                    fontSize: '0.9rem',
                    outline: 'none',
                    transition: 'all 0.2s'
                  }}
                  onFocus={(e) => e.target.style.borderColor = isDarkMode ? '#3b82f6' : '#3b82f6'}
                  onBlur={(e) => e.target.style.borderColor = isDarkMode ? '#334155' : '#cbd5e1'}
                />
              </div>

              {/* Filtro por Usuario Aprobador */}
              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '0.5rem', 
                  fontWeight: '600', 
                  fontSize: '0.9rem',
                  color: isDarkMode ? '#e2e8f0' : '#1e293b'
                }}>
                  Usuario Aprobador
                </label>
                <input
                  type="text"
                  value={filtroUsuarioAprobador}
                  onChange={(e) => setFiltroUsuarioAprobador(e.target.value)}
                  placeholder="Nombre o email..."
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '6px',
                    border: `1px solid ${isDarkMode ? '#334155' : '#cbd5e1'}`,
                    backgroundColor: isDarkMode ? '#1e293b' : 'white',
                    color: isDarkMode ? '#f1f5f9' : '#0f172a',
                    fontSize: '0.9rem',
                    outline: 'none',
                    transition: 'all 0.2s'
                  }}
                  onFocus={(e) => e.target.style.borderColor = isDarkMode ? '#3b82f6' : '#3b82f6'}
                  onBlur={(e) => e.target.style.borderColor = isDarkMode ? '#334155' : '#cbd5e1'}
                />
              </div>

              {/* Filtro por Número de Envío */}
              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '0.5rem', 
                  fontWeight: '600', 
                  fontSize: '0.9rem',
                  color: isDarkMode ? '#e2e8f0' : '#1e293b'
                }}>
                  Número de Envío Full
                </label>
                <input
                  type="text"
                  value={filtroNumeroEnvio}
                  onChange={(e) => setFiltroNumeroEnvio(e.target.value)}
                  placeholder="Ej: 123456..."
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '6px',
                    border: `1px solid ${isDarkMode ? '#334155' : '#cbd5e1'}`,
                    backgroundColor: isDarkMode ? '#1e293b' : 'white',
                    color: isDarkMode ? '#f1f5f9' : '#0f172a',
                    fontSize: '0.9rem',
                    outline: 'none',
                    transition: 'all 0.2s'
                  }}
                  onFocus={(e) => e.target.style.borderColor = isDarkMode ? '#3b82f6' : '#3b82f6'}
                  onBlur={(e) => e.target.style.borderColor = isDarkMode ? '#334155' : '#cbd5e1'}
                />
              </div>

              {/* Filtro por Canal */}
              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '0.5rem', 
                  fontWeight: '600', 
                  fontSize: '0.9rem',
                  color: isDarkMode ? '#e2e8f0' : '#1e293b'
                }}>
                  Canal
                </label>
                <select
                  value={filtroCanal}
                  onChange={(e) => setFiltroCanal(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '6px',
                    border: `1px solid ${isDarkMode ? '#334155' : '#cbd5e1'}`,
                    backgroundColor: isDarkMode ? '#1e293b' : 'white',
                    color: isDarkMode ? '#f1f5f9' : '#0f172a',
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                    outline: 'none',
                    transition: 'all 0.2s'
                  }}
                  onFocus={(e) => e.target.style.borderColor = isDarkMode ? '#3b82f6' : '#3b82f6'}
                  onBlur={(e) => e.target.style.borderColor = isDarkMode ? '#334155' : '#cbd5e1'}
                >
                  <option value="">Todos los canales</option>
                  {canales.map(canal => (
                    <option key={canal.id_canal} value={canal.nombre}>{canal.nombre}</option>
                  ))}
                </select>
              </div>

              {/* Filtro por Proveedor */}
              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '0.5rem', 
                  fontWeight: '600', 
                  fontSize: '0.9rem',
                  color: isDarkMode ? '#e2e8f0' : '#1e293b'
                }}>
                  Proveedor
                </label>
                <select
                  value={filtroProveedor}
                  onChange={(e) => setFiltroProveedor(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '6px',
                    border: `1px solid ${isDarkMode ? '#334155' : '#cbd5e1'}`,
                    backgroundColor: isDarkMode ? '#1e293b' : 'white',
                    color: isDarkMode ? '#f1f5f9' : '#0f172a',
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                    outline: 'none',
                    transition: 'all 0.2s'
                  }}
                  onFocus={(e) => e.target.style.borderColor = isDarkMode ? '#3b82f6' : '#3b82f6'}
                  onBlur={(e) => e.target.style.borderColor = isDarkMode ? '#334155' : '#cbd5e1'}
                >
                  <option value="">Todos los proveedores</option>
                  {proveedores.map(prov => (
                    <option key={prov.id_proveedor} value={prov.nombre}>{prov.nombre}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Indicador de filtros activos */}
          {(filtroTipoMovimiento || filtroFechaInicio || filtroFechaFin || filtroUsuarioCreador || 
            filtroUsuarioAprobador || filtroNumeroEnvio || filtroEstatus || filtroCanal || filtroProveedor) && (
            <div style={{ marginTop: '1rem', padding: '0.75rem', backgroundColor: isDarkMode ? '#1e40af20' : '#dbeafe', borderRadius: '6px', fontSize: '0.9rem' }}>
              <strong>🔍 Filtros activos:</strong>
              {filtroTipoMovimiento && <span style={{ marginLeft: '0.5rem', padding: '0.25rem 0.5rem', backgroundColor: isDarkMode ? '#3b82f6' : '#60a5fa', borderRadius: '4px', fontSize: '0.85rem' }}>Tipo: {getMovementLabel(filtroTipoMovimiento, paisSeleccionado)}</span>}
              {filtroEstatus && <span style={{ marginLeft: '0.5rem', padding: '0.25rem 0.5rem', backgroundColor: isDarkMode ? '#3b82f6' : '#60a5fa', borderRadius: '4px', fontSize: '0.85rem' }}>Estado: {filtroEstatus}</span>}
              {filtroFechaInicio && <span style={{ marginLeft: '0.5rem', padding: '0.25rem 0.5rem', backgroundColor: isDarkMode ? '#3b82f6' : '#60a5fa', borderRadius: '4px', fontSize: '0.85rem' }}>Desde: {filtroFechaInicio}</span>}
              {filtroFechaFin && <span style={{ marginLeft: '0.5rem', padding: '0.25rem 0.5rem', backgroundColor: isDarkMode ? '#3b82f6' : '#60a5fa', borderRadius: '4px', fontSize: '0.85rem' }}>Hasta: {filtroFechaFin}</span>}
              {filtroUsuarioCreador && <span style={{ marginLeft: '0.5rem', padding: '0.25rem 0.5rem', backgroundColor: isDarkMode ? '#3b82f6' : '#60a5fa', borderRadius: '4px', fontSize: '0.85rem' }}>Creador: {filtroUsuarioCreador}</span>}
              {filtroUsuarioAprobador && <span style={{ marginLeft: '0.5rem', padding: '0.25rem 0.5rem', backgroundColor: isDarkMode ? '#3b82f6' : '#60a5fa', borderRadius: '4px', fontSize: '0.85rem' }}>Aprobador: {filtroUsuarioAprobador}</span>}
              {filtroNumeroEnvio && <span style={{ marginLeft: '0.5rem', padding: '0.25rem 0.5rem', backgroundColor: isDarkMode ? '#3b82f6' : '#60a5fa', borderRadius: '4px', fontSize: '0.85rem' }}>Envío: {filtroNumeroEnvio}</span>}
              {filtroCanal && <span style={{ marginLeft: '0.5rem', padding: '0.25rem 0.5rem', backgroundColor: isDarkMode ? '#3b82f6' : '#60a5fa', borderRadius: '4px', fontSize: '0.85rem' }}>Canal: {filtroCanal}</span>}
              {filtroProveedor && <span style={{ marginLeft: '0.5rem', padding: '0.25rem 0.5rem', backgroundColor: isDarkMode ? '#3b82f6' : '#60a5fa', borderRadius: '4px', fontSize: '0.85rem' }}>Proveedor: {filtroProveedor}</span>}
            </div>
          )}
        </div>

        {/* Tabla de Movimientos */}
        <div className="movements-list-container">
          <div className="list-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <h2 className="list-title">Historial de Movimientos</h2>
              <span className="list-count">{movimientosFiltrados.length} movimientos{(filtroTipoMovimiento || filtroFechaInicio || filtroFechaFin || filtroUsuarioCreador || filtroUsuarioAprobador || filtroNumeroEnvio || filtroEstatus || filtroCanal || filtroProveedor) ? ` (de ${movements.length} totales)` : ''}</span>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              {/* Botón de Aprobación Masiva */}
              {canApproveMovements(authenticatedUser?.rol) && (
                <button
                  onClick={() => setShowBulkApprovalModal(true)}
                  className="report-download-btn"
                  style={{
                    backgroundColor: isDarkMode ? '#3b82f6' : '#2563eb',
                    color: '#fff',
                    padding: '0.625rem 1rem',
                    borderRadius: '8px',
                    border: 'none',
                    cursor: 'pointer',
                    fontWeight: '600',
                    fontSize: '0.875rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = isDarkMode ? '#2563eb' : '#1d4ed8';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = isDarkMode ? '#3b82f6' : '#2563eb';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                  title="Gestionar aprobaciones masivas"
                >
                  ⚡ Aprobación Masiva
                </button>
              )}
              
              {/* Botón de Importación Masiva */}
              {canCreateMovements(authenticatedUser?.rol) && (
                <button
                  onClick={() => setShowBulkImportModal(true)}
                  className="report-download-btn"
                  style={{
                    backgroundColor: isDarkMode ? '#f59e0b' : '#d97706',
                    color: '#fff',
                    padding: '0.625rem 1rem',
                    borderRadius: '8px',
                    border: 'none',
                    cursor: 'pointer',
                    fontWeight: '600',
                    fontSize: '0.875rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    transition: 'all 0.2s',
                    position: 'relative'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = isDarkMode ? '#d97706' : '#b45309';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = isDarkMode ? '#f59e0b' : '#d97706';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                  title="Importación masiva de ingresos de mercancía"
                >
                  📥 Importación Masiva
                </button>
              )}
              <button
                onClick={handleOpenReportConfig}
                disabled={downloadingReport || movements.length === 0}
                className="report-download-btn"
                style={{
                backgroundColor: downloadingReport ? (isDarkMode ? '#4b5563' : '#9ca3af') : (isDarkMode ? '#10b981' : '#059669'),
                color: '#fff',
                padding: '0.5rem 1rem',
                fontSize: '0.875rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                border: 'none',
                borderRadius: '6px',
                fontWeight: '500',
                cursor: downloadingReport || movements.length === 0 ? 'not-allowed' : 'pointer',
                opacity: downloadingReport || movements.length === 0 ? 0.6 : 1,
                transition: 'all 0.2s ease'
              }}
              >
                {downloadingReport ? (
                  <>
                    <span className="loading-spinner" style={{ width: '14px', height: '14px', borderWidth: '2px' }}></span>
                    Generando...
                  </>
                ) : (
                  <>
                    📊 Descargar Reporte Excel
                  </>
                )}
              </button>
            </div>
          </div>

          {loading && !showForm ? (
            <div className="loading-state">
              <div className="loading-spinner"></div>
              <p>Cargando movimientos...</p>
            </div>
          ) : movimientosFiltrados.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📋</div>
              <h3>No hay movimientos {(filtroTipoMovimiento || filtroFechaInicio || filtroFechaFin || filtroUsuarioCreador || filtroUsuarioAprobador || filtroNumeroEnvio || filtroEstatus || filtroCanal || filtroProveedor) ? 'que coincidan con los filtros' : 'registrados'}</h3>
              <p>{(filtroTipoMovimiento || filtroFechaInicio || filtroFechaFin || filtroUsuarioCreador || filtroUsuarioAprobador || filtroNumeroEnvio || filtroEstatus || filtroCanal || filtroProveedor) ? 'Intenta ajustar los filtros' : 'Crea tu primer movimiento usando el botón de arriba'}</p>
            </div>
          ) : (() => {
            // Separar movimientos externos (entradas y salidas) de internos (traslados y ajustes)
            const movimientosExternos = movimientosFiltrados.filter(mov => mov.tipo === 'ingreso' || mov.tipo === 'salida');
            const movimientosInternos = movimientosFiltrados.filter(mov => mov.tipo === 'transferencia' || mov.tipo === 'ajuste');

            return (
              <>
                {/* Sección de Movimientos Externos */}
                {movimientosExternos.length > 0 && (
                  <div style={{ marginBottom: '2rem' }}>
                    <div className="list-header" style={{ marginBottom: '1rem' }}>
                      <h3 className="list-title" style={{ fontSize: '1.25rem', fontWeight: '600' }}>
                        🔄 Movimientos Externos
                      </h3>
                      <span className="list-count" style={{ fontSize: '0.9rem' }}>
                        {movimientosExternos.length} movimientos
                      </span>
                    </div>
                    <div className="movements-table">
                      <table>
                        <thead>
                          <tr>
                            <th>Tipo</th>
                            <th>Estado</th>
                            <th>Producto</th>
                            <th className="hide-mobile">Cantidad</th>
                            <th className="hide-mobile">Ubicación</th>
                            <th className="hide-mobile">Nº Caja</th>
                            <th className="hide-tablet">Proveedor/Canal</th>
                            <th className="hide-tablet">Nº Envío</th>
                            <th className="hide-tablet">Creado por</th>
                            <th className="hide-mobile">Fecha</th>
                            <th>Acciones</th>
                          </tr>
                        </thead>
                        <tbody>
                          {movimientosExternos.map((mov) => (
                            <tr key={mov.id_movimiento} className={`movement-row status-${mov.estatus}`}>
                              <td>
                                <span className={`type-badge type-${mov.tipo}`}>
                                  {mov.tipo === 'ingreso' && '📥'}
                                  {mov.tipo === 'salida' && '📤'}
                                  {mov.tipo === 'transferencia' && '🔄'}
                                  {mov.tipo === 'ajuste' && '⚙️'}
                                  <span className="hide-mobile">
                                    {' '}{obtenerLabelTipoMovimiento(mov.tipo_movimiento, mov.tipo_ajuste)}
                                  </span>
                                </span>
                              </td>
                              <td>
                                <span className={`status-badge status-${mov.estatus}`}>
                                  {mov.estatus === 'pendiente' && '🟡'}
                                  {mov.estatus === 'aprobado' && '✅'}
                                  {mov.estatus === 'rechazado' && '❌'}
                                  <span className="hide-mobile">
                                    {mov.estatus === 'pendiente' && ' Pend.'}
                                    {mov.estatus === 'aprobado' && ' Apr.'}
                                    {mov.estatus === 'rechazado' && ' Rech.'}
                                  </span>
                                </span>
                              </td>
                              <td>
                                <div style={{ fontSize: '0.85rem' }}>
                                  <strong>{mov.producto_sku || '-'}</strong>
                                  <br />
                                  <span style={{ color: '#64748b' }} className="hide-mobile">{mov.producto_descripcion || '-'}</span>
                                </div>
                              </td>
                              <td className="text-center hide-mobile">
                                <span className="quantity-badge">{mov.cantidad || '-'}</span>
                              </td>
                              <td className="hide-mobile">
                                <div style={{ fontSize: '0.85rem' }}>
                                  {mov.tipo === 'ingreso' || mov.tipo === 'transferencia' ? (
                                    <>
                                      {mov.ubicacion_destino_nombre && (
                                        <span style={{ color: '#16a34a' }}>
                                          📍 {mov.ubicacion_destino_nombre}
                                        </span>
                                      )}
                                    </>
                                  ) : (
                                    <>
                                      {mov.ubicacion_origen_nombre && (
                                        <span style={{ color: '#dc2626' }}>
                                          📍 {mov.ubicacion_origen_nombre}
                                        </span>
                                      )}
                                    </>
                                  )}
                                </div>
                              </td>
                              <td className="text-center hide-mobile">
                                {mov.tipo === 'ingreso' ? (
                                  mov.caja_destino_codigo ? (
                                    <span style={{ 
                                      padding: '4px 8px', 
                                      background: '#dbeafe', 
                                      borderRadius: '4px',
                                      fontSize: '0.85rem',
                                      fontWeight: '600',
                                      color: '#1e40af'
                                    }}>
                                      📦 {mov.caja_destino_codigo}
                                    </span>
                                  ) : (
                                    <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Suelto</span>
                                  )
                                ) : mov.tipo === 'transferencia' ? (
                                  // Para traslados, mostrar la caja de origen (la que se traslada)
                                  mov.caja_origen_codigo ? (
                                    <span style={{ 
                                      padding: '4px 8px', 
                                      background: '#fef3c7', 
                                      borderRadius: '4px',
                                      fontSize: '0.85rem',
                                      fontWeight: '600',
                                      color: '#92400e'
                                    }}>
                                      📦 {mov.caja_origen_codigo}
                                    </span>
                                  ) : (
                                    <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Suelto</span>
                                  )
                                ) : (
                                  // Para salidas y ajustes, mostrar caja de origen
                                  mov.caja_origen_codigo ? (
                                    <span style={{ 
                                      padding: '4px 8px', 
                                      background: '#fee2e2', 
                                      borderRadius: '4px',
                                      fontSize: '0.85rem',
                                      fontWeight: '600',
                                      color: '#991b1b'
                                    }}>
                                      📦 {mov.caja_origen_codigo}
                                    </span>
                                  ) : (
                                    <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Suelto</span>
                                  )
                                )}
                              </td>
                              <td className="hide-tablet">{mov.proveedor_nombre || mov.canal_nombre || '-'}</td>
                              <td className="hide-tablet">
                                {mov.numero_envio_full ? (
                                  <span style={{ 
                                    padding: '4px 8px', 
                                    background: 'var(--color-bg-secondary)', 
                                    borderRadius: '4px',
                                    fontSize: '0.85rem',
                                    fontWeight: '600',
                                    color: 'var(--color-accent)',
                                    fontFamily: 'monospace',
                                    border: '1px solid var(--color-accent)'
                                  }}>
                                    📦 {mov.numero_envio_full}
                                  </span>
                                ) : (
                                  <span style={{ color: 'var(--color-text-tertiary)', fontSize: '0.85rem' }}>-</span>
                                )}
                              </td>
                              <td className="hide-tablet" style={{ fontSize: '0.85rem' }}>{mov.usuario_creador}</td>
                              <td className="date-cell hide-mobile">{formatDate(mov.created_at)}</td>
                              <td className="actions-cell">
                                {mov.estatus === 'pendiente' ? (
                                  canApproveMovements(authenticatedUser?.rol) ? (
                                    <div className="action-buttons">
                                      <Button
                                        onClick={() => handleApprove(mov)}
                                        variant="primary"
                                        className="action-btn-small"
                                      >
                                        ✓
                                      </Button>
                                      <Button
                                        onClick={() => handleReject(mov)}
                                        variant="danger"
                                        className="action-btn-small"
                                      >
                                        ✕
                                      </Button>
                                    </div>
                                  ) : (
                                    <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>⏳ Pendiente</span>
                                  )
                                ) : mov.estatus === 'aprobado' ? (
                                  <div style={{ fontSize: '0.75rem', color: '#16a34a' }}>
                                    <div>✅ Aprobado</div>
                                    {mov.aprobado_por && (
                                      <div style={{ color: '#64748b', marginTop: '2px' }}>
                                        por {mov.aprobado_por}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <div style={{ fontSize: '0.75rem', color: '#dc2626' }}>
                                    <div>❌ Rechazado</div>
                                    {mov.aprobado_por && (
                                      <div style={{ color: '#64748b', marginTop: '2px' }}>
                                        por {mov.aprobado_por}
                                      </div>
                                    )}
                                    {mov.motivo_rechazo && (
                                      <div style={{ color: '#94a3b8', fontSize: '0.7rem', marginTop: '2px' }} title={mov.motivo_rechazo}>
                                        {mov.motivo_rechazo.substring(0, 30)}...
                                      </div>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Sección de Movimientos Internos */}
                {movimientosInternos.length > 0 && (
                  <div>
                    <div className="list-header" style={{ marginBottom: '1rem' }}>
                      <h3 className="list-title" style={{ fontSize: '1.25rem', fontWeight: '600' }}>
                        ⚙️ Movimientos Internos
                      </h3>
                      <span className="list-count" style={{ fontSize: '0.9rem' }}>
                        {movimientosInternos.length} movimientos
                      </span>
                    </div>
            <div className="movements-table">
              <table>
                <thead>
                  <tr>
                    <th>Tipo</th>
                    <th>Estado</th>
                    <th>Producto</th>
                    <th className="hide-mobile">Cantidad</th>
                    <th className="hide-mobile">Ubicación</th>
                    <th className="hide-mobile">Nº Caja</th>
                    <th className="hide-tablet">Proveedor/Canal</th>
                    <th className="hide-tablet">Nº Envío</th>
                    <th className="hide-tablet">Creado por</th>
                    <th className="hide-mobile">Fecha</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                          {movimientosInternos.map((mov) => (
                    <tr key={mov.id_movimiento} className={`movement-row status-${mov.estatus}`}>
                      <td>
                        <span className={`type-badge type-${mov.tipo}`}>
                          {mov.tipo === 'ingreso' && '📥'}
                          {mov.tipo === 'salida' && '📤'}
                          {mov.tipo === 'transferencia' && '🔄'}
                          {mov.tipo === 'ajuste' && '⚙️'}
                          <span className="hide-mobile">
                            {' '}{obtenerLabelTipoMovimiento(mov.tipo_movimiento, mov.tipo_ajuste)}
                          </span>
                        </span>
                      </td>
                      <td>
                        <span className={`status-badge status-${mov.estatus}`}>
                          {mov.estatus === 'pendiente' && '🟡'}
                          {mov.estatus === 'aprobado' && '✅'}
                          {mov.estatus === 'rechazado' && '❌'}
                          <span className="hide-mobile">
                            {mov.estatus === 'pendiente' && ' Pend.'}
                            {mov.estatus === 'aprobado' && ' Apr.'}
                            {mov.estatus === 'rechazado' && ' Rech.'}
                          </span>
                        </span>
                      </td>
                      <td>
                        <div style={{ fontSize: '0.85rem' }}>
                          <strong>{mov.producto_sku || '-'}</strong>
                          <br />
                          <span style={{ color: '#64748b' }} className="hide-mobile">{mov.producto_descripcion || '-'}</span>
                        </div>
                      </td>
                      <td className="text-center hide-mobile">
                        <span className="quantity-badge">{mov.cantidad || '-'}</span>
                      </td>
                      <td className="hide-mobile">
                        <div style={{ fontSize: '0.85rem' }}>
                          {mov.tipo === 'ingreso' || mov.tipo === 'transferencia' ? (
                            <>
                              {mov.ubicacion_destino_nombre && (
                                <span style={{ color: '#16a34a' }}>
                                  📍 {mov.ubicacion_destino_nombre}
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              {mov.ubicacion_origen_nombre && (
                                <span style={{ color: '#dc2626' }}>
                                  📍 {mov.ubicacion_origen_nombre}
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                      <td className="text-center hide-mobile">
                        {mov.tipo === 'ingreso' ? (
                          mov.caja_destino_codigo ? (
                            <span style={{ 
                              padding: '4px 8px', 
                              background: '#dbeafe', 
                              borderRadius: '4px',
                              fontSize: '0.85rem',
                              fontWeight: '600',
                              color: '#1e40af'
                            }}>
                              📦 {mov.caja_destino_codigo}
                            </span>
                          ) : (
                            <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Suelto</span>
                          )
                        ) : mov.tipo === 'transferencia' ? (
                          // Para traslados, mostrar la caja de origen (la que se traslada)
                          mov.caja_origen_codigo ? (
                            <span style={{ 
                              padding: '4px 8px', 
                              background: '#fef3c7', 
                              borderRadius: '4px',
                              fontSize: '0.85rem',
                              fontWeight: '600',
                              color: '#92400e'
                            }}>
                              📦 {mov.caja_origen_codigo}
                            </span>
                          ) : (
                            <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Suelto</span>
                          )
                        ) : (
                          // Para salidas y ajustes, mostrar caja de origen
                          mov.caja_origen_codigo ? (
                            <span style={{ 
                              padding: '4px 8px', 
                              background: '#fee2e2', 
                              borderRadius: '4px',
                              fontSize: '0.85rem',
                              fontWeight: '600',
                              color: '#991b1b'
                            }}>
                              📦 {mov.caja_origen_codigo}
                            </span>
                          ) : (
                            <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Suelto</span>
                          )
                        )}
                      </td>
                      <td className="hide-tablet">{mov.proveedor_nombre || mov.canal_nombre || '-'}</td>
                      <td className="hide-tablet">
                        {mov.numero_envio_full ? (
                          <span style={{ 
                            padding: '4px 8px', 
                            background: 'var(--color-bg-secondary)', 
                            borderRadius: '4px',
                            fontSize: '0.85rem',
                            fontWeight: '600',
                            color: 'var(--color-accent)',
                            fontFamily: 'monospace',
                            border: '1px solid var(--color-accent)'
                          }}>
                            📦 {mov.numero_envio_full}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--color-text-tertiary)', fontSize: '0.85rem' }}>-</span>
                        )}
                      </td>
                      <td className="hide-tablet" style={{ fontSize: '0.85rem' }}>{mov.usuario_creador}</td>
                      <td className="date-cell hide-mobile">{formatDate(mov.created_at)}</td>
                      <td className="actions-cell">
                        {mov.estatus === 'pendiente' ? (
                          canApproveMovements(authenticatedUser?.rol) ? (
                            <div className="action-buttons">
                              <Button
                                onClick={() => handleApprove(mov)}
                                variant="primary"
                                className="action-btn-small"
                              >
                                ✓
                              </Button>
                              <Button
                                onClick={() => handleReject(mov)}
                                variant="danger"
                                className="action-btn-small"
                              >
                                ✕
                              </Button>
                            </div>
                          ) : (
                            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>⏳ Pendiente</span>
                          )
                        ) : mov.estatus === 'aprobado' ? (
                          <div style={{ fontSize: '0.75rem', color: '#16a34a' }}>
                            <div>✅ Aprobado</div>
                            {mov.aprobado_por && (
                              <div style={{ color: '#64748b', marginTop: '2px' }}>
                                por {mov.aprobado_por}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div style={{ fontSize: '0.75rem', color: '#dc2626' }}>
                            <div>❌ Rechazado</div>
                            {mov.aprobado_por && (
                              <div style={{ color: '#64748b', marginTop: '2px' }}>
                                por {mov.aprobado_por}
                              </div>
                            )}
                            {mov.motivo_rechazo && (
                              <div style={{ color: '#94a3b8', fontSize: '0.7rem', marginTop: '2px' }} title={mov.motivo_rechazo}>
                                {mov.motivo_rechazo.substring(0, 30)}...
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
                    </div>
            </div>
          )}
              </>
            );
          })()}
        </div>

        {/* Modal para Cajas Mixtas */}
        {showModalCajaMixta && cajaEncontrada && productosCaja.length > 1 && (
          <div className="products-modal">
            <div className="products-modal-content" style={{ maxWidth: '600px' }}>
              <div className="products-modal-header">
                <h2>📦 Caja Mixta - {cajaEncontrada.codigo_caja}</h2>
                <button 
                  onClick={() => {
                    setShowModalCajaMixta(false);
                    setCajaEncontrada(null);
                    setProductosCaja([]);
                    setCajaInput('');
                  }} 
                  className="modal-close"
                >
                  ×
                </button>
              </div>

              <div className="products-modal-body">
                <p style={{ marginBottom: '16px', color: '#64748b' }}>
                  Esta caja contiene <strong>{productosCaja.length} productos diferentes</strong>. 
                  Selecciona el producto que deseas vender:
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {productosCaja.map((producto, index) => (
                    <div 
                      key={index}
                      onClick={() => {
                        setProductoSeleccionadoCaja(producto);
                        setProductoEncontrado({
                          id_producto: producto.id_producto,
                          sku: producto.sku,
                          ean: producto.ean,
                          descripcion: producto.descripcion
                        });
                        
                        // Para traslados, auto-establecer la cantidad (toda la cantidad del producto en la caja)
                        if (tipoMovimiento === 'traslado_bodegas') {
                          setCantidadInput(producto.cantidad.toString());
                        }
                        
                        setShowModalCajaMixta(false);
                        setSuccess(`✅ Producto seleccionado: ${producto.descripcion}`);
                        setTimeout(() => setSuccess(null), 3000);
                      }}
                      style={{
                        padding: '16px',
                        background: isDarkMode ? '#1e293b' : 'white',
                        border: `2px solid ${isDarkMode ? '#475569' : '#e5e7eb'}`,
                        borderRadius: '8px',
                        cursor: 'pointer',
                        transition: 'all 0.2s'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = '#3b82f6';
                        e.currentTarget.style.background = isDarkMode ? '#1e3a8a' : '#eff6ff';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = isDarkMode ? '#475569' : '#e5e7eb';
                        e.currentTarget.style.background = isDarkMode ? '#1e293b' : 'white';
                      }}
                    >
                      <div style={{ fontSize: '0.95rem', fontWeight: '600', color: isDarkMode ? '#f1f5f9' : '#111827', marginBottom: '4px' }}>
                        {producto.sku} - {producto.descripcion}
                      </div>
                      <div style={{ fontSize: '0.85rem', color: isDarkMode ? '#94a3b8' : '#64748b' }}>
                        {producto.ean && <span>EAN: {producto.ean} • </span>}
                        Stock: <strong style={{ color: '#059669' }}>{producto.cantidad}</strong> unidades
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal para múltiples cajas en Bodega Oficina (Ventas) */}
        {showModalMultiplesCajas && productoEncontrado && (
          <div className="products-modal">
            <div className="products-modal-content" style={{ maxWidth: '700px' }}>
              <div className="products-modal-header">
                <h2>📦 Múltiples Cajas Disponibles - {productoEncontrado.sku}</h2>
                <button 
                  onClick={() => {
                    setShowModalMultiplesCajas(false);
                    setCajasDisponibles([]);
                    setFiltroCodigoCaja('');
                    setProductoEncontrado(null);
                    setSkuInput('');
                  }} 
                  className="modal-close"
                >
                  ×
                </button>
              </div>

              <div className="products-modal-body">
                <p style={{ marginBottom: '16px', color: isDarkMode ? '#94a3b8' : '#64748b' }}>
                  Este producto está disponible en <strong>{cajasDisponibles.length} cajas</strong> en Bodega Oficina. 
                  Selecciona la caja de la cual deseas tomar stock:
                </p>

                {/* Filtro por código de caja */}
                <div style={{ marginBottom: '16px' }}>
                  <input
                    type="text"
                    value={filtroCodigoCaja}
                    onChange={(e) => setFiltroCodigoCaja(e.target.value)}
                    placeholder="🔍 Filtrar por código de caja..."
                    style={{
                      width: '100%',
                      padding: '10px',
                      borderRadius: '8px',
                      border: `2px solid ${isDarkMode ? '#475569' : '#e5e7eb'}`,
                      backgroundColor: isDarkMode ? '#1e293b' : 'white',
                      color: isDarkMode ? '#f1f5f9' : '#111827',
                      fontSize: '0.9rem'
                    }}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '400px', overflowY: 'auto' }}>
                  {cajasDisponibles
                    .filter(caja => 
                      !filtroCodigoCaja || 
                      caja.codigo_caja.toLowerCase().includes(filtroCodigoCaja.toLowerCase())
                    )
                    .map((caja) => (
                      <div 
                        key={caja.id_caja}
                        onClick={async () => {
                          try {
                            // Buscar información completa de la caja para obtener el producto
                            const cajaResponse = await apiClient.get(`/inventory/search-box/${caja.codigo_caja}`) as ApiResponse<any>;
                            
                            if (cajaResponse && cajaResponse.success && cajaResponse.data) {
                              const productoEnCaja = cajaResponse.data.productos.find((p: ProductoEnCaja) => p.sku === productoEncontrado.sku);
                              
                              if (productoEnCaja) {
                                // Agregar el item a la lista directamente
                                const newItem: MovementItem = {
                                  id: Date.now(),
                                  sku: productoEncontrado.sku,
                                  ean: productoEncontrado.ean,
                                  descripcion: productoEncontrado.descripcion,
                                  cantidad: 1,
                                  ubicacion_id: 4,
                                  ubicacion_nombre: 'Bodega Oficina',
                                  caja_codigo: caja.codigo_caja,
                                  caja_id: caja.id_caja,
                                  tipo_stock: 'general',
                                  stock_actual: productoEnCaja.cantidad,
                                  disponibilidad_futura: productoEnCaja.cantidad - 1,
                                  id_producto: productoEncontrado.id_producto || productoEnCaja.id_producto
                                };
                                
                                // Verificar si ya existe un item con el mismo SKU, ubicación y caja
                                const itemExistenteIndex = tempItems.findIndex(item => 
                                  item.sku === newItem.sku &&
                                  item.ubicacion_id === newItem.ubicacion_id &&
                                  item.caja_codigo === newItem.caja_codigo &&
                                  item.tipo_stock === newItem.tipo_stock
                                );
                                
                                if (itemExistenteIndex !== -1) {
                                  // Si existe, sumar las cantidades
                                  const itemExistente = tempItems[itemExistenteIndex];
                                  const nuevaCantidad = itemExistente.cantidad + 1;
                                  
                                  if (nuevaCantidad > productoEnCaja.cantidad) {
                                    setError(`⚠️ Cantidad excede el stock disponible. Disponible: ${productoEnCaja.cantidad} piezas`);
                                    return;
                                  }
                                  
                                  const itemsActualizados = [...tempItems];
                                  itemsActualizados[itemExistenteIndex] = {
                                    ...itemExistente,
                                    cantidad: nuevaCantidad,
                                    disponibilidad_futura: productoEnCaja.cantidad - nuevaCantidad,
                                    showPlusOne: true
                                  };
                                  
                                  setTempItems(itemsActualizados);
                                  
                                  // Ocultar animación después de 1 segundo
                                  setTimeout(() => {
                                    setTempItems(prev => prev.map(item => 
                                      item.id === itemsActualizados[itemExistenteIndex].id ? { ...item, showPlusOne: false } : item
                                    ));
                                  }, 1000);
                                  
                                  setSuccess(`✅ +1 unidad agregada desde caja ${caja.codigo_caja} - Total: ${nuevaCantidad}`);
                                } else {
                                  // Si no existe, agregar nuevo item
                                  setTempItems([...tempItems, newItem]);
                                  setSuccess(`✅ Producto agregado desde caja ${caja.codigo_caja} (cantidad: 1)`);
                                }
                                
                                setTimeout(() => setSuccess(null), 2000);
                                
                                // Limpiar búsqueda
                                setSkuInput('');
                                setProductoEncontrado(null);
                                setErrorProducto(null);
                                setShowModalMultiplesCajas(false);
                                setFiltroCodigoCaja('');
                                
                                // Auto-focus en SKU para siguiente escaneo
                                setTimeout(() => {
                                  const skuInputElement = document.querySelector('input[placeholder*="SKU"], input[placeholder*="EAN"]') as HTMLInputElement;
                                  if (skuInputElement) {
                                    skuInputElement.focus();
                                  }
                                }, 100);
                              } else {
                                setError('No se encontró el producto en la caja seleccionada');
                              }
                            } else {
                              setError('Error al obtener información de la caja');
                            }
                          } catch (error) {
                            console.error('Error al agregar producto desde caja:', error);
                            setError('Error al agregar producto desde la caja seleccionada');
                          }
                        }}
                        style={{
                          padding: '16px',
                          background: isDarkMode ? '#1e293b' : 'white',
                          border: `2px solid ${isDarkMode ? '#475569' : '#e5e7eb'}`,
                          borderRadius: '8px',
                          cursor: 'pointer',
                          transition: 'all 0.2s'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = '#3b82f6';
                          e.currentTarget.style.background = isDarkMode ? '#1e3a8a' : '#eff6ff';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderColor = isDarkMode ? '#475569' : '#e5e7eb';
                          e.currentTarget.style.background = isDarkMode ? '#1e293b' : 'white';
                        }}
                      >
                        <div style={{ fontSize: '0.95rem', fontWeight: '600', color: isDarkMode ? '#f1f5f9' : '#111827', marginBottom: '4px' }}>
                          📦 {caja.codigo_caja}
                        </div>
                        <div style={{ fontSize: '0.85rem', color: isDarkMode ? '#94a3b8' : '#64748b' }}>
                          Stock disponible: <strong style={{ color: '#059669' }}>{caja.cantidad}</strong> unidades
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal para buscar en otras ubicaciones (Ventas) */}
        {showModalOtrasUbicaciones && productoEncontrado && (
          <div className="products-modal">
            <div className="products-modal-content" style={{ maxWidth: '800px' }}>
              <div className="products-modal-header">
                <h2>📍 Otras Ubicaciones - {productoEncontrado.sku}</h2>
                <button 
                  onClick={() => {
                    setShowModalOtrasUbicaciones(false);
                    setUbicacionesDisponibles([]);
                    setUbicacionSeleccionadaModal(null);
                    setMostrandoCajasUbicacion(false);
                    setFiltroCodigoCaja('');
                    setProductoEncontrado(null);
                    setSkuInput('');
                  }} 
                  className="modal-close"
                >
                  ×
                </button>
              </div>

              <div className="products-modal-body">
                {!mostrandoCajasUbicacion ? (
                  <>
                    <p style={{ marginBottom: '16px', color: isDarkMode ? '#94a3b8' : '#64748b' }}>
                      No hay stock suelto ni en caja en Bodega Oficina, pero hay más piezas de este producto en otras ubicaciones. 
                      Selecciona una ubicación para ver el stock disponible:
                    </p>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '400px', overflowY: 'auto' }}>
                      {ubicacionesDisponibles.map((ubicacion) => (
                        <div 
                          key={ubicacion.id_ubicacion}
                          onClick={() => {
                            setUbicacionSeleccionadaModal(ubicacion);
                            setMostrandoCajasUbicacion(true);
                            setFiltroCodigoCaja('');
                          }}
                          style={{
                            padding: '16px',
                            background: isDarkMode ? '#1e293b' : 'white',
                            border: `2px solid ${isDarkMode ? '#475569' : '#e5e7eb'}`,
                            borderRadius: '8px',
                            cursor: 'pointer',
                            transition: 'all 0.2s'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.borderColor = '#3b82f6';
                            e.currentTarget.style.background = isDarkMode ? '#1e3a8a' : '#eff6ff';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.borderColor = isDarkMode ? '#475569' : '#e5e7eb';
                            e.currentTarget.style.background = isDarkMode ? '#1e293b' : 'white';
                          }}
                        >
                          <div style={{ fontSize: '0.95rem', fontWeight: '600', color: isDarkMode ? '#f1f5f9' : '#111827', marginBottom: '4px' }}>
                            📍 {ubicacion.ubicacion_nombre}
                          </div>
                          <div style={{ fontSize: '0.85rem', color: isDarkMode ? '#94a3b8' : '#64748b' }}>
                            Sueltos: <strong style={{ color: '#059669' }}>{ubicacion.cantidad_suelto}</strong> unidades
                            {ubicacion.cajas.length > 0 && (
                              <> • Cajas: <strong style={{ color: '#3b82f6' }}>{ubicacion.cajas.length}</strong></>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : ubicacionSeleccionadaModal && (
                  <>
                    <div style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <button
                        onClick={() => {
                          setMostrandoCajasUbicacion(false);
                          setUbicacionSeleccionadaModal(null);
                          setFiltroCodigoCaja('');
                        }}
                        style={{
                          padding: '8px 16px',
                          background: isDarkMode ? '#374151' : '#f3f4f6',
                          color: isDarkMode ? '#f1f5f9' : '#111827',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '0.875rem'
                        }}
                      >
                        ← Volver a ubicaciones
                      </button>
                      <span style={{ fontSize: '0.9rem', color: isDarkMode ? '#94a3b8' : '#64748b' }}>
                        📍 {ubicacionSeleccionadaModal.ubicacion_nombre}
                      </span>
                    </div>

                    {/* Mostrar sueltos si hay */}
                    {ubicacionSeleccionadaModal.cantidad_suelto > 0 && (
                      <div 
                        onClick={async () => {
                          // Auto-agregar suelto de esta ubicación (la lógica real vive en el backend, aquí solo cerramos el modal)
                          await autoAgregarVentaSuelto();
                          setShowModalOtrasUbicaciones(false);
                          setUbicacionSeleccionadaModal(null);
                          setMostrandoCajasUbicacion(false);
                        }}
                        style={{
                          padding: '16px',
                          background: isDarkMode ? '#064e3b' : '#f0fdf4',
                          border: `2px solid ${isDarkMode ? '#10b981' : '#86efac'}`,
                          borderRadius: '8px',
                          cursor: 'pointer',
                          marginBottom: '16px',
                          transition: 'all 0.2s'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = '#059669';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderColor = isDarkMode ? '#10b981' : '#86efac';
                        }}
                      >
                        <div style={{ fontSize: '0.95rem', fontWeight: '600', color: isDarkMode ? '#6ee7b7' : '#166534', marginBottom: '4px' }}>
                          🏷️ Stock Suelto
                        </div>
                        <div style={{ fontSize: '0.85rem', color: isDarkMode ? '#94a3b8' : '#64748b' }}>
                          Disponible: <strong style={{ color: '#059669' }}>{ubicacionSeleccionadaModal.cantidad_suelto}</strong> unidades
                        </div>
                        <div style={{ fontSize: '0.75rem', color: isDarkMode ? '#6ee7b7' : '#166534', marginTop: '8px' }}>
                          💡 Click para agregar automáticamente
                        </div>
                      </div>
                    )}

                    {/* Mostrar cajas si hay */}
                    {ubicacionSeleccionadaModal.cajas.length > 0 && (
                      <>
                        <p style={{ marginBottom: '12px', color: isDarkMode ? '#94a3b8' : '#64748b', fontSize: '0.875rem' }}>
                          Cajas disponibles ({ubicacionSeleccionadaModal.cajas.length}):
                        </p>

                        {/* Filtro por código de caja */}
                        <div style={{ marginBottom: '16px' }}>
                          <input
                            type="text"
                            value={filtroCodigoCaja}
                            onChange={(e) => setFiltroCodigoCaja(e.target.value)}
                            placeholder="🔍 Filtrar por código de caja..."
                            style={{
                              width: '100%',
                              padding: '10px',
                              borderRadius: '8px',
                              border: `2px solid ${isDarkMode ? '#475569' : '#e5e7eb'}`,
                              backgroundColor: isDarkMode ? '#1e293b' : 'white',
                              color: isDarkMode ? '#f1f5f9' : '#111827',
                              fontSize: '0.9rem'
                            }}
                          />
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '300px', overflowY: 'auto' }}>
                          {ubicacionSeleccionadaModal.cajas
                            .filter(caja => 
                              !filtroCodigoCaja || 
                              caja.codigo_caja.toLowerCase().includes(filtroCodigoCaja.toLowerCase())
                            )
                            .map((caja) => (
                              <div 
                                key={caja.id_caja}
                                onClick={async () => {
                                  try {
                                    // Buscar información completa de la caja para obtener el producto
                                    const cajaResponse = await apiClient.get(`/inventory/search-box/${caja.codigo_caja}`) as ApiResponse<any>;
                                    
                                    if (cajaResponse && cajaResponse.success && cajaResponse.data) {
                                      const productoEnCaja = cajaResponse.data.productos.find((p: ProductoEnCaja) => p.sku === productoEncontrado.sku);
                                      
                                      if (productoEnCaja) {
                                        // Agregar el item a la lista directamente
                                        const newItem: MovementItem = {
                                          id: Date.now(),
                                          sku: productoEncontrado.sku,
                                          ean: productoEncontrado.ean,
                                          descripcion: productoEncontrado.descripcion,
                                          cantidad: 1,
                                          ubicacion_id: ubicacionSeleccionadaModal.id_ubicacion,
                                          ubicacion_nombre: ubicacionSeleccionadaModal.ubicacion_nombre,
                                          caja_codigo: caja.codigo_caja,
                                          caja_id: caja.id_caja,
                                          tipo_stock: 'general',
                                          stock_actual: productoEnCaja.cantidad,
                                          disponibilidad_futura: productoEnCaja.cantidad - 1,
                                          id_producto: productoEncontrado.id_producto || productoEnCaja.id_producto
                                        };
                                        
                                        // Verificar si ya existe un item con el mismo SKU, ubicación y caja
                                        const itemExistenteIndex = tempItems.findIndex(item => 
                                          item.sku === newItem.sku &&
                                          item.ubicacion_id === newItem.ubicacion_id &&
                                          item.caja_codigo === newItem.caja_codigo &&
                                          item.tipo_stock === newItem.tipo_stock
                                        );
                                        
                                        if (itemExistenteIndex !== -1) {
                                          // Si existe, sumar las cantidades
                                          const itemExistente = tempItems[itemExistenteIndex];
                                          const nuevaCantidad = itemExistente.cantidad + 1;
                                          
                                          if (nuevaCantidad > productoEnCaja.cantidad) {
                                            setError(`⚠️ Cantidad excede el stock disponible. Disponible: ${productoEnCaja.cantidad} piezas`);
                                            return;
                                          }
                                          
                                          const itemsActualizados = [...tempItems];
                                          itemsActualizados[itemExistenteIndex] = {
                                            ...itemExistente,
                                            cantidad: nuevaCantidad,
                                            disponibilidad_futura: productoEnCaja.cantidad - nuevaCantidad,
                                            showPlusOne: true
                                          };
                                          
                                          setTempItems(itemsActualizados);
                                          
                                          // Ocultar animación después de 1 segundo
                                          setTimeout(() => {
                                            setTempItems(prev => prev.map(item => 
                                              item.id === itemsActualizados[itemExistenteIndex].id ? { ...item, showPlusOne: false } : item
                                            ));
                                          }, 1000);
                                          
                                          setSuccess(`✅ +1 unidad agregada desde caja ${caja.codigo_caja} - Total: ${nuevaCantidad}`);
                                        } else {
                                          // Si no existe, agregar nuevo item
                                          setTempItems([...tempItems, newItem]);
                                          setSuccess(`✅ Producto agregado desde caja ${caja.codigo_caja} (cantidad: 1)`);
                                        }
                                        
                                        setTimeout(() => setSuccess(null), 2000);
                                        
                                        // Limpiar búsqueda
                                        setSkuInput('');
                                        setProductoEncontrado(null);
                                        setErrorProducto(null);
                                        setShowModalOtrasUbicaciones(false);
                                        setUbicacionSeleccionadaModal(null);
                                        setMostrandoCajasUbicacion(false);
                                        setFiltroCodigoCaja('');
                                        
                                        // Auto-focus en SKU para siguiente escaneo
                                        setTimeout(() => {
                                          const skuInputElement = document.querySelector('input[placeholder*="SKU"], input[placeholder*="EAN"]') as HTMLInputElement;
                                          if (skuInputElement) {
                                            skuInputElement.focus();
                                          }
                                        }, 100);
                                      } else {
                                        setError('No se encontró el producto en la caja seleccionada');
                                      }
                                    } else {
                                      setError('Error al obtener información de la caja');
                                    }
                                  } catch (error) {
                                    console.error('Error al agregar producto desde caja:', error);
                                    setError('Error al agregar producto desde la caja seleccionada');
                                  }
                                }}
                                style={{
                                  padding: '16px',
                                  background: isDarkMode ? '#1e293b' : 'white',
                                  border: `2px solid ${isDarkMode ? '#475569' : '#e5e7eb'}`,
                                  borderRadius: '8px',
                                  cursor: 'pointer',
                                  transition: 'all 0.2s'
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.borderColor = '#3b82f6';
                                  e.currentTarget.style.background = isDarkMode ? '#1e3a8a' : '#eff6ff';
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.borderColor = isDarkMode ? '#475569' : '#e5e7eb';
                                  e.currentTarget.style.background = isDarkMode ? '#1e293b' : 'white';
                                }}
                              >
                                <div style={{ fontSize: '0.95rem', fontWeight: '600', color: isDarkMode ? '#f1f5f9' : '#111827', marginBottom: '4px' }}>
                                  📦 {caja.codigo_caja}
                                </div>
                                <div style={{ fontSize: '0.85rem', color: isDarkMode ? '#94a3b8' : '#64748b' }}>
                                  Stock disponible: <strong style={{ color: '#059669' }}>{caja.cantidad}</strong> unidades
                                </div>
                              </div>
                            ))}
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modal bloqueante de selección de productos en caja mixta (salida_full/consigna) */}
        {showModalCajaMixtaSalida && cajaMixtaData && (
          <div className="modal-overlay" onClick={() => {}}>
            <div 
              className="modal-content" 
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: '700px',
                backgroundColor: isDarkMode ? 'var(--color-bg-secondary)' : 'var(--color-bg-primary)',
                color: isDarkMode ? 'var(--color-text-primary)' : 'var(--color-text-primary)'
              }}
            >
              <div className="modal-header">
                <h2 style={{ color: isDarkMode ? 'var(--color-text-primary)' : 'var(--color-text-primary)' }}>
                  📦 Caja Mixta: {cajaMixtaData.caja.codigo_caja}
                </h2>
                <button 
                  className="modal-close" 
                  onClick={() => {
                    setShowModalCajaMixtaSalida(false);
                    setCajaMixtaData(null);
                    setProductosSeleccionadosCajaMixta(new Map());
                  }}
                  style={{
                    backgroundColor: isDarkMode ? '#374151' : '#f3f4f6',
                    color: isDarkMode ? '#f3f4f6' : '#1f2937'
                  }}
                >
                  ✕
                </button>
              </div>

              <div className="modal-body" style={{ padding: '1.5rem' }}>
                <p style={{ 
                  marginBottom: '1.5rem', 
                  color: isDarkMode ? '#94a3b8' : '#64748b',
                  fontSize: '0.9rem'
                }}>
                  Esta caja contiene {cajaMixtaData.productos.length} productos diferentes. Selecciona qué productos quieres sacar y ajusta las cantidades:
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '400px', overflowY: 'auto' }}>
                  {cajaMixtaData.productos.map((producto) => {
                    const seleccion = productosSeleccionadosCajaMixta.get(producto.id_producto);
                    const isSeleccionado = seleccion?.seleccionado ?? false;
                    const cantidad = seleccion?.cantidad ?? producto.cantidad;
                    const maxCantidad = seleccion?.maxCantidad ?? producto.cantidad;

                    return (
                      <div
                        key={producto.id_producto}
                        style={{
                          padding: '16px',
                          background: isSeleccionado 
                            ? (isDarkMode ? '#064e3b' : '#f0fdf4') 
                            : (isDarkMode ? '#1e293b' : '#f9fafb'),
                          border: `2px solid ${isSeleccionado 
                            ? (isDarkMode ? '#10b981' : '#86efac') 
                            : (isDarkMode ? '#475569' : '#e5e7eb')}`,
                          borderRadius: '8px',
                          transition: 'all 0.2s'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                          <input
                            type="checkbox"
                            checked={isSeleccionado}
                            onChange={(e) => {
                              const nuevaSeleccion = new Map(productosSeleccionadosCajaMixta);
                              nuevaSeleccion.set(producto.id_producto, {
                                seleccionado: e.target.checked,
                                cantidad: e.target.checked ? cantidad : 0,
                                maxCantidad: maxCantidad
                              });
                              setProductosSeleccionadosCajaMixta(nuevaSeleccion);
                            }}
                            style={{
                              width: '20px',
                              height: '20px',
                              cursor: 'pointer',
                              marginTop: '2px'
                            }}
                          />
                          <div style={{ flex: 1 }}>
                            <div style={{ 
                              fontSize: '0.95rem', 
                              fontWeight: '600', 
                              color: isDarkMode ? '#e2e8f0' : '#1f2937',
                              marginBottom: '4px'
                            }}>
                              {producto.sku}
                            </div>
                            <div style={{ 
                              fontSize: '0.85rem', 
                              color: isDarkMode ? '#94a3b8' : '#64748b',
                              marginBottom: '8px'
                            }}>
                              {producto.descripcion}
                            </div>
                            {isSeleccionado && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
                                <label style={{ 
                                  fontSize: '0.85rem', 
                                  color: isDarkMode ? '#94a3b8' : '#64748b',
                                  fontWeight: '500'
                                }}>
                                  Cantidad:
                                </label>
                                <input
                                  type="number"
                                  min="1"
                                  max={maxCantidad}
                                  value={cantidad}
                                  onChange={(e) => {
                                    const nuevaCantidad = Math.min(Math.max(1, parseInt(e.target.value) || 1), maxCantidad);
                                    const nuevaSeleccion = new Map(productosSeleccionadosCajaMixta);
                                    nuevaSeleccion.set(producto.id_producto, {
                                      seleccionado: true,
                                      cantidad: nuevaCantidad,
                                      maxCantidad: maxCantidad
                                    });
                                    setProductosSeleccionadosCajaMixta(nuevaSeleccion);
                                  }}
                                  style={{
                                    width: '80px',
                                    padding: '6px 8px',
                                    border: `1px solid ${isDarkMode ? '#475569' : '#d1d5db'}`,
                                    borderRadius: '6px',
                                    background: isDarkMode ? '#1e293b' : 'white',
                                    color: isDarkMode ? '#e2e8f0' : '#1f2937',
                                    fontSize: '0.875rem',
                                    fontWeight: '600'
                                  }}
                                />
                                <span style={{ 
                                  fontSize: '0.75rem', 
                                  color: isDarkMode ? '#64748b' : '#94a3b8'
                                }}>
                                  / {maxCantidad} disponibles
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div style={{ 
                  marginTop: '1.5rem', 
                  padding: '12px', 
                  background: isDarkMode ? '#064e3b' : '#f0fdf4', 
                  borderRadius: '8px',
                  fontSize: '0.85rem',
                  color: isDarkMode ? '#6ee7b7' : '#166534'
                }}>
                  💡 Selecciona uno o más productos. Puedes ajustar las cantidades antes de agregar.
                </div>
              </div>

              <div className="modal-footer" style={{ 
                display: 'flex', 
                justifyContent: 'flex-end', 
                gap: '12px',
                padding: '1rem 1.5rem',
                borderTop: `1px solid ${isDarkMode ? '#374151' : '#e5e7eb'}`
              }}>
                <Button
                  onClick={() => {
                    setShowModalCajaMixtaSalida(false);
                    setCajaMixtaData(null);
                    setProductosSeleccionadosCajaMixta(new Map());
                  }}
                  variant="secondary"
                >
                  Cancelar
                </Button>
                <Button
                  onClick={() => {
                    // Agregar solo los productos seleccionados a la lista temporal
                    const productosAAgregar = cajaMixtaData.productos.filter(p => {
                      const seleccion = productosSeleccionadosCajaMixta.get(p.id_producto);
                      return seleccion?.seleccionado && seleccion.cantidad > 0;
                    });

                    if (productosAAgregar.length === 0) {
                      setError('Selecciona al menos un producto para agregar');
                      setTimeout(() => setError(null), 3000);
                      return;
                    }

                    const nuevosItems: MovementItem[] = productosAAgregar.map((producto, index) => {
                      const seleccion = productosSeleccionadosCajaMixta.get(producto.id_producto);
                      return {
                        id: Date.now() + index,
                        sku: producto.sku,
                        ean: producto.ean,
                        descripcion: producto.descripcion,
                        marca: undefined,
                        modelo: undefined,
                        cantidad: seleccion?.cantidad ?? producto.cantidad,
                        ubicacion_id: cajaMixtaData.caja.id_ubicacion,
                        ubicacion_nombre: cajaMixtaData.caja.ubicacion_nombre,
                        caja_codigo: cajaMixtaData.caja.codigo_caja,
                        caja_id: cajaMixtaData.caja.id_caja,
                        tipo_stock: 'general',
                        stock_actual: producto.cantidad,
                        disponibilidad_futura: producto.cantidad - (seleccion?.cantidad ?? producto.cantidad),
                        id_producto: producto.id_producto
                      };
                    });

                    setTempItems([...tempItems, ...nuevosItems]);
                    
                    // Mostrar modal no bloqueante con información
                    setInfoCajaData({
                      codigo_caja: cajaMixtaData.caja.codigo_caja,
                      productos: productosAAgregar
                    });
                    setShowInfoCaja(true);

                    setSuccess(`✅ ${productosAAgregar.length} producto(s) agregado(s) de la caja ${cajaMixtaData.caja.codigo_caja}. Puedes editar las cantidades en la lista.`);
                    setTimeout(() => setSuccess(null), 4000);

                    // Cerrar modal
                    setShowModalCajaMixtaSalida(false);
                    setCajaMixtaData(null);
                    setProductosSeleccionadosCajaMixta(new Map());
                  }}
                  variant="primary"
                >
                  Agregar Productos Seleccionados
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Modal no bloqueante de información de caja (salida_full/consigna) */}
        {showInfoCaja && infoCajaData && (
          <div 
            style={{
              position: 'fixed',
              top: '20px',
              right: '20px',
              maxWidth: '400px',
              backgroundColor: isDarkMode ? '#1e293b' : 'white',
              border: `2px solid ${isDarkMode ? '#475569' : '#e5e7eb'}`,
              borderRadius: '12px',
              padding: '20px',
              boxShadow: '0 10px 40px rgba(0, 0, 0, 0.2)',
              zIndex: 1000,
              animation: 'slideInRight 0.3s ease-out'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ 
                fontSize: '1rem', 
                fontWeight: '600', 
                color: isDarkMode ? '#e2e8f0' : '#1f2937',
                margin: 0
              }}>
                📦 Caja {infoCajaData.codigo_caja}
              </h3>
              <button
                onClick={() => {
                  setShowInfoCaja(false);
                  setInfoCajaData(null);
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: isDarkMode ? '#94a3b8' : '#64748b',
                  fontSize: '1.25rem',
                  cursor: 'pointer',
                  padding: '4px 8px',
                  borderRadius: '4px',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = isDarkMode ? '#334155' : '#f3f4f6';
                  e.currentTarget.style.color = isDarkMode ? '#e2e8f0' : '#1f2937';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = isDarkMode ? '#94a3b8' : '#64748b';
                }}
              >
                ✕
              </button>
            </div>
            
            <div style={{ marginBottom: '12px', fontSize: '0.875rem', color: isDarkMode ? '#94a3b8' : '#64748b' }}>
              Productos en la caja ({infoCajaData.productos.length}):
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '300px', overflowY: 'auto' }}>
              {infoCajaData.productos.map((producto, index) => (
                <div
                  key={index}
                  style={{
                    padding: '12px',
                    background: isDarkMode ? '#334155' : '#f9fafb',
                    border: `1px solid ${isDarkMode ? '#475569' : '#e5e7eb'}`,
                    borderRadius: '8px'
                  }}
                >
                  <div style={{ fontSize: '0.875rem', fontWeight: '600', color: isDarkMode ? '#e2e8f0' : '#1f2937', marginBottom: '4px' }}>
                    {producto.sku}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: isDarkMode ? '#94a3b8' : '#64748b', marginBottom: '4px' }}>
                    {producto.descripcion}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#059669', fontWeight: '600' }}>
                    Cantidad: {producto.cantidad} unidades
                  </div>
                </div>
              ))}
            </div>
            
            <div style={{ marginTop: '12px', padding: '8px', background: isDarkMode ? '#064e3b' : '#f0fdf4', borderRadius: '6px', fontSize: '0.75rem', color: isDarkMode ? '#6ee7b7' : '#166534' }}>
              💡 Puedes editar las cantidades en la lista temporal
            </div>
          </div>
        )}

        {/* Modal de Configuración del Reporte */}
        {showReportConfigModal && (
          <div className="modal-overlay" onClick={handleCloseReportConfig}>
            <div 
              className="modal-content" 
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: '600px',
                backgroundColor: isDarkMode ? 'var(--color-bg-secondary)' : 'var(--color-bg-primary)',
                color: isDarkMode ? 'var(--color-text-primary)' : 'var(--color-text-primary)'
              }}
            >
              <div className="modal-header">
                <h2 style={{ color: isDarkMode ? 'var(--color-text-primary)' : 'var(--color-text-primary)' }}>
                  ⚙️ Configurar Reporte de Movimientos
                </h2>
                <button 
                  className="modal-close" 
                  onClick={handleCloseReportConfig}
                  style={{
                    backgroundColor: isDarkMode ? '#374151' : '#f3f4f6',
                    color: isDarkMode ? '#f3f4f6' : '#1f2937'
                  }}
                >
                  ✕
                </button>
              </div>

              <div className="modal-body" style={{ padding: '1.5rem' }}>
                {/* Tipos de Movimientos a Incluir */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <h3 style={{ 
                    fontSize: '1rem', 
                    fontWeight: '600', 
                    marginBottom: '1rem',
                    color: isDarkMode ? 'var(--color-text-primary)' : 'var(--color-text-primary)'
                  }}>
                    Tipos de Movimientos a Incluir
                  </h3>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <label style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: '0.5rem',
                      cursor: 'pointer',
                      padding: '0.5rem',
                      backgroundColor: isDarkMode ? '#374151' : '#f9fafb',
                      borderRadius: '6px'
                    }}>
                      <input
                        type="checkbox"
                        checked={reportIncluirExternos}
                        onChange={(e) => setReportIncluirExternos(e.target.checked)}
                        style={{ cursor: 'pointer', width: '18px', height: '18px' }}
                      />
                      <span style={{ fontWeight: '500' }}>Movimientos Externos</span>
                      <span style={{ fontSize: '0.875rem', color: isDarkMode ? '#9ca3af' : '#6b7280' }}>
                        (Ventas, Ingresos, Salidas Full, Devoluciones, Consignas)
                      </span>
                    </label>

                    <label style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: '0.5rem',
                      cursor: 'pointer',
                      padding: '0.5rem',
                      backgroundColor: isDarkMode ? '#374151' : '#f9fafb',
                      borderRadius: '6px'
                    }}>
                      <input
                        type="checkbox"
                        checked={reportIncluirInternos}
                        onChange={(e) => setReportIncluirInternos(e.target.checked)}
                        style={{ cursor: 'pointer', width: '18px', height: '18px' }}
                      />
                      <span style={{ fontWeight: '500' }}>Movimientos Internos</span>
                      <span style={{ fontSize: '0.875rem', color: isDarkMode ? '#9ca3af' : '#6b7280' }}>
                        (Traslados entre bodegas)
                      </span>
                    </label>

                    <label style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: '0.5rem',
                      cursor: 'pointer',
                      padding: '0.5rem',
                      backgroundColor: isDarkMode ? '#374151' : '#f9fafb',
                      borderRadius: '6px'
                    }}>
                      <input
                        type="checkbox"
                        checked={reportIncluirAjustes}
                        onChange={(e) => setReportIncluirAjustes(e.target.checked)}
                        style={{ cursor: 'pointer', width: '18px', height: '18px' }}
                      />
                      <span style={{ fontWeight: '500' }}>Ajustes</span>
                      <span style={{ fontSize: '0.875rem', color: isDarkMode ? '#9ca3af' : '#6b7280' }}>
                        (Liberar productos, meter productos, etc.)
                      </span>
                    </label>
                  </div>
                </div>

                {/* Filtros por Fecha */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <h3 style={{ 
                    fontSize: '1rem', 
                    fontWeight: '600', 
                    marginBottom: '1rem',
                    color: isDarkMode ? 'var(--color-text-primary)' : 'var(--color-text-primary)'
                  }}>
                    Rango de Fechas (Opcional)
                  </h3>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div>
                      <label style={{ 
                        display: 'block', 
                        marginBottom: '0.5rem',
                        fontSize: '0.875rem',
                        fontWeight: '500',
                        color: isDarkMode ? '#d1d5db' : '#4b5563'
                      }}>
                        Desde
                      </label>
                      <input
                        type="date"
                        value={reportFechaInicio}
                        onChange={(e) => setReportFechaInicio(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.5rem',
                          borderRadius: '6px',
                          border: isDarkMode ? '1px solid #4b5563' : '1px solid #d1d5db',
                          backgroundColor: isDarkMode ? '#1f2937' : '#ffffff',
                          color: isDarkMode ? '#f3f4f6' : '#1f2937'
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ 
                        display: 'block', 
                        marginBottom: '0.5rem',
                        fontSize: '0.875rem',
                        fontWeight: '500',
                        color: isDarkMode ? '#d1d5db' : '#4b5563'
                      }}>
                        Hasta
                      </label>
                      <input
                        type="date"
                        value={reportFechaFin}
                        onChange={(e) => setReportFechaFin(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.5rem',
                          borderRadius: '6px',
                          border: isDarkMode ? '1px solid #4b5563' : '1px solid #d1d5db',
                          backgroundColor: isDarkMode ? '#1f2937' : '#ffffff',
                          color: isDarkMode ? '#f3f4f6' : '#1f2937'
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Filtro por Número de Envío Full */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <h3 style={{ 
                    fontSize: '1rem', 
                    fontWeight: '600', 
                    marginBottom: '1rem',
                    color: isDarkMode ? 'var(--color-text-primary)' : 'var(--color-text-primary)'
                  }}>
                    Filtro por Envío Full (Opcional)
                  </h3>
                  
                  <input
                    type="text"
                    placeholder="Ej: FBA12345678"
                    value={reportNumeroEnvioFull}
                    onChange={(e) => setReportNumeroEnvioFull(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      borderRadius: '6px',
                      border: isDarkMode ? '1px solid #4b5563' : '1px solid #d1d5db',
                      backgroundColor: isDarkMode ? '#1f2937' : '#ffffff',
                      color: isDarkMode ? '#f3f4f6' : '#1f2937'
                    }}
                  />
                  <p style={{ 
                    fontSize: '0.75rem', 
                    color: isDarkMode ? '#9ca3af' : '#6b7280',
                    marginTop: '0.25rem'
                  }}>
                    Filtra solo movimientos de salida Full con este número de envío
                  </p>
                </div>

                {/* Botones de Acción */}
                <div style={{ 
                  display: 'flex', 
                  gap: '1rem', 
                  justifyContent: 'flex-end',
                  paddingTop: '1rem',
                  borderTop: isDarkMode ? '1px solid #374151' : '1px solid #e5e7eb'
                }}>
                  <button
                    onClick={handleCloseReportConfig}
                    style={{
                      padding: '0.5rem 1rem',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: isDarkMode ? '#374151' : '#f3f4f6',
                      color: isDarkMode ? '#f3f4f6' : '#1f2937',
                      fontWeight: '500',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleGenerateReport}
                    disabled={!reportIncluirExternos && !reportIncluirInternos && !reportIncluirAjustes}
                    style={{
                      padding: '0.5rem 1.5rem',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: (!reportIncluirExternos && !reportIncluirInternos && !reportIncluirAjustes) 
                        ? (isDarkMode ? '#4b5563' : '#d1d5db')
                        : (isDarkMode ? '#10b981' : '#059669'),
                      color: '#fff',
                      fontWeight: '500',
                      cursor: (!reportIncluirExternos && !reportIncluirInternos && !reportIncluirAjustes) ? 'not-allowed' : 'pointer',
                      opacity: (!reportIncluirExternos && !reportIncluirInternos && !reportIncluirAjustes) ? 0.6 : 1,
                      transition: 'all 0.2s ease'
                    }}
                  >
                    📊 Generar Reporte
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Aprobación Masiva */}
      <BulkApprovalModal
        isOpen={showBulkApprovalModal}
        onClose={() => setShowBulkApprovalModal(false)}
        onSuccess={loadMovements}
        userId={authenticatedUser?.id || ''}
      />

      {/* Modal de Importación Masiva */}
      <BulkImportModal
        isOpen={showBulkImportModal}
        onClose={() => setShowBulkImportModal(false)}
        onSuccess={loadMovements}
        tipoMovimiento={tipoMovimiento}
      />
    </div>
  );
}

