import { useEffect, useRef, useState, type CSSProperties } from 'react';
import apiClient from '../../api/client';
import DataTable, { type DataTableColumn } from '../../components/DataTable';
import AdminLoading from '../../components/AdminLoading';

import { useToast } from '../../components/Toast';

import { useAuth } from '../../hooks/useAuth';
import { normalizarRol } from '../../utils/roles';
import { useEscape } from '../../hooks/useEscape';
import TrazabilidadModal from '../../components/TrazabilidadModal';
import logoImg from '../../assets/img/logo-burguersoft.png';
import { imprimirEnPagina } from '../../utils/imprimirEnPagina';
import ArqueoCaja from '../../components/ArqueoCaja';
import MotivoModal from '../../components/MotivoModal';
import ComprobanteImagen from '../../components/ComprobanteImagen';
import ComprobanteModal from '../../components/ComprobanteModal';
import { mensajeDeError } from '../../types/Trazabilidad';
import SelectOscuro from '../../components/SelectOscuro';
import { nuevaClaveIdempotencia } from '../../utils/idempotencia';
import { validarCamposVisibles } from '../../utils/validarCampos';
import { METODOS_MOSTRADOR, esPagoElectronico } from '../../utils/pagos';
import Boton from '../../components/Boton';
import { Check as CheckIcon, ClipboardCheck as ClipboardCheckIcon, X as XIcon } from 'lucide-react';

const separarNotasPedido = (notas: string) =>
  notas.split(' | ').map((bloque) => {
    const i = bloque.indexOf(': ');
    if (i === -1) return { producto: '', detalles: [bloque.trim()] };
    return {
      producto: bloque.slice(0, i).trim(),
      detalles: bloque.slice(i + 2).split(', ').map((s) => s.trim()).filter(Boolean),
    };
  });

const MOTIVO_DEVOLUCION_DEFECTO =
  'El comprobante no coincide con el valor del pedido. Por favor sube uno nuevo.';

interface DetalleVenta {
  id: number;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
  producto?: { id?: number; nombre?: string };
}

interface PromocionVenta {
  id: number;
  nombre: string;
}

interface Venta {
  id: number;
  fecha: string;
  valor_total: number;
  metodo_pago: string;
  estado: string;
  tipo_entrega: string;
  usuario_id: number;
  cliente_nombre?: string | null;
  telefono_contacto?: string | null;
  recibe_nombre?: string | null;
  recibe_telefono?: string | null;
  mesa?: number | null;
  notas?: string | null;
  direccion?: string | null;
  barrio?: string | null;
  referencia?: string | null;
  programado_para?: string | null;
  fecha_programada?: string | null;
  usuario?: {
    nombre: string;
    apellido: string;
    rol_id?: number | null; 
    correo?: string | null;
    email?: string | null;
    telefono?: string | null;
    phone?: string | null;
    Tdocumento?: string | null;
    Ndocumento?: string | null;
  };
  detalles: DetalleVenta[];
  promociones: PromocionVenta[];
  tiene_comprobante?: boolean;
  comprobante_estado?: string | null;
  comprobante_motivo?: string | null;
  comprobante_datos?: {
    es_comprobante?: boolean;
    valor?: number | null;
    moneda?: string | null;
    fecha?: string | null;
    referencia?: string | null;
    entidad?: string | null;
    estado_transaccion?: string | null;
    valor_coincide?: boolean | null;
    observaciones?: string | null;
  } | null;
  comprobante_valor?: number | null;
  comprobante_coincide?: boolean | null;
  comprobante_subido_en?: string | null;
  comprobante_revisado_en?: string | null;
}

interface Producto {
  id: number;
  nombre: string;
  valor: number;
}

interface Promocion {
  id: number;
  nombre: string;
  precio: number;
  estado?: string;
}

const METODOS = METODOS_MOSTRADOR;
const TIPOS_ENTREGA = ['Domicilio', 'Recoger', 'Consumir'];
const ESTADOS = ['Registrado', 'Recepcionado', 'En preparación', 'Preparado', 'Servido', 'Pendiente de pago', 'Pagado', 'Cancelado', 'Reembolsada', 'Rechazada'];

const requiereComprobante = (v: Venta): boolean => esPagoElectronico(v.metodo_pago);

const claseEstado = (estado?: string | null) => {
  const e = (estado ?? '').trim();
  if (e === 'Pagado') return 'badge-success';
  if (e === 'Pendiente de pago') return 'badge-warning';
  if (e === 'Cancelado' || e === 'Reembolsada' || e === 'Rechazada') return 'badge-danger';
  return 'badge-info';
};

const toArray = <T,>(v: unknown): T[] =>
  Array.isArray(v) ? (v as T[]) : ((v as { data?: unknown })?.data as T[] ?? []);

const normalizar = (s: unknown) =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const fechaLocal = (fecha?: string | null) =>
  fecha ? new Date(fecha).toLocaleDateString('en-CA') : '';


function FiltroDesplegableVentas({ value, onChange, opciones }: {
  value: string;
  onChange: (value: string) => void;
  opciones: { value: string; label: string }[];
}) {
  const [, setModoOscuro] = useState(() => document.body.classList.contains('dark-mode'));
  const [abierto, setAbierto] = useState(false);
  const [filtro, setFiltro] = useState('');
  const contenedorRef = useRef<HTMLDivElement>(null);
  const opcionesFiltradas = opciones.filter((opcion) =>
    opcion.label.toLowerCase().includes(filtro.toLowerCase().trim()),
  );

  useEffect(() => {
    const observer = new MutationObserver(() => setModoOscuro(document.body.classList.contains('dark-mode')));
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!abierto) return;
    const cerrarFuera = (event: MouseEvent) => {
      if (!contenedorRef.current?.contains(event.target as Node)) setAbierto(false);
    };
    const cerrarEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAbierto(false);
    };
    document.addEventListener('mousedown', cerrarFuera);
    document.addEventListener('keydown', cerrarEscape);
    return () => {
      document.removeEventListener('mousedown', cerrarFuera);
      document.removeEventListener('keydown', cerrarEscape);
    };
  }, [abierto]);

const seleccionada = opciones.find((opcion) => opcion.value === value);
  return (
    <div className="ventas-filter-dropdown" ref={contenedorRef}>
      <button
        type="button"
        className="ventas-filter-dropdown-trigger"
        aria-haspopup="listbox"
        aria-expanded={abierto}
        onClick={() => { setFiltro(''); setAbierto(!abierto); }}
      >
        <span>{seleccionada?.label ?? ''}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M2 4l4 4 4-4" />
        </svg>
      </button>
      {abierto && (
        <ul className="ventas-filter-dropdown-options" role="listbox">
          <li style={{ padding: '4px 6px 8px', position: 'sticky', top: 0, background: 'var(--surface)', zIndex: 1 }}>
            <input
              type="text"
              value={filtro}
              onChange={(event) => setFiltro(event.target.value)}
              placeholder="Buscar..."
              aria-label="Buscar opción"
              autoComplete="off"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '8px 10px',
                fontSize: 14,
                color: 'var(--text-900)',
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                outline: 'none',
              }}
             maxLength={100}/>
          </li>
          {opcionesFiltradas.map((opcion) => (
            <li
              key={opcion.value}
              className={`ventas-filter-dropdown-option${opcion.value === value ? ' selected' : ''}`}
              role="option"
              aria-selected={opcion.value === value}
              tabIndex={0}
              onClick={() => { onChange(opcion.value); setAbierto(false); }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onChange(opcion.value);
                  setAbierto(false);
                }
              }}
            >
              {opcion.label}
            </li>
          ))}
          {opcionesFiltradas.length === 0 && (
            <li style={{ padding: '10px 12px', borderTop: '1px solid var(--brand)', fontSize: 13, color: 'var(--text-400)' }}>No se encontraron opciones</li>
          )}
        </ul>
      )}
    </div>
  );
}

function SelectorFechaVentas({ value, onChange, min, max }: {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
}) {
  const [, setModoOscuro] = useState(() => document.body.classList.contains('dark-mode'));
  const [abierto, setAbierto] = useState(false);
  const fechaInicial = value ? new Date(`${value}T00:00:00`) : new Date();
  const [mesVisible, setMesVisible] = useState(() => new Date(fechaInicial.getFullYear(), fechaInicial.getMonth(), 1));
  const contenedorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new MutationObserver(() => setModoOscuro(document.body.classList.contains('dark-mode')));
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!abierto) return;
    const cerrarFuera = (event: MouseEvent) => {
      if (!contenedorRef.current?.contains(event.target as Node)) setAbierto(false);
    };
    const cerrarEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAbierto(false);
    };
    document.addEventListener('mousedown', cerrarFuera);
    document.addEventListener('keydown', cerrarEscape);
    return () => {
      document.removeEventListener('mousedown', cerrarFuera);
      document.removeEventListener('keydown', cerrarEscape);
    };
  }, [abierto]);

const anio = mesVisible.getFullYear();
  const mes = mesVisible.getMonth();
  const diasEnMes = new Date(anio, mes + 1, 0).getDate();
  const primerDia = (new Date(anio, mes, 1).getDay() + 6) % 7;
  const tituloMes = mesVisible.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
  const indiceMes = anio * 12 + mes;
  const mesMinimo = min ? Number(min.slice(0, 4)) * 12 + Number(min.slice(5, 7)) - 1 : -Infinity;
  const mesMaximo = max ? Number(max.slice(0, 4)) * 12 + Number(max.slice(5, 7)) - 1 : Infinity;
  const textoFecha = value ? new Date(`${value}T00:00:00`).toLocaleDateString('es-CO') : 'dd/mm/aaaa';

  return (
    <div className="compras-date-picker ventas-date-picker" ref={contenedorRef}>
      <button
        type="button"
        className="compras-date-trigger ventas-date-trigger"
        aria-haspopup="dialog"
        aria-expanded={abierto}
        onClick={() => {
          if (!abierto) {
            const fecha = value ? new Date(`${value}T00:00:00`) : new Date();
            setMesVisible(new Date(fecha.getFullYear(), fecha.getMonth(), 1));
          }
          setAbierto(!abierto);
        }}
      >
        <span>{textoFecha}</span>
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M16 3v4M8 3v4M3 10h18" />
        </svg>
      </button>
      {abierto && (
        <div className="compras-calendar" role="dialog" aria-label="Elegir fecha">
          <div className="compras-calendar-header">
            <button type="button" aria-label="Mes anterior" data-tooltip="Mes anterior" disabled={indiceMes <= mesMinimo} onClick={() => setMesVisible(new Date(anio, mes - 1, 1))}>‹</button>
            <strong>{tituloMes}</strong>
            <button type="button" aria-label="Mes siguiente" data-tooltip="Mes siguiente" disabled={indiceMes >= mesMaximo} onClick={() => setMesVisible(new Date(anio, mes + 1, 1))}>›</button>
          </div>
          <div className="compras-calendar-grid compras-calendar-weekdays" aria-hidden="true">
            {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((dia) => <span key={dia}>{dia}</span>)}
          </div>
          <div className="compras-calendar-grid">
            {Array.from({ length: primerDia }, (_, index) => <span key={`vacio-${index}`} />)}
            {Array.from({ length: diasEnMes }, (_, index) => {
              const dia = index + 1;
              const fecha = `${anio}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
              const deshabilitada = (!!min && fecha < min) || (!!max && fecha > max);
              return (
                <button
                  type="button"
                  key={fecha}
                  className={value === fecha ? 'selected' : ''}
                  disabled={deshabilitada}
                  aria-pressed={value === fecha}
                  onClick={() => { onChange(fecha); setAbierto(false); }}
                >
                  {dia}
                </button>
              );
            })}
          </div>
          <div className="compras-calendar-footer">
            <Boton variante="eliminar" type="button" onClick={() => { onChange(''); setAbierto(false); }}>Borrar</Boton>
            <Boton variante="hoy"
              type="button"
              onClick={() => {
                const hoy = new Date();
                const fecha = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
                if ((!min || fecha >= min) && (!max || fecha <= max)) onChange(fecha);
                setAbierto(false);
              }}
            >Hoy</Boton>
          </div>
        </div>
      )}
    </div>
  );
}

const fmtDia = (f?: string | null) =>
  f ? new Date(f).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const fmtHora = (f?: string | null) =>
  f ? new Date(f).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }) : '';

export default function VentasAdmin() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const alertar = (m: any) => showToast(String(m), true);
   const esAdmin = normalizarRol(user?.role) === 'admin';
  const esMesero = normalizarRol(user?.role) === 'mesero';
  const puedeSubirComprobante = (v: Venta) =>
    esAdmin || Number(v.usuario_id) === Number(user?.id);
  const esEfectivo = (v: Venta) => (v.metodo_pago || '').toLowerCase() === 'efectivo';

  
  const [items, setItems] = useState<Venta[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [promociones, setPromociones] = useState<Promocion[]>([]);
  
  const [q, setQ] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroMetodo, setFiltroMetodo] = useState('');
  const [filtroEntrega, setFiltroEntrega] = useState('');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [cambioMotivo, setCambioMotivo] = useState<{ id: number; estado: string } | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [metodoPago, setMetodoPago] = useState('Efectivo');
  const [tipoEntrega, setTipoEntrega] = useState(esMesero ? 'Consumir' : 'Domicilio');
  const [clienteNombre, setClienteNombre] = useState('');
  const [mesa, setMesa] = useState('');
  const [notas, setNotas] = useState('');
  const [intentado, setIntentado] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (tipoEntrega === 'Domicilio' && metodoPago === 'Efectivo') {
      setMetodoPago('Nequi');
    }
  }, [tipoEntrega, metodoPago]);
  const claveIdempotencia = useRef(nuevaClaveIdempotencia());
  const [productoId, setProductoId] = useState<number>(0);
  const [cantidad, setCantidad] = useState('1');
  const [carrito, setCarrito] = useState<{ producto_id: number; cantidad: number }[]>([]);
  const [promocionId, setPromocionId] = useState<number>(0);
  const [cantidadCombo, setCantidadCombo] = useState('1');
  const [combos, setCombos] = useState<{ promocion_id: number; cantidad: number }[]>([]);
  const [historialId, setHistorialId] = useState<number | null>(null);
  const [detalleId, setDetalleId] = useState<number | null>(null);
  const [cargandoFactura, setCargandoFactura] = useState(false);
  const [cargandoVentas, setCargandoVentas] = useState(true);
  const [cierreAbierto, setCierreAbierto] = useState(false);
  const [cierreDesde, setCierreDesde] = useState('');
  const [cierreHasta, setCierreHasta] = useState('');
  const [comprobanteARechazar, setComprobanteARechazar] = useState<Venta | null>(null);
  const [comprobanteASubir, setComprobanteASubir] = useState<Venta | null>(null);
  const [procesandoComprobante, setProcesandoComprobante] = useState(false);
  const [versionComprobante, setVersionComprobante] = useState(0);

const load = async () => {
  try {
    void Promise.all([apiClient.get('/productos'), apiClient.get('/promociones')])
      .then(([r2, r3]) => {
        setProductos(toArray<Producto>(r2.data));
        setPromociones(toArray<Promocion>(r3.data));
      })
      .catch(() => {
        setProductos([]);
        setPromociones([]);
      });

    try {
      const { data } = await apiClient.get('/ventas', { params: { per_page: 500 } });
      let lista: Venta[] = Array.isArray(data) ? data : data?.data ?? [];
      const ultima = Number(data?.last_page ?? 1);
      if (!Array.isArray(data) && Number.isFinite(ultima) && ultima > 1) {
        const vistas = new Set(lista.map((v) => v?.id));
        for (let p = 2; p <= ultima; p++) {
          const { data: resp } = await apiClient.get('/ventas', { params: { page: p, per_page: 500 } });
          const pagina: Venta[] = Array.isArray(resp) ? resp : resp?.data ?? [];
          if (pagina.length === 0) break;
          for (const v of pagina) {
            if (!vistas.has(v?.id)) {
              vistas.add(v?.id);
              lista.push(v);
            }
          }
        }
      }
      setItems(lista);
    } catch {
      setItems([]);
    }
  } finally {
    setCargandoVentas(false);
  }
};

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (detalleId === null) return;
    let vigente = true;
    apiClient
      .get<Venta>(`/ventas/${detalleId}`)
      .then(({ data }) => {
        if (!vigente || !data?.id) return;
        setItems((prev) => prev.map((v) => (v.id === data.id ? { ...v, ...data } : v)));
      })
      .catch(() => {
      });
    return () => {
      vigente = false;
    };
  }, [detalleId]);

  const nombreCliente = (v: Venta) =>
    v?.cliente_nombre || (v?.usuario ? `${v.usuario.nombre} ${v.usuario.apellido}`.trim() : '');

  const usuarioEsCliente = (v?: Venta | null) => Number(v?.usuario?.rol_id) === 2;

  const correoCliente = (v?: Venta | null) =>
    usuarioEsCliente(v) ? v?.usuario?.correo || v?.usuario?.email || '' : '';

  const telefonoCliente = (v?: Venta | null) =>
    v?.telefono_contacto ||
    (usuarioEsCliente(v) ? v?.usuario?.telefono || v?.usuario?.phone || '' : '') ||
    v?.recibe_telefono ||
    '';

  const documentoCliente = (v?: Venta | null) => {
    const numero = usuarioEsCliente(v) ? v?.usuario?.Ndocumento : null;
    if (!numero) return '';
    return [v?.usuario?.Tdocumento, numero].filter(Boolean).join(' ');
  };

  const esEnLocal = (v: Venta) => {
    const t = normalizar(v?.tipo_entrega).trim();
    return t.includes('consum') || t.includes('restaurante') || t.includes('local') || t.includes('mesa');
  };

  const esParaRecoger = (v: Venta) => {
    const t = normalizar(v?.tipo_entrega).trim();
    return !esEnLocal(v) && (t.includes('recog') || t.includes('llevar'));
  };

  const esADomicilio = (v: Venta) => {
    const t = normalizar(v?.tipo_entrega).trim();
    return !esEnLocal(v) && !esParaRecoger(v) && (t.includes('domicilio') || !!v?.direccion);
  };

  const etiquetaEntrega = (tipo?: string | null) => {
    const t = normalizar(tipo).trim();
    if (t.includes('consum') || t.includes('restaurante') || t.includes('local') || t.includes('mesa')) return 'En el local';
    if (t.includes('recog') || t.includes('llevar')) return 'Para recoger';
    if (t.includes('domicilio')) return 'Domicilio';
    return tipo || '—';
  };

  const telefonoDeContacto = (v: Venta) =>
    v?.recibe_telefono || telefonoCliente(v) || '';

  const textoProgramado = (v: Venta) => {
    const f = v?.programado_para || v?.fecha_programada;
    if (!f) return 'Lo antes posible';
    return /^\d{4}-\d{2}-\d{2}$/.test(f) ? fmtDia(f) : `${fmtDia(f)} · ${fmtHora(f)}`;
  };

  const textoBusqueda = normalizar(q).trim();

  const NO_VENDIDOS = ['Cancelado', 'Reembolsada', 'Rechazada'];

  const filtered = (items ?? []).filter((v) => {
    if (textoBusqueda) {
      const haystack = normalizar(
        [
          v?.id,
          nombreCliente(v),
          ...(v?.detalles ?? []).map((d) => d?.producto?.nombre),
          ...(v?.promociones ?? []).map((p) => p?.nombre),
        ].join(' ')
      );
      if (!haystack.includes(textoBusqueda)) return false;
    }

    if (filtroEstado && v?.estado !== filtroEstado) return false;
    if (filtroMetodo && v?.metodo_pago !== filtroMetodo) return false;
    if (filtroEntrega && v?.tipo_entrega !== filtroEntrega) return false;

    const fechaVenta = fechaLocal(v?.fecha);
    if (fechaDesde && fechaVenta < fechaDesde) return false;
    if (fechaHasta && fechaVenta > fechaHasta) return false;

    return true;
  });

  const hayFiltros = Boolean(
    q || filtroEstado || filtroMetodo || filtroEntrega || fechaDesde || fechaHasta
  );

  const limpiarFiltros = () => {
    setQ('');
    setFiltroEstado('');
    setFiltroMetodo('');
    setFiltroEntrega('');
    setFechaDesde('');
    setFechaHasta('');
  };

  const totalFiltrado = filtered
    .filter((v) => (filtroEstado ? true : v?.estado === 'Pagado'))
    .reduce((a, v) => a + (Number(v?.valor_total) || 0), 0);

  const sinNada = carrito.length === 0 && combos.length === 0;
  const rojoProducto: CSSProperties | undefined =
    intentado && sinNada
      ? { borderColor: 'var(--danger)', boxShadow: '0 0 0 3px rgba(192, 57, 43, 0.12)' }
      : undefined;

  const save = async () => {
    if (guardando) return;
    setIntentado(true);
    if (!validarCamposVisibles()) return;
    if (sinNada) {
      alertar('Agrega al menos un producto o combo antes de guardar la venta.');
      return;
    }
    if (!metodoPago) {
      alertar('Elige el método de pago.');
      return;
    }
    if (!tipoEntrega) {
      alertar('Elige el tipo de entrega.');
      return;
    }
    if (tipoEntrega === 'Consumir') {
      const numeroMesa = Number(mesa);
      if (!Number.isInteger(numeroMesa) || numeroMesa < 1 || numeroMesa > 99) {
        alertar('Elige una mesa válida (entre 1 y 99).');
        return;
      }
    }
    const clienteLimpio = clienteNombre.trim();
    if (clienteLimpio && (clienteLimpio.length < 2 || clienteLimpio.length > 150 || /[<>]/.test(clienteLimpio))) {
      alertar('Escribe un nombre de cliente válido (entre 2 y 150 caracteres).');
      return;
    }
    if (notas.trim().length > 255) {
      alertar('Las notas no pueden superar los 255 caracteres.');
      return;
    }
    const body = {
      carrito,
      combos: combos.length ? combos : undefined,
      metodo_pago: metodoPago,
      tipo_entrega: tipoEntrega,
      cliente_nombre: clienteLimpio || undefined,
      mesa: tipoEntrega === 'Consumir' ? Number(mesa) : undefined,
      notas: notas.trim() || undefined,
    };
    setGuardando(true);
    try {
      await apiClient.post('/ventas', body, {
        headers: { 'Idempotency-Key': claveIdempotencia.current },
      });
      claveIdempotencia.current = nuevaClaveIdempotencia();
      cerrarFormulario();
      load();
    } catch (e) {
      const d = (e as any)?.response?.data;
      const msg = d?.error || d?.message || (Object.values(d?.errors ?? {}) as string[][])[0]?.[0];
      alertar(msg || 'No se pudo registrar la venta. Revisa los datos.');
    } finally {
      setGuardando(false);
    }
  };

  const cerrarFormulario = () => {
    setIntentado(false);
    setShowForm(false);
    setCarrito([]);
    setCombos([]);
    setProductoId(0);
    setCantidad('1');
    setPromocionId(0);
    setCantidadCombo('1');
    setClienteNombre('');
    setMesa('');
    setNotas('');
  };

  const buscarProducto = (id: number) => (productos ?? []).find((p) => p?.id === id);

  const agregarAlCarrito = () => {
    if (!productoId) return;
    const cant = Math.min(999, Math.max(1, Math.floor(Number(cantidad) || 1)));

    setCarrito((prev) => {
      const existente = prev.findIndex((l) => l.producto_id === productoId);

      if (existente >= 0) {
        const copia = [...prev];
        copia[existente] = { ...copia[existente], cantidad: copia[existente].cantidad + cant };
        return copia;
      }

      return [...prev, { producto_id: productoId, cantidad: cant }];
    });

    setProductoId(0);
    setCantidad('1');
  };

  const quitarDelCarrito = (id: number) =>
    setCarrito((prev) => prev.filter((l) => l.producto_id !== id));

  const buscarPromocion = (id: number) => (promociones ?? []).find((p) => p?.id === id);

  const agregarCombo = () => {
    if (!promocionId) return;
    const cant = Math.min(999, Math.max(1, Math.floor(Number(cantidadCombo) || 1)));

    setCombos((prev) => {
      const existente = prev.findIndex((c) => c.promocion_id === promocionId);

      if (existente >= 0) {
        const copia = [...prev];
        copia[existente] = { ...copia[existente], cantidad: copia[existente].cantidad + cant };
        return copia;
      }

      return [...prev, { promocion_id: promocionId, cantidad: cant }];
    });

    setPromocionId(0);
    setCantidadCombo('1');
  };

  const quitarCombo = (id: number) =>
    setCombos((prev) => prev.filter((c) => c.promocion_id !== id));

  const totalProductos = carrito.reduce(
    (acumulado, linea) => acumulado + (Number(buscarProducto(linea.producto_id)?.valor) || 0) * linea.cantidad,
    0
  );

  const totalCombos = combos.reduce(
    (acumulado, combo) => acumulado + (Number(buscarPromocion(combo.promocion_id)?.precio) || 0) * combo.cantidad,
    0
  );

  const totalCarrito = totalProductos + totalCombos;

  const htmlFacturaDatos = (d: any) => {
    const logoUrl = new URL(logoImg, window.location.origin).href;
    const neg = d.negocio ?? {};
    const lineas: any[] = d.lineas ?? [];
    const notas: any[] = d.notas ?? [];
    const nNotas = notas.reduce((a, n) => a + 1 + (n.detalles?.length ?? 0), 0);
    const alto = 150 + lineas.length * 8 + nNotas * 4 + (d.direccion ? 6 : 0) + (d.recibe ? 6 : 0);

    const u = (mm: number) => `calc(var(--u) * ${mm})`;
    const f = (pt: number) => u(+(pt * 0.3528).toFixed(3));
    const px = (n: number) => u(+(n * 0.2646).toFixed(3));

    const fila = (etq: string, val: unknown, negrita = false) =>
      val ? `<tr><td class="etq">${escHtml(etq)}</td><td>${negrita ? `<strong>${escHtml(val)}</strong>` : escHtml(val)}</td></tr>` : '';

    const recibe = d.recibe ? [d.recibe.nombre, d.recibe.telefono].filter(Boolean).join(' · ') : '';

    const filas = lineas.map((l) =>
      `<tr><td>${escHtml(l.nombre)}${(l.integrantes ?? []).map((x: string) => `<div class="sub">${escHtml(x)}</div>`).join('')}</td>` +
      `<td class="c">${escHtml(l.cantidad)}</td><td class="r">${escHtml(l.precio_fmt)}</td><td class="r">${escHtml(l.subtotal_fmt)}</td></tr>`).join('');

    const notasHtml = notas.length
      ? `<div class="sep"></div><div class="titulo" style="font-size:${f(7.5)}">Detalle del pedido</div>` +
        notas.map((n) =>
          `<div style="margin-top:${u(1)};font-size:${f(7.5)}">${n.producto ? `<strong>${escHtml(n.producto)}</strong>` : ''}` +
          (n.detalles ?? []).map((x: string) => `<div class="sub">· ${escHtml(x)}</div>`).join('') + `</div>`).join('')
      : '';

    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Factura ${escHtml(d.numero)}</title>
<style>
*{box-sizing:border-box}
@page{size:auto;margin:0}
:root{--u:min(1.25vw, calc(100vh / ${alto + 6}))}
html,body{margin:0}
body{width:${u(80)};margin:0 auto;padding:${u(4)} ${u(3)} ${u(5)};font-family:Helvetica,Arial,sans-serif;font-size:${f(8)};color:#000}
.centro{text-align:center}
.logo{width:${u(26)};height:auto;margin-bottom:${u(1.5)}}
.negocio{font-size:${f(13)};font-weight:bold;letter-spacing:${px(1)}}
.eslogan{font-size:${f(7.5)};letter-spacing:${px(2)};text-transform:uppercase;margin-top:${u(1)}}
.dato{font-size:${f(7)};color:#333;margin-top:${u(0.6)}}
.sep{border-top:1px dashed #000;margin:${u(2.5)} 0}
.titulo{font-size:${f(9)};font-weight:bold;letter-spacing:${px(1.5)};text-transform:uppercase}
.num{font-size:${f(8)};margin-top:${u(0.5)}}
.fila{width:100%;border-collapse:collapse}
.fila td{font-size:${f(7.8)};padding:${u(0.6)} 0;vertical-align:top}
.fila td.etq{width:34%;color:#444}
.items{width:100%;border-collapse:collapse;margin-top:${u(1)}}
.items th{font-size:${f(6.6)};text-transform:uppercase;letter-spacing:${px(0.5)};text-align:left;border-bottom:1px solid #000;padding:${u(1)} 0}
.items td{font-size:${f(7.8)};padding:${u(1.2)} 0;vertical-align:top;border-bottom:1px dotted #ccc}
.items .c{text-align:center}
.items .r{text-align:right;white-space:nowrap}
.sub{font-size:${f(6.6)};color:#444;margin-top:${u(0.4)}}
.totales{width:100%;border-collapse:collapse;margin-top:${u(2)}}
.totales td{padding:${u(1)} 0}
.tl{font-size:${f(7.8)};color:#333}
.tv{font-size:${f(8)};text-align:right;white-space:nowrap}
.total-etq{font-size:${f(9)};font-weight:bold;text-transform:uppercase;letter-spacing:${px(1)}}
.total-val{font-size:${f(13)};font-weight:bold;text-align:right;white-space:nowrap}
.pie{text-align:center;margin-top:${u(3)};font-size:${f(7)};color:#333}
.gracias{font-size:${f(9)};font-weight:bold;color:#000;margin-bottom:${u(1)}}
</style></head><body>
<div class="centro">
  <img class="logo" src="${logoUrl}" alt="Burguersoft" onerror="this.style.display='none'">
  <div class="negocio">${escHtml(neg.nombre)}</div>
  <div class="eslogan">${escHtml(neg.eslogan)}</div>
  ${neg.nit ? `<div class="dato">NIT ${escHtml(neg.nit)}</div>` : ''}
  <div class="dato">${escHtml(neg.direccion)}</div>
  <div class="dato">${escHtml(neg.ciudad)}</div>
  <div class="dato">Tel. ${escHtml(neg.telefono)}</div>
</div>
<div class="sep"></div>
<div class="centro titulo">Recibo de venta</div>
<div class="centro num">No. ${escHtml(d.numero)}</div>
<div class="sep"></div>
<table class="fila">
  ${fila('Fecha', d.fecha)}
  ${fila('Cliente', d.cliente?.nombre)}
  ${fila('Documento', d.cliente?.documento)}
  ${fila('Teléfono', d.cliente?.telefono)}
  ${fila('Correo', d.cliente?.correo)}
  ${fila('Entrega', d.entrega_texto ?? d.tipo_entrega, true)}
  ${fila('Mesa', d.mesa ? `N.º ${d.mesa}` : '', true)}
  ${fila(d.etiqueta_hora ?? 'Hora', d.cuando)}
  ${fila('Dirección', d.direccion)}
  ${fila('Persona que recibe', recibe)}
  ${fila('Recoger en', d.sede_recoger)}
  ${fila('Pago', d.metodo_pago)}
</table>
<div class="sep"></div>
<table class="items">
  <thead><tr><th>Producto</th><th class="c" style="width:11%">Cant</th><th class="r" style="width:25%">Vr. Unit</th><th class="r" style="width:27%">Subtotal</th></tr></thead>
  <tbody>${filas}</tbody>
</table>
${notasHtml}
<table class="totales">
  <tr><td class="tl">Subtotal</td><td class="tv">${escHtml(d.subtotal_fmt)}</td></tr>
  <tr><td class="tl">Impuesto (${escHtml(d.impuesto_pct)}%)</td><td class="tv">${escHtml(d.impuesto_fmt)}</td></tr>
  <tr><td class="total-etq">Total</td><td class="total-val">${escHtml(d.total_fmt)}</td></tr>
</table>
<div class="sep"></div>
<div class="pie">
  <div class="gracias">¡Gracias por tu compra!</div>
  <div>${escHtml(neg.nombre)} · ${escHtml(neg.eslogan)}</div>
  <div>${escHtml(neg.correo)}</div>
</div>
</body></html>`;
  };

  const htmlFactura = (v: Venta) => {
    const logoUrl = new URL(logoImg, window.location.origin).href;
    const numero = String(v.id).padStart(6, '0');

    const d = new Date(v.fecha);
    const p2 = (n: number) => String(n).padStart(2, '0');
    const fecha = `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;

    const monedaRecibo = (n: number) => {
      const x = Number(n) || 0;
      return '$ ' + x.toLocaleString('es-CO', {
        minimumFractionDigits: Number.isInteger(x) ? 0 : 2,
        maximumFractionDigits: 2,
      });
    };

    const usu = v.usuario;
    const mostrador = !usuarioEsCliente(v);
    const nombre = mostrador
      ? (v.cliente_nombre || 'Consumidor final')
      : (`${usu?.nombre ?? ''} ${usu?.apellido ?? ''}`.trim() || 'Cliente');
    const documento = !mostrador ? (usu?.Ndocumento ?? '') : '';
    const telefono = !mostrador ? (usu?.telefono ?? '') : '';
    const correo = !mostrador ? (usu?.email ?? usu?.correo ?? '') : '';

    const filas = (v.detalles ?? []).map((l) =>
      `<tr><td>${escHtml(l.producto?.nombre ?? 'Producto')}</td><td class="c">${l.cantidad}</td><td class="r">${monedaRecibo(Number(l.precio_unitario))}</td><td class="r">${monedaRecibo(Number(l.subtotal))}</td></tr>`).join('');
    const filasCombos = (v.promociones ?? []).map((pr) =>
      `<tr><td>${escHtml(pr.nombre)}</td><td class="c">1</td><td class="r">—</td><td class="r">—</td></tr>`).join('');

    const u = (mm: number) => `calc(var(--u) * ${mm})`;
    const f = (pt: number) => u(+(pt * 0.3528).toFixed(3));
    const px = (n: number) => u(+(n * 0.2646).toFixed(3));

    const enLocal = esEnLocal(v);
    const recoger = esParaRecoger(v);
    const domicilio = esADomicilio(v);

    const filaMesa = v.mesa
      ? `<tr><td class="etq">Mesa</td><td><strong>N.º ${escHtml(v.mesa)}</strong></td></tr>`
      : '';
    const filaHora = enLocal
      ? ''
      : `<tr><td class="etq">${recoger ? 'Hora de recogida' : 'Hora de entrega'}</td><td>${escHtml(textoProgramado(v))}</td></tr>`;
    const filaDireccion = domicilio && v.direccion
      ? `<tr><td class="etq">Dirección</td><td>${escHtml([v.direccion, v.barrio, v.referencia].filter(Boolean).join(' · '))}</td></tr>`
      : '';
    const filaRecibe = !enLocal && (v.recibe_nombre || v.recibe_telefono)
      ? `<tr><td class="etq">${recoger ? 'Recoge a nombre de' : 'Persona que recibe'}</td><td>${escHtml([v.recibe_nombre, v.recibe_telefono].filter(Boolean).join(' · '))}</td></tr>`
      : '';

    const notasHtml = v.notas
      ? `<div class="sep"></div><div class="titulo" style="font-size:${f(7.5)}">Detalle del pedido</div>` +
        separarNotasPedido(v.notas).map((n) =>
          `<div style="margin-top:${u(1)};font-size:${f(7.5)}">${n.producto ? `<strong>${escHtml(n.producto)}</strong>` : ''}` +
          n.detalles.map((x) => `<div style="font-size:${f(6.6)};color:#444">· ${escHtml(x)}</div>`).join('') +
          `</div>`).join('')
      : '';

    const nLineas = (v.detalles?.length ?? 0) + (v.promociones?.length ?? 0);
    const extras = [documento, telefono, correo].filter(Boolean).length;
    const filasExtra = [filaMesa, filaHora, filaDireccion, filaRecibe].filter(Boolean).length;
    const alto = 130 + nLineas * 7 + extras * 5 + filasExtra * 5 + (v.notas ? 25 : 0);

    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Factura ${numero}</title>
<style>
*{box-sizing:border-box}
@page{size:auto;margin:0}
:root{--u:min(1.25vw, calc(100vh / ${alto + 6}))}
html,body{margin:0}
body{width:${u(80)};margin:0 auto;padding:${u(4)} ${u(3)} ${u(5)};font-family:Helvetica,Arial,sans-serif;font-size:${f(8)};color:#000}
.centro{text-align:center}
.logo{width:${u(26)};height:auto;margin-bottom:${u(1.5)}}
.negocio{font-size:${f(13)};font-weight:bold;letter-spacing:${px(1)}}
.eslogan{font-size:${f(7.5)};letter-spacing:${px(2)};text-transform:uppercase;margin-top:${u(1)}}
.dato{font-size:${f(7)};color:#333;margin-top:${u(0.6)}}
.sep{border-top:1px dashed #000;margin:${u(2.5)} 0}
.titulo{font-size:${f(9)};font-weight:bold;letter-spacing:${px(1.5)};text-transform:uppercase}
.num{font-size:${f(8)};margin-top:${u(0.5)}}
.fila{width:100%;border-collapse:collapse}
.fila td{font-size:${f(7.8)};padding:${u(0.6)} 0;vertical-align:top}
.fila td.etq{width:30%;color:#444}
.items{width:100%;border-collapse:collapse;margin-top:${u(1)}}
.items th{font-size:${f(6.6)};text-transform:uppercase;letter-spacing:${px(0.5)};text-align:left;border-bottom:1px solid #000;padding:${u(1)} 0}
.items td{font-size:${f(7.8)};padding:${u(1.2)} 0;vertical-align:top;border-bottom:1px dotted #ccc}
.items .c{text-align:center}
.items .r{text-align:right;white-space:nowrap}
.totales{width:100%;border-collapse:collapse;margin-top:${u(2)}}
.totales td{padding:${u(1)} 0}
.total-etq{font-size:${f(9)};font-weight:bold;text-transform:uppercase;letter-spacing:${px(1)}}
.total-val{font-size:${f(13)};font-weight:bold;text-align:right;white-space:nowrap}
.pie{text-align:center;margin-top:${u(3)};font-size:${f(7)};color:#333}
.gracias{font-size:${f(9)};font-weight:bold;color:#000;margin-bottom:${u(1)}}
</style></head><body>
<div class="centro">
  <img class="logo" src="${logoUrl}" alt="Burguersoft" onerror="this.style.display='none'">
  <div class="negocio">Burguersoft</div>
  <div class="eslogan">El Oriente</div>
  <div class="dato">Calle 9 # 1A-43, Barrio El Oriente</div>
  <div class="dato">Sogamoso, Boyacá</div>
  <div class="dato">Tel. 314 2208706</div>
</div>
<div class="sep"></div>
<div class="centro titulo">Recibo de venta</div>
<div class="centro num">No. ${numero}</div>
<div class="sep"></div>
<table class="fila">
  <tr><td class="etq">Fecha</td><td>${escHtml(fecha)}</td></tr>
  <tr><td class="etq">Cliente</td><td>${escHtml(nombre)}</td></tr>
  ${documento ? `<tr><td class="etq">Documento</td><td>${escHtml(documento)}</td></tr>` : ''}
  ${telefono ? `<tr><td class="etq">Teléfono</td><td>${escHtml(telefono)}</td></tr>` : ''}
  ${correo ? `<tr><td class="etq">Correo</td><td style="word-break:break-all">${escHtml(correo)}</td></tr>` : ''}
  <tr><td class="etq">Entrega</td><td><strong>${escHtml(etiquetaEntrega(v.tipo_entrega))}</strong></td></tr>
  ${filaMesa}
  ${filaHora}
  ${filaDireccion}
  ${filaRecibe}
  <tr><td class="etq">Pago</td><td>${escHtml(v.metodo_pago)}</td></tr>
</table>
<div class="sep"></div>
<table class="items">
  <thead><tr><th>Producto</th><th class="c" style="width:11%">Cant</th><th class="r" style="width:25%">Vr. Unit</th><th class="r" style="width:27%">Subtotal</th></tr></thead>
  <tbody>${filas}${filasCombos}</tbody>
</table>
${notasHtml}
<table class="totales"><tr><td class="total-etq">Total</td><td class="total-val">${monedaRecibo(Number(v.valor_total))}</td></tr></table>
<div class="sep"></div>
<div class="pie">
  <div class="gracias">¡Gracias por tu compra!</div>
  <div>Burguersoft · El Oriente</div>
  <div>burguersoft@gmail.com</div>
</div>
</body></html>`;
  };

  const updateEstado = (id: number, estado: string, motivo?: string) => {
    apiClient.patch(`/ventas/${id}/estado`, { estado, motivo })
      .then(() => { setVersionComprobante((v) => v + 1); load(); })
      .catch((e: unknown) =>
        alertar(mensajeDeError(e, 'No se pudo cambiar el estado.')),
      );
  };

  const revisarComprobante = async (
    venta: Venta,
    estado: 'Aprobado' | 'Rechazado',
    motivo?: string,
  ) => {
    setProcesandoComprobante(true);
    try {
      const { data } = await apiClient.patch(`/ventas/${venta.id}/comprobante/revisar`, {
        estado,
        motivo,
      });
      showToast(
        data?.message ??
          (estado === 'Aprobado'
            ? 'Comprobante aprobado.'
            : 'Comprobante devuelto al cliente.'),
        false,
      );
      setComprobanteARechazar(null);
      await load();
    } catch (e: unknown) {
      const mensaje =
        (e as { response?: { data?: { message?: string; error?: string } } })?.response?.data
          ?.message ??
        (e as { response?: { data?: { error?: string } } })?.response?.data?.error ??
        'No se pudo revisar el comprobante de pago.';
      alertar(mensaje);
    } finally {
      setProcesandoComprobante(false);
    }
  };

  const claseComprobante = (estado?: string | null) => {
    const e = (estado ?? '').trim().toLowerCase();
    if (e === 'aprobado') return 'badge-success';
    if (e === 'rechazado') return 'badge-danger';
    if (e === 'pendiente') return 'badge-warning';
    return 'badge-info';
  };

  const verFactura = async (id: number) => {
    if (cargandoFactura) return;
    setCargandoFactura(true);

    try {
      const { data } = await apiClient.get(`/ventas/${id}/recibo.json`);
      imprimirEnPagina(htmlFacturaDatos(data));
    } catch {
      const venta = (items ?? []).find((x) => x.id === id);
      if (!venta) {
        alertar('No se pudo abrir la factura.');
      } else {
        imprimirEnPagina(htmlFactura(venta));
      }
    } finally {
      setCargandoFactura(false);
    }
  };

    /* ===== Días, cierre del día e impresión ===== */
  const esVendida = (v: Venta) => v?.estado === 'Pagado';
  const hoyStr = new Date().toLocaleDateString('en-CA');
  const moneda = (n: number) => `$${Math.round(n || 0).toLocaleString('es-CO')}`;
  const escHtml = (t: unknown) =>
    String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

  const fmtLargo = (clave: string) =>
    new Date(`${clave}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const etiquetaDia = (clave: string) => {
    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);
    if (clave === hoyStr) return `Hoy · ${fmtLargo(clave)}`;
    if (clave === ayer.toLocaleDateString('en-CA')) return `Ayer · ${fmtLargo(clave)}`;
    return fmtLargo(clave);
  };

  const resumenDia = (clave: string) => {
    const delDia = filtered.filter((v) => fechaLocal(v?.fecha) === clave);
    const vendidas = delDia.filter(esVendida);
    return {
      ventas: vendidas.length,
      anuladas: delDia.filter((v) => NO_VENDIDOS.includes(v?.estado)).length,
      total: vendidas.reduce((a, v) => a + (Number(v?.valor_total) || 0), 0),
    };
  };

  const abrirCierre = (desde?: string, hasta?: string) => {
    const d = desde || fechaDesde || hoyStr;
    setCierreDesde(d);
    setCierreHasta(hasta || (desde ? desde : fechaHasta) || d);
    setCierreAbierto(true);
  };

  const calcularCierre = () => {
    const desde = cierreDesde || hoyStr;
    const hasta = cierreHasta || desde;

    const base = (items ?? []).filter((v) => {
      const f = fechaLocal(v?.fecha);
      if (f < desde || f > hasta) return false;
      if (filtroMetodo && v?.metodo_pago !== filtroMetodo) return false;
      if (filtroEntrega && v?.tipo_entrega !== filtroEntrega) return false;
      return true;
    });

    const vendidas = base.filter(esVendida);
    const pendientes = base.filter((v) => !esVendida(v) && !NO_VENDIDOS.includes(v?.estado));
    const anuladas = base.filter((v) => NO_VENDIDOS.includes(v?.estado));

    const prod = new Map<string, { cantidad: number; total: number }>();
    const combos = new Map<string, number>();
    const metodos = new Map<string, { ventas: number; total: number }>();

    vendidas.forEach((v) => {
      (v?.detalles ?? []).forEach((d) => {
        const nombre = d?.producto?.nombre ?? 'Producto';
        const a = prod.get(nombre) ?? { cantidad: 0, total: 0 };
        a.cantidad += Number(d?.cantidad) || 0;
        a.total += Number(d?.subtotal) || (Number(d?.cantidad) || 0) * (Number(d?.precio_unitario) || 0);
        prod.set(nombre, a);
      });
      (v?.promociones ?? []).forEach((p) => {
        combos.set(p?.nombre, (combos.get(p?.nombre) ?? 0) + 1);
      });
      const m = metodos.get(v?.metodo_pago ?? '—') ?? { ventas: 0, total: 0 };
      m.ventas += 1;
      m.total += Number(v?.valor_total) || 0;
      metodos.set(v?.metodo_pago ?? '—', m);
    });

    const productos = [...prod.entries()]
      .map(([nombre, x]) => ({ nombre, ...x }))
      .sort((a, b) => b.cantidad - a.cantidad);

    return {
      desde,
      hasta,
      vendidas: vendidas.length,
      total: vendidas.reduce((a, v) => a + (Number(v?.valor_total) || 0), 0),
      unidades: productos.reduce((a, p) => a + p.cantidad, 0),
      productos,
      combos: [...combos.entries()].map(([nombre, cantidad]) => ({ nombre, cantidad })),
      metodos: [...metodos.entries()].map(([nombre, x]) => ({ nombre, ...x })),
      pendientes: { n: pendientes.length, total: pendientes.reduce((a, v) => a + (Number(v?.valor_total) || 0), 0) },
      anuladas: anuladas.length,
    };
  };

  const imprimirCierre = () => {
    const c = calcularCierre();

    const rango = c.desde === c.hasta ? fmtLargo(c.desde) : `${fmtLargo(c.desde)} al ${fmtLargo(c.hasta)}`;
    const filasProd = c.productos.length
      ? c.productos.map((p) => `<tr><td>${escHtml(p.nombre)}</td><td class="r">${p.cantidad}</td><td class="r">${moneda(p.total)}</td></tr>`).join('')
      : '<tr><td colspan="3" class="vacio">Sin ventas en este periodo</td></tr>';
    const filasCombos = c.combos.map((p) => `<tr><td>${escHtml(p.nombre)}</td><td class="r">${p.cantidad}</td><td class="r">—</td></tr>`).join('');
    const filasMetodos = c.metodos.map((m) => `<tr><td>${escHtml(m.nombre)}</td><td class="r">${m.ventas}</td><td class="r">${moneda(m.total)}</td></tr>`).join('');

    const filtrosTxt = [filtroMetodo, filtroEntrega].filter(Boolean).join(', ');
    const logoUrl = new URL(logoImg, window.location.origin).href;

    imprimirEnPagina(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Cierre del día</title>
<style>
*{box-sizing:border-box}
@page{margin:0}
body{margin:0 auto;padding:16px 14px 20px;max-width:380px;font-family:Helvetica,Arial,sans-serif;font-size:13px;color:#000}
.centro{text-align:center}
.logo{width:90px;height:auto;margin-bottom:6px}
.negocio{font-size:22px;font-weight:bold;letter-spacing:1px}
.eslogan{font-size:12px;letter-spacing:3px;text-transform:uppercase;margin-top:3px}
.dato{font-size:11.5px;color:#333;margin-top:2px}
.sep{border-top:1px dashed #000;margin:14px 0}
.titulo{font-size:16px;font-weight:bold;letter-spacing:2px;text-transform:uppercase}
.rango{font-size:12.5px;margin-top:3px;text-transform:capitalize}
.fila{width:100%;border-collapse:collapse}
.fila td{padding:3px 0;vertical-align:top;font-size:13px}
.fila td.etq{width:34%;color:#444}
.items{width:100%;border-collapse:collapse;margin-top:2px}
.items th{font-size:11px;text-transform:uppercase;letter-spacing:.5px;text-align:left;border-bottom:2px solid #000;padding:5px 0}
.items td{padding:6px 0;vertical-align:top;border-bottom:1px dotted #ccc;font-size:13px}
.items .c{text-align:center}
.items .r{text-align:right;white-space:nowrap}
.items th.c{text-align:center}
.items th.r{text-align:right}
.vacio{text-align:center;color:#777;padding:10px 0}
.sec{font-size:12px;font-weight:bold;text-transform:uppercase;letter-spacing:1px;margin:14px 0 2px}
.tot{display:flex;justify-content:space-between;align-items:center;margin-top:6px}
.tot-etq{font-size:15px;font-weight:bold;text-transform:uppercase;letter-spacing:1px}
.tot-val{font-size:22px;font-weight:bold}
.nota{font-size:11.5px;color:#333;margin:5px 0 0}
.pie{text-align:center;font-size:11.5px;color:#333}
.gracias{font-size:14px;font-weight:bold;color:#000;margin-bottom:3px}
@media print{body{padding:4mm 3mm 5mm;max-width:none}}
</style></head><body>
<div class="centro">
  <img class="logo" src="${logoUrl}" alt="Burguersoft" onerror="this.style.display='none'">
  <div class="negocio">Burguersoft</div>
  <div class="eslogan">El Oriente</div>
  <div class="dato">Calle 9 # 1A-43, Barrio El Oriente</div>
  <div class="dato">Sogamoso, Boyacá</div>
  <div class="dato">Tel. 314 2208706</div>
</div>
<div class="sep"></div>
<div class="centro titulo">Cierre del día</div>
<div class="centro rango">${escHtml(rango)}</div>
<div class="sep"></div>
<table class="fila">
  <tr><td class="etq">Impreso</td><td>${escHtml(new Date().toLocaleString('es-CO'))}</td></tr>
  <tr><td class="etq">Ventas</td><td>${c.vendidas} pagadas</td></tr>
  <tr><td class="etq">Productos</td><td>${c.unidades} unidades</td></tr>
  ${filtrosTxt ? `<tr><td class="etq">Filtros</td><td>${escHtml(filtrosTxt)}</td></tr>` : ''}
</table>
<div class="sep"></div>
<table class="items">
  <thead><tr><th>Producto</th><th class="c" style="width:14%">Cant</th><th class="r" style="width:32%">Subtotal</th></tr></thead>
  <tbody>${filasProd}${filasCombos}</tbody>
</table>
<div class="sep"></div>
<div class="sec" style="margin-top:0">Por método de pago</div>
<table class="items">
  <thead><tr><th>Método</th><th class="c" style="width:14%">Ventas</th><th class="r" style="width:32%">Total</th></tr></thead>
  <tbody>${filasMetodos || '<tr><td colspan="3" class="vacio">—</td></tr>'}</tbody>
</table>
<div class="sep"></div>
<div class="tot"><span class="tot-etq">Total del día</span><span class="tot-val">${moneda(c.total)}</span></div>
${c.pendientes.n ? `<p class="nota">Pendientes de cobro: ${c.pendientes.n} (${moneda(c.pendientes.total)}), no incluidos en el total.</p>` : ''}
${c.anuladas ? `<p class="nota">Canceladas / rechazadas: ${c.anuladas}</p>` : ''}
<div class="sep"></div>
<div class="pie">
  <div class="gracias">Burguersoft · Cierre de caja</div>
  <div>burguersoft@gmail.com</div>
</div>
</body></html>`);
  };

  const cierre = cierreAbierto ? calcularCierre() : null;

  const detalle = detalleId !== null ? items.find((x) => x.id === detalleId) ?? null : null;

  useEscape([
    [detalle !== null, () => setDetalleId(null)],
    [showForm, cerrarFormulario],
  ]);

  const columnas: DataTableColumn<Venta>[] = [
    {
      id: 'id',
      header: '#',
      accessor: (v) => v?.id,
      sortable: false,
      width: 84,
      cell: (v) => <span className="vt-num">#{v?.id}</span>,
    },
    {
      id: 'fecha',
      header: 'Fecha',
      accessor: (v) => new Date(v?.fecha),
      sortable: false,
      exportValue: (v) => `${fmtDia(v?.fecha)} ${fmtHora(v?.fecha)}`,
      cell: (v) => (
        <div className="vt-fecha">
          <span>{fmtDia(v?.fecha)}</span>
          <small>{fmtHora(v?.fecha)}</small>
        </div>
      ),
    },
    {
      id: 'cliente',
      header: 'Cliente',
      accessor: (v) => nombreCliente(v) || '—',
      sortable: false,
      cell: (v) => (
        <div className="vt-cliente">
          <strong>{nombreCliente(v) || '—'}</strong>
          <small>
            {v?.tipo_entrega === 'Consumir' && v?.mesa ? `Mesa ${v.mesa}` : etiquetaEntrega(v?.tipo_entrega)}
          </small>
        </div>
      ),
    },
    {
      id: 'productos',
      header: 'Productos',
      accessor: (v) => (v?.detalles ?? []).map((d) => d?.producto?.nombre).filter(Boolean).join(', '),
      sortable: false,
      cell: (v) => (
        <Boton
          variante="ver"
          type="button"
          className="btn-cancel"
          style={{ padding: '5px 10px', fontSize: 12, whiteSpace: 'nowrap' }}
          onClick={() => setDetalleId(v.id)}
        >
          Ver detalle
        </Boton>
      ),
    },
    {
      id: 'total',
      header: 'Total',
      accessor: (v) => Number(v?.valor_total) || 0,
      sortable: false,
      align: 'right',
      exportValue: (v) => `$${Number(v?.valor_total || 0).toLocaleString('es-CO')}`,
      cell: (v) => <span className="vt-total">${Number(v?.valor_total || 0).toLocaleString('es-CO')}</span>,
    },
    {
      id: 'metodo',
      header: 'Método',
      accessor: (v) => v?.metodo_pago ?? '',
      sortable: false,
      cell: (v) => <span className="badge badge-info venta-metodo-badge">{v?.metodo_pago ?? ''}</span>,
    },
    {
      id: 'estado',
      header: 'Estado',
      accessor: (v) => v?.estado ?? '',
      sortable: false,
      cell: (v) => <span className={`badge ${claseEstado(v?.estado)}`}>{v?.estado ?? '—'}</span>,
    },
    {
      id: 'historial',
      header: 'Historial',
      accessor: () => '',
      sortable: false,
      searchable: false,
      exportable: false,
      align: 'center',
      cell: (v) => (
        <Boton
          variante="historial"
          type="button"
          className="btn-cancel"
          style={{ padding: '5px 10px', fontSize: 12, whiteSpace: 'nowrap' }}
          onClick={() => setHistorialId(v.id)}
        >
          Ver historial
        </Boton>
      ),
    },
    {
      id: 'factura',
      header: 'Factura',
      accessor: () => '',
      sortable: false,
      searchable: false,
      exportable: false,
      cell: (v) => (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
          <Boton
            variante="factura"
            type="button"
            className="btn-save"
            style={{ padding: '5px 10px', fontSize: 12, whiteSpace: 'nowrap' }}
            onClick={() => verFactura(v.id)}
          >
            Ver factura
          </Boton>

          {esAdmin && !['Servido', 'Pendiente de pago', 'Pagado'].includes(v?.estado) && !NO_VENDIDOS.includes(v?.estado) && (
            <Boton
              variante="cancelar"
              type="button"
              className="btn-cancel vt-btn-anular"
              style={{ padding: '5px 10px', fontSize: 12, whiteSpace: 'nowrap', color: 'var(--danger)', borderColor: 'var(--danger)' }}
              onClick={() => setCambioMotivo({ id: v.id, estado: 'Cancelado' })}
            >
              Cancelar
            </Boton>
          )}
        </div>
      ),
    },
  ];

  const filaDia = (v: Venta, indice: number, filasPagina: Venta[]) => {
    const clave = fechaLocal(v?.fecha);
    const anterior = indice > 0 ? fechaLocal(filasPagina[indice - 1]?.fecha) : null;
    if (indice > 0 && clave === anterior) return null;
    const r = resumenDia(clave);
    return (
      <tr className="vt-dia">
        <td colSpan={columnas.length}>
          <div className="vt-dia-bar">
            <span className="vt-dia-label">{etiquetaDia(clave)}</span>
            <span className="vt-dia-info">
              {r.ventas} ventas · Vendido: <b>{moneda(r.total)}</b>
              {r.anuladas > 0 && <> · {r.anuladas} cancelada{r.anuladas > 1 ? 's' : ''} (no suma{r.anuladas > 1 ? 'n' : ''})</>}
            </span>
            <Boton icono={ClipboardCheckIcon} type="button" className="btn-save vt-dia-btn" onClick={() => abrirCierre(clave, clave)}>
              Cierre del día
            </Boton>
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="page-inner ventas-page">
      <div className="page-header">
        <div>
          <h1>{esAdmin ? 'Gestión de ventas' : 'Caja'}</h1>
          <p className="subtitulo">{new Date().toLocaleDateString('es-CO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>
        <button type="button" className="btn-save" onClick={() => abrirCierre()}><ClipboardCheckIcon size={16} className="btn-ico" aria-hidden="true" />
          Cierre del día
        </button>
      </div>
      

      {cierre && (
        <div className="modal-overlay open">
          <div className="modal-box cierre-box" style={{ maxWidth: 680, width: '95%' }} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="modal-x" onClick={() => setCierreAbierto(false)} aria-label="Cerrar">×</button>
            <h2>Cierre del día</h2>

            <div className="cierre-filtros">
              <div className="form-group" style={{ margin: 0 }}>
                <label>Desde</label>
                <SelectorFechaVentas value={cierre.desde} max={cierre.hasta} onChange={setCierreDesde} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label>Hasta</label>
                <SelectorFechaVentas value={cierre.hasta} min={cierre.desde} onChange={setCierreHasta} />
              </div>
              <p className="cierre-nota">
                Solo cuenta ventas <b>Pagadas</b>
                {(filtroMetodo || filtroEntrega) && ` · Filtros: ${[filtroMetodo, filtroEntrega].filter(Boolean).join(', ')}`}
              </p>
            </div>

            <div className="cierre-resumen">
              <div><small>Total del día</small><strong>{moneda(cierre.total)}</strong></div>
              <div><small>Ventas</small><strong>{cierre.vendidas}</strong></div>
              <div><small>Productos</small><strong>{cierre.unidades}</strong></div>
            </div>

            <h4 className="cierre-sub">Productos vendidos</h4>
            <div className="cierre-scroll">
              <table className="cierre-tabla" data-sin-acciones>
                <thead><tr><th>Producto</th><th className="r">Cant.</th><th className="r">Subtotal</th></tr></thead>
                <tbody>
                  {cierre.productos.map((p) => (
                    <tr key={p.nombre}><td>{p.nombre}</td><td className="r">{p.cantidad}</td><td className="r">{moneda(p.total)}</td></tr>
                  ))}
                  {cierre.combos.map((p) => (
                    <tr key={`c-${p.nombre}`}><td>{p.nombre} <small>(combo)</small></td><td className="r">{p.cantidad}</td><td className="r">—</td></tr>
                  ))}
                  {cierre.productos.length === 0 && cierre.combos.length === 0 && (
                    <tr><td colSpan={3} className="c">No hay ventas pagadas en este periodo</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            <h4 className="cierre-sub">Por método de pago</h4>
            <div className="cierre-metodos">
              {cierre.metodos.map((m) => (
                <span key={m.nombre}><b>{m.nombre}</b> {moneda(m.total)} <small>({m.ventas})</small></span>
              ))}
              {cierre.metodos.length === 0 && <span>—</span>}
            </div>

            {cierre.pendientes.n > 0 && (
              <p className="cierre-nota">Pendientes de cobro: {cierre.pendientes.n} ({moneda(cierre.pendientes.total)}), no incluidos en el total.</p>
            )}
            {cierre.anuladas > 0 && (
              <p className="cierre-nota">Canceladas / rechazadas: {cierre.anuladas}, no incluidas en el total.</p>
            )}

            <ArqueoCaja />

            <div className="modal-actions" style={{ marginTop: 16 }}>
              <Boton variante="volver" type="button" className="btn-cancel" onClick={() => setCierreAbierto(false)}>Cerrar</Boton>
              <Boton variante="imprimir" type="button" className="btn-save" onClick={imprimirCierre}>Imprimir</Boton>
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <div className="modal-overlay open" onClick={cerrarFormulario}>
        <div className="modal-box" style={{ maxWidth: 780, width: '95%', padding: 0 }} onClick={(e) => e.stopPropagation()}>
          <div style={{ background: 'var(--text-900)', padding: '18px 28px' }}>
            <h3 style={{ fontFamily: 'var(--font-sans)', fontSize: 16, fontWeight: 700, margin: 0, color: 'var(--surface)' }}>Registrar venta</h3>
            <button type="button" className="mn-form-cerrar" onClick={cerrarFormulario} aria-label="Cerrar">×</button>
          </div>
          <div style={{ padding: 28 }}>
          <div className="grid-registro">
            <div className="form-group">
              <label htmlFor="venta-producto">Producto <span className="required-marker">*</span></label>
              <SelectOscuro searchable searchPlaceholder="Buscar producto…" id="venta-producto" value={productoId} style={rojoProducto} onChange={(e) => setProductoId(Number(e.target.value))}>
                <option value={0}>Seleccionar...</option>
                {(productos ?? []).map((p) => <option key={p?.id ?? p?.nombre} value={p?.id}>{p?.nombre ?? 'Sin nombre'} — ${Number(p?.valor || 0).toLocaleString('es-CO')}</option>)}
              </SelectOscuro>
            </div>
            <div className="form-group">
              <label htmlFor="venta-cantidad">Cantidad <span className="required-marker">*</span></label>
              <input
                id="venta-cantidad"
                type="number"
                min={1}
                max={999}
                step={1}
                inputMode="numeric"
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') agregarAlCarrito(); }}
              />
            </div>
          </div>

          <Boton variante="agregar"
            type="button"
            className="btn-cancel"
            onClick={agregarAlCarrito}
            disabled={!productoId}
            style={{ marginTop: 4, padding: '8px 18px', fontSize: 13, opacity: productoId ? 1 : 0.5, cursor: productoId ? 'pointer' : 'not-allowed' }}
          >Agregar producto</Boton>

          <div className="grid-registro" style={{ marginTop: 18 }}>
            <div className="form-group">
              <label>Combo (opcional)</label>
              <SelectOscuro searchable searchPlaceholder="Buscar combo…" value={promocionId} onChange={(e) => setPromocionId(Number(e.target.value))}>
                <option value={0}>Seleccionar combo...</option>
                {(promociones ?? [])
                  .filter((p) => p?.estado === 'Activa')
                  .map((p) => (
                    <option key={p?.id} value={p?.id}>
                      {p?.nombre ?? 'Combo'} — ${Number(p?.precio || 0).toLocaleString('es-CO')}
                    </option>
                  ))}
              </SelectOscuro>
            </div>
            <div className="form-group">
              <label htmlFor="venta-cantidad-combo">Cantidad de combos</label>
              <input
                id="venta-cantidad-combo"
                type="number"
                min={1}
                max={999}
                step={1}
                inputMode="numeric"
                value={cantidadCombo}
                onChange={(e) => setCantidadCombo(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') agregarCombo(); }}
              />
            </div>
          </div>

          <Boton variante="agregar"
            type="button"
            className="btn-cancel"
            onClick={agregarCombo}
            disabled={!promocionId}
            style={{ marginTop: 4, padding: '8px 18px', fontSize: 13, opacity: promocionId ? 1 : 0.5, cursor: promocionId ? 'pointer' : 'not-allowed' }}
          >Agregar combo</Boton>

          <div style={{ marginTop: 18 }}>
            {carrito.length === 0 && combos.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-400)', margin: 0 }}>Aún no has agregado productos ni combos.</p>
            ) : (
              <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--r-md)', overflow: 'hidden' }}>
                {carrito.map((linea) => {
                  const prod = buscarProducto(linea.producto_id);
                  return (
                    <div
                      key={linea.producto_id}
                      style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 14px', borderBottom: '1px solid var(--border)', fontSize: 13 }}
                    >
                      <span style={{ flex: 1, fontWeight: 600, color: 'var(--text-900)' }}>{prod?.nombre ?? 'Producto'}</span>
                      <span style={{ color: 'var(--text-600)' }}>{linea.cantidad}</span>
                      <span style={{ fontWeight: 700, color: 'var(--text-900)', minWidth: 80, textAlign: 'right' }}>
                        ${((Number(prod?.valor) || 0) * linea.cantidad).toLocaleString('es-CO')}
                      </span>
                      <button
                        type="button"
                        onClick={() => quitarDelCarrito(linea.producto_id)}
                        title="Quitar producto"
                        style={{ border: 'none', background: 'transparent', color: '#c0392b', cursor: 'pointer', fontSize: 18, lineHeight: 1, padding: 0 }}
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
                {combos.map((combo) => {
                  const promo = buscarPromocion(combo.promocion_id);
                  return (
                    <div
                      key={`combo-${combo.promocion_id}`}
                      style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 14px', borderBottom: '1px solid var(--border)', fontSize: 13, background: 'rgba(232, 98, 44, 0.04)' }}
                    >
                      <span style={{ flex: 1, fontWeight: 600, color: 'var(--text-900)' }}>
                        {promo?.nombre ?? 'Combo'}{' '}
                        <span className="badge badge-info" style={{ fontSize: 10 }}>Combo</span>
                      </span>
                      <span style={{ color: 'var(--text-600)' }}>{combo.cantidad}</span>
                      <span style={{ fontWeight: 700, color: 'var(--text-900)', minWidth: 80, textAlign: 'right' }}>
                        ${((Number(promo?.precio) || 0) * combo.cantidad).toLocaleString('es-CO')}
                      </span>
                      <button
                        type="button"
                        onClick={() => quitarCombo(combo.promocion_id)}
                        title="Quitar combo"
                        style={{ border: 'none', background: 'transparent', color: '#c0392b', cursor: 'pointer', fontSize: 18, lineHeight: 1, padding: 0 }}
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid-registro" style={{ marginTop: 8 }}>
            <div className="form-group">
              <label>Método de pago</label>
              <SelectOscuro value={metodoPago} onChange={(e) => setMetodoPago(e.target.value)}>
                {METODOS.map((m) => (
                  <option key={m} value={m} disabled={tipoEntrega === 'Domicilio' && m === 'Efectivo'}>{m}</option>
                ))}
              </SelectOscuro>
              {tipoEntrega === 'Domicilio' && (
                <p className="vt-comprobante-aviso">Domicilio solo con transferencia</p>
              )}
            </div>
            <div className="form-group">
              <label>Tipo de entrega</label>
              <SelectOscuro value={tipoEntrega} onChange={(e) => setTipoEntrega(e.target.value)}>
                {TIPOS_ENTREGA.map((t) => <option key={t} value={t}>{t}</option>)}
              </SelectOscuro>
            </div>
            <div className="form-group">
              <label>Cliente (opcional)</label>
              <input
                type="text"
                value={clienteNombre}
                onChange={(e) => setClienteNombre(e.target.value)}
                placeholder="Nombre del cliente o dejar vacío"
                maxLength={150}
              />
            </div>
            {tipoEntrega === 'Consumir' && (
              <div className="form-group">
                <label>Mesa *</label>
                <SelectOscuro
                  value={mesa}
                  onChange={(e) => setMesa(e.target.value)}
                  style={intentado && !mesa ? { borderColor: 'var(--danger)' } : undefined}
                >
                  <option value="">Elige la mesa</option>
                  {[1, 2, 3, 4].map((n) => <option key={n} value={n}>Mesa {n}</option>)}
                </SelectOscuro>
              </div>
            )}
            <div className="form-group">
              <label>Notas para cocina (opcional)</label>
              <input
                type="text"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Ej: sin tomate, extra bacon"
                maxLength={255}
              />
            </div>
          </div>

          {carrito.length > 0 || combos.length > 0 ? (
            <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-900)', marginBottom: 2 }}>
              Total: ${totalCarrito.toLocaleString('es-CO')}
            </p>
          ) : null}
          <div className="modal-actions" style={{ marginTop: 8 }}>
            <Boton variante="cancelar" className="btn-cancel" onClick={cerrarFormulario}>Cancelar</Boton>
            <button className="btn-save" onClick={save} disabled={guardando}><CheckIcon size={16} className="btn-ico" aria-hidden="true" />
              {guardando ? 'Guardando...' : 'Registrar'}
            </button>
          </div>
          </div>
        </div>
        </div>
      )}

      <div className="search-bar" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        
        {/* Fila 1: Búsqueda */}
        <div className="mn-search-wrap" style={{ marginBottom: 0 }}>
          <svg className="mn-search-icon" viewBox="0 0 24 24" width="18" height="18" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            className="mn-search"
            type="search"
            name="buscar-ventas"
            placeholder="Buscar por #, cliente, producto o combo..."
            aria-label="Buscar venta"
            autoComplete="off"
            spellCheck={false}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            style={{ paddingLeft: 42 }} // <-- Esto arregla la superposición con el icono
           maxLength={100}/>
        </div>

        {/* Fila 2: Filtros (Carlos) */}
        <div className="ventas-filtros" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' }}>
          <div className="form-group ventas-filter-state" style={{ margin: 0 }}>
            <label>Estado</label>
            <FiltroDesplegableVentas
              value={filtroEstado}
              onChange={(value) => setFiltroEstado(value)}
              opciones={[{ value: '', label: 'Todos' }, ...ESTADOS.map((estado) => ({ value: estado, label: estado }))]}
            />
          </div>

          <div className="form-group ventas-filter-method" style={{ margin: 0 }}>
            <label>Método de pago</label>
            <FiltroDesplegableVentas
              value={filtroMetodo}
              onChange={(value) => setFiltroMetodo(value)}
              opciones={[{ value: '', label: 'Todos' }, ...METODOS.map((metodo) => ({ value: metodo, label: metodo }))]}
            />
          </div>

          <div className="form-group ventas-filter-delivery" style={{ margin: 0 }}>
            <label>Entrega</label>
            <FiltroDesplegableVentas
              value={filtroEntrega}
              onChange={(value) => setFiltroEntrega(value)}
              opciones={[{ value: '', label: 'Todas' }, ...TIPOS_ENTREGA.map((entrega) => ({ value: entrega, label: entrega }))]}
            />
          </div>

          <div className="form-group ventas-filter-date" style={{ margin: 0 }}>
            <label>Desde</label>
            <SelectorFechaVentas
              value={fechaDesde}
              max={fechaHasta || undefined}
              onChange={(fecha) => setFechaDesde(fecha)}
            />
          </div>

          <div className="form-group ventas-filter-date" style={{ margin: 0 }}>
            <label>Hasta</label>
            <SelectorFechaVentas
              value={fechaHasta}
              min={fechaDesde || undefined}
              onChange={(fecha) => setFechaHasta(fecha)}
            />
          </div>

          {hayFiltros && (
            <Boton variante="limpiar" type="button" className="btn-cancel ventas-clear-filters-btn" onClick={limpiarFiltros}>Limpiar filtros</Boton>
          )}
        </div>

        {hayFiltros && (
          <p className="vt-contador" style={{ fontSize: 13, color: 'var(--text-600)', margin: 0 }}>
            Total filtrado: ${Math.round(totalFiltrado).toLocaleString('es-CO')}
          </p>
        )}
      </div>

      {cargandoVentas ? (
        <AdminLoading area texto="Cargando ventas" subtexto="Reuniendo el historial de ventas" />
      ) : (
        <DataTable
          columnas={columnas}
          datos={filtered}
          obtenerId={(v) => v.id}
          tituloExportar="Ventas"
          archivoExportar="ventas"
          etiqueta="venta"
          busqueda={false}
          mensajeVacio="No se encontraron ventas"
          filaExtra={filaDia}
          className="ventas-table-wrap"
          classNameTabla="ventas-table"
          minWidth={1040}
        />
      )}

      {historialId !== null && (
        <TrazabilidadModal ventaId={historialId} onClose={() => setHistorialId(null)} />
      )}

      {detalle && (
        <div className="modal-overlay open" onClick={() => setDetalleId(null)}>
          <div className="modal-box vt-det" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="modal-x" onClick={() => setDetalleId(null)} aria-label="Cerrar">×</button>
          <div className="vt-det-head">
              <div>
                <h3>Venta #{detalle.id}</h3>
                <p>{fmtDia(detalle.fecha)} · {fmtHora(detalle.fecha)}</p>
              </div>
              <span className="vt-estado" data-estado={detalle.estado}>{detalle.estado}</span>
            </div>

            <div className="vt-det-body">

            <section className="vt-det-sec">
              <h4>Cliente</h4>
              <dl className="vt-det-grid">
                <div><dt>Nombre</dt><dd>{nombreCliente(detalle) || '—'}</dd></div>
                <div><dt>Correo</dt><dd>{correoCliente(detalle) || '—'}</dd></div>
                <div><dt>Teléfono</dt><dd>{telefonoCliente(detalle) || '—'}</dd></div>
                <div>
                  <dt>Documento</dt>
                  <dd>{documentoCliente(detalle) || '—'}</dd>
                </div>
              </dl>
            </section>

            <section className="vt-det-sec">
              <h4>Entrega</h4>
              <dl className="vt-det-grid">
                <div><dt>Tipo</dt><dd>{etiquetaEntrega(detalle.tipo_entrega)}</dd></div>
                {esEnLocal(detalle) && (
                  <div><dt>Mesa</dt><dd>{detalle.mesa ? `Mesa ${detalle.mesa}` : 'Sin asignar'}</dd></div>
                )}
                {!esEnLocal(detalle) && (
                  <>
                    <div>
                      <dt>{esParaRecoger(detalle) ? 'Recoge a nombre de' : 'Quién recibe'}</dt>
                      <dd>{detalle.recibe_nombre || nombreCliente(detalle) || '—'}</dd>
                    </div>
                    <div>
                      <dt>Teléfono de quien recibe</dt>
                      <dd>{telefonoDeContacto(detalle) || '—'}</dd>
                    </div>
                    <div>
                      <dt>{esParaRecoger(detalle) ? 'Hora de recogida' : 'Hora de entrega'}</dt>
                      <dd>{textoProgramado(detalle)}</dd>
                    </div>
                  </>
                )}
                {esADomicilio(detalle) && (
                  <>
                    <div><dt>Dirección</dt><dd>{detalle.direccion || '—'}</dd></div>
                    <div><dt>Barrio</dt><dd>{detalle.barrio || '—'}</dd></div>
                    {detalle.referencia ? (
                      <div className="vt-det-full"><dt>Referencia</dt><dd>{detalle.referencia}</dd></div>
                    ) : null}
                  </>
                )}
              </dl>
            </section>

            <section className="vt-det-sec">
              <h4>Pedido</h4>
              <dl className="vt-det-grid">
                <div><dt>Método de pago</dt><dd>{detalle.metodo_pago || '—'}</dd></div>
                <div><dt>Hora del pedido</dt><dd>{fmtDia(detalle.fecha)} · {fmtHora(detalle.fecha)}</dd></div>
                {detalle.programado_para ? (
                  <div><dt>Programado para</dt><dd>{fmtDia(detalle.programado_para)} · {fmtHora(detalle.programado_para)}</dd></div>
                ) : null}
                {detalle.notas ? (
                  <div className="vt-det-full">
                    <dt>Detalle del pedido</dt>
                    <dd>
                      {separarNotasPedido(detalle.notas).map((n, i) => (
                        <div key={i} style={{ marginBottom: 10 }}>
                          {n.producto && <strong>{n.producto}</strong>}
                          {n.detalles.map((d, j) => (
                            <div key={j} style={{ paddingLeft: 12, fontSize: '0.9em', fontWeight: 400, color: /^sin/i.test(d) ? '#c0392b' : '#27863f' }}>
                              · {d}
                            </div>
                          ))}
                        </div>
                      ))}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </section>

            <section className="vt-det-sec">
              <h4>Comprobante de pago</h4>

              {!detalle.tiene_comprobante ? (
                <>
                  <p className="vt-comprobante-vacio">
                    {esEfectivo(detalle)
                      ? 'Pago en efectivo contra entrega: no requiere comprobante.'
                      : 'Este pedido no tiene comprobante de pago cargado.'}
                  </p>
                  {!esEfectivo(detalle) && puedeSubirComprobante(detalle) && (
                    <div className="vt-comprobante-acciones">
                      <Boton variante="subir"
                        type="button"
                        className="btn-save"
                        onClick={() => setComprobanteASubir(detalle)}
                      >Subir comprobante</Boton>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="vt-comprobante-cabecera">
                    <span className={`badge ${claseComprobante(detalle.comprobante_estado)}`}>
                      {detalle.comprobante_estado || 'Pendiente'}
                    </span>
                    {detalle.comprobante_subido_en && (
                      <span className="vt-comprobante-fecha">
                        Subido: {fmtDia(detalle.comprobante_subido_en)} {fmtHora(detalle.comprobante_subido_en)}
                      </span>
                    )}
                  </div>

                  {detalle.comprobante_estado === 'Rechazado' && detalle.comprobante_motivo && (
                    <p className="vt-comprobante-motivo">
                      Motivo enviado al cliente: {detalle.comprobante_motivo}
                    </p>
                  )}

                  <dl className="vt-det-grid vt-comprobante-datos">
                    <div>
                      <dt>Valor detectado por la IA</dt>
                      <dd>
                        {detalle.comprobante_valor !== null && detalle.comprobante_valor !== undefined
                          ? `$${Number(detalle.comprobante_valor).toLocaleString('es-CO')}`
                          : 'No identificado'}
                      </dd>
                    </div>
                    <div>
                      <dt>Total del pedido</dt>
                      <dd>${Number(detalle.valor_total || 0).toLocaleString('es-CO')}</dd>
                    </div>
                    <div>
                      <dt>¿Coincide con el total?</dt>
                      <dd>
                        {detalle.comprobante_coincide === true
                          ? 'Sí'
                          : detalle.comprobante_coincide === false
                            ? 'No — revisar antes de aprobar'
                            : 'No se pudo determinar'}
                      </dd>
                    </div>
                    <div>
                      <dt>Entidad</dt>
                      <dd>{detalle.comprobante_datos?.entidad || 'No identificada'}</dd>
                    </div>
                    <div>
                      <dt>Referencia</dt>
                      <dd>{detalle.comprobante_datos?.referencia || 'No identificada'}</dd>
                    </div>
                    <div>
                      <dt>Estado en el comprobante</dt>
                      <dd>{detalle.comprobante_datos?.estado_transaccion || 'No identificado'}</dd>
                    </div>
                    {detalle.comprobante_datos?.observaciones && (
                      <div className="vt-det-full">
                        <dt>Observaciones de la IA</dt>
                        <dd>{detalle.comprobante_datos.observaciones}</dd>
                      </div>
                    )}
                  </dl>

                  <ComprobanteImagen
                    ventaId={detalle.id}
                    version={`${detalle.comprobante_subido_en ?? ''}|${versionComprobante}`}
                    alt={`Comprobante de pago del pedido ${detalle.id}`}
                  />

                  <div className="vt-comprobante-acciones">
                    {esAdmin && detalle.comprobante_estado !== 'Aprobado' && detalle.comprobante_estado !== 'Rechazado' && (
                      <button
                        type="button"
                        className="btn-save"
                        disabled={procesandoComprobante}
                        onClick={() => void revisarComprobante(detalle, 'Aprobado')}
                      ><CheckIcon size={16} className="btn-ico" aria-hidden="true" />
                        {procesandoComprobante ? 'Guardando…' : 'Aprobar pago'}
                      </button>
                    )}
                    {esAdmin &&
                      detalle.estado === 'Registrado' &&
                      detalle.comprobante_estado !== 'Aprobado' &&
                      detalle.comprobante_estado !== 'Rechazado' && (
                      <button
                        type="button"
                        className="btn-cancel"
                        style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}
                        disabled={procesandoComprobante}
                        onClick={() => void revisarComprobante(detalle, 'Rechazado', MOTIVO_DEVOLUCION_DEFECTO)}
                      ><XIcon size={16} className="btn-ico" aria-hidden="true" />
                      {procesandoComprobante ? 'Guardando…' : 'Devolver comprobante'}
                      </button>
                    )}
                  </div>
                </>
              )}

              {requiereComprobante(detalle) && detalle.comprobante_estado !== 'Aprobado' && (
                <p className="vt-comprobante-aviso">
                  Pago electrónico: para confirmar el pago primero debe estar aprobado el comprobante.
                </p>
              )}
            </section>

            <section className="vt-det-sec">
              <h4>Productos</h4>
              <div className="vt-det-lineas">
                {(detalle.detalles ?? []).map((d, i) => (
                  <div className="vt-det-linea" key={`d${i}`}>
                    <span><b>{d?.cantidad ?? 0}</b> {d?.producto?.nombre ?? 'Producto'}</span>
                    <span className="vt-det-pu">${Number(d?.precio_unitario || 0).toLocaleString('es-CO')} c/u</span>
                    <strong>${Number(d?.subtotal || 0).toLocaleString('es-CO')}</strong>
                  </div>
                ))}
                {(detalle.promociones ?? []).map((p, i) => (
                  <div className="vt-det-linea" key={`p${i}`}>
                    <span>{p?.nombre} <span className="badge badge-info">Combo</span></span>
                  </div>
                ))}
              </div>
            </section>

            <div className="vt-det-total">
              <span>Total</span>
              <strong>${Number(detalle.valor_total || 0).toLocaleString('es-CO')}</strong>
            </div>

            </div>

            <div className="modal-actions">
              <Boton variante="volver" type="button" className="btn-cancel" onClick={() => setDetalleId(null)}>Cerrar</Boton>
            </div>
          </div>
        </div>
      )}

      {comprobanteASubir && (
        <ComprobanteModal
          ventaId={comprobanteASubir.id}
          numero={comprobanteASubir.id}
          onClose={() => setComprobanteASubir(null)}
          onSubido={(venta) => {
            setComprobanteASubir(null);

            // Refleja de inmediato el comprobante recién subido: así cambia la
            // versión y la imagen se vuelve a pedir sin esperar al listado.
            if (venta) {
              setItems((prev) =>
                prev.map((v) =>
                  v.id === venta.venta_id
                    ? {
                        ...v,
                        tiene_comprobante: venta.tiene_comprobante ?? true,
                        comprobante_estado: venta.comprobante_estado ?? 'Pendiente',
                        comprobante_motivo: venta.comprobante_motivo ?? null,
                        comprobante_datos: (venta.comprobante_datos ?? null) as Venta['comprobante_datos'],
                        comprobante_valor: venta.comprobante_valor ?? null,
                        comprobante_coincide: venta.comprobante_coincide ?? null,
                        comprobante_subido_en: venta.comprobante_subido_en ?? null,
                      }
                    : v,
                ),
              );
            }

            setVersionComprobante((v) => v + 1);
            void load();
          }}
        />
      )}

      {comprobanteARechazar && (
        <MotivoModal
          titulo={`Devolver el comprobante del pedido #${comprobanteARechazar.id}`}
          descripcion="Explica al cliente por qué no se acepta el comprobante (por ejemplo, porque el valor no coincide con el total). El cliente verá este motivo en Mis compras y podrá subir uno nuevo."
          confirmarTexto="Devolver comprobante"
          placeholder="Ej: el comprobante muestra $20.000 y el total del pedido es $35.000..."
          peligro
          onClose={() => setComprobanteARechazar(null)}
          onConfirm={(motivo) =>
            void revisarComprobante(comprobanteARechazar, 'Rechazado', motivo)
          }
        />
      )}

      {cambioMotivo && (
        <MotivoModal
          titulo={cambioMotivo.estado === 'Reembolsada'
            ? `Reembolsar el pedido #${cambioMotivo.id}`
            : `Cancelar el pedido #${cambioMotivo.id}`}
          descripcion={cambioMotivo.estado === 'Reembolsada'
            ? 'Indica por qué se devuelve el dinero. Quedará anotado el monto y el método de pago en el historial.'
            : 'Indica el motivo de la cancelación. Quedará registrado en el historial del pedido.'}
          confirmarTexto={cambioMotivo.estado === 'Reembolsada' ? 'Reembolsar' : 'Cancelar pedido'}
          peligro
          onClose={() => setCambioMotivo(null)}
          onConfirm={(motivo) => {
            const c = cambioMotivo;
            setCambioMotivo(null);
            updateEstado(c.id, c.estado, motivo);
          }}
        />
      )}
    </div>
  );
}