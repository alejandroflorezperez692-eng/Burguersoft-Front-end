import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SelectOscuro from '../../components/SelectOscuro';
import type { ChangeEvent, FormEvent, CSSProperties } from 'react';
import apiClient from '../../api/client';
import { useToast } from '../../components/Toast';
import AdminLoading from '../../components/AdminLoading';
import DataTable, { type DataTableColumn } from '../../components/DataTable';
import '../../styles/nu-admin.css';
import { useEscape } from '../../hooks/useEscape';
import { useAuth } from '../../hooks/useAuth';
import { normalizarRol } from '../../utils/roles';
import { mensajeError as mensajeErrorBase } from '../../utils/errores';
import { validarCamposVisibles } from '../../utils/validarCampos';
import Boton from '../../components/Boton';
import MensajeError from '../../components/MensajeError';
import { Plus as PlusIcon, RefreshCw as RefreshCwIcon, RotateCcw as RotateCcwIcon, Save as SaveIcon, Upload as UploadIcon, X as XIcon } from 'lucide-react';

interface Producto {
  id: number;
  nombre: string;
  valor: number | string;
  img: string | null;
  categoria: string | null;
  estado: string;
}

interface Promocion {
  id: number;
  nombre: string;
  descripcion: string | null;
  precio: number | string;
  imagen: string | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  estado: string;
  productos: Producto[];
}

type EstadoPromo = 'Activa' | 'Programada' | 'Inactiva' | 'Finalizada';

const TITULO_GRUPO: Record<EstadoPromo, string> = {
  Activa: 'Promociones activas',
  Programada: 'Aún no disponibles',
  Inactiva: 'Promociones inactivas',
  Finalizada: 'Promociones finalizadas',
};

const ETIQUETA: Record<EstadoPromo, string> = {
  Activa: 'Activa',
  Programada: 'Aún no disponible',
  Inactiva: 'Inactiva',
  Finalizada: 'Finalizada',
};

const emptyForm = {
  nombre: '', descripcion: '', precio: '',
  fecha_inicio: '', fecha_fin: '', estado: 'Activa',
};

const num = (v: unknown): number => Number(v) || 0;
const fmt = (n: number) => '$' + Math.round(n).toLocaleString('es-CO');
/** Nombre de promoción: sin números (se eliminan al escribir o pegar). */
const sinNumeros = (v: string) => v.replace(/\d/g, '');

const toArray = <T,>(v: unknown): T[] =>
  Array.isArray(v) ? (v as T[]) : ((v as { data?: T[] })?.data ?? []);

const imgValida = (img: string | null | undefined): boolean =>
  !!img && /^(https?:\/\/|data:|blob:|\/storage\/)/.test(img);

const precargarImagenes = (
  urls: (string | null | undefined)[],
  alAvanzar: (pct: number) => void
): Promise<unknown> => {
  const validas = urls.filter((u) => imgValida(u)).slice(0, 8) as string[];
  if (validas.length === 0) return Promise.resolve();

  let listas = 0;
  const cargas = validas.map(
    (src) =>
      new Promise<void>((resolve) => {
        const im = new Image();
        const fin = () => {
          listas += 1;
          alAvanzar(40 + Math.round((60 * listas) / validas.length));
          resolve();
        };
        im.onload = fin;
        im.onerror = fin;
        im.src = src;
      })
  );

  return Promise.race([Promise.all(cargas), new Promise((res) => setTimeout(res, 6000))]);
};

const aISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const hoyLocal = () => aISO(new Date());

const MAX_DIAS_ADELANTE = 365;
const fechaMasDias = (dias: number) => {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return aISO(d);
};

const fechaLegible = (f?: string | null) =>
  f
    ? new Date(f.slice(0, 10) + 'T00:00:00').toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })
    : '';

const estadoPromo = (p: Promocion): EstadoPromo => {
  if (p.estado === 'Inactiva') return 'Inactiva';
  if (p.estado === 'Finalizada') return 'Finalizada';
  const fin = p.fecha_fin?.slice(0, 10);
  if (fin && fin < hoyLocal()) return 'Finalizada';
  const ini = p.fecha_inicio?.slice(0, 10);
  if (ini && ini > hoyLocal()) return 'Programada';
  return 'Activa';
};

const mensajeError = (err: unknown, porDefecto: string): string => mensajeErrorBase(err, porDefecto);

function CardImg({ img, nombre }: { img: string | null; nombre: string }) {
  const [error, setError] = useState(false);
  if (!imgValida(img) || error) {
    return <div className="mn-card-noimg">{(nombre || '?').charAt(0).toUpperCase()}</div>;
  }
  return (
    <img
      className="mn-card-img"
      src={img ?? ''}
      alt={nombre}
      loading="lazy"
      decoding="async"
      onError={() => setError(true)}
    />
  );
}

function PromoFilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  const [modoOscuro, setModoOscuro] = useState(() => document.body.classList.contains('dark-mode'));
  const [abierto, setAbierto] = useState(false);
  const [filtro, setFiltro] = useState('');
  const contenedorRef = useRef<HTMLDivElement>(null);
  const opcionesFiltradas = useMemo(() => {
    const normalizarTexto = (texto: string) =>
      texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const consulta = normalizarTexto(filtro.trim());
    return consulta
      ? options.filter((option) => normalizarTexto(option.label).includes(consulta))
      : options;
  }, [options, filtro]);

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setModoOscuro(document.body.classList.contains('dark-mode'));
    });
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

  if (!modoOscuro) {
    return (
      <SelectOscuro aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </SelectOscuro>
    );
  }

  const seleccionada = options.find((option) => option.value === value);
  const id = `promo-filter-${label.toLowerCase().replace(/\s+/g, '-')}`;

  return (
    <div className="pm-filter-select" ref={contenedorRef}>
      <button
        type="button"
        className="pm-filter-select-trigger"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={`${id}-options`}
        onClick={() => {
          setFiltro('');
          setAbierto((actual) => !actual);
        }}
      >
        <span>{seleccionada?.label ?? ''}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M2 4l4 4 4-4" />
        </svg>
      </button>
      {abierto && (
        <div id={`${id}-options`} className="pm-filter-select-options">
          <input
            type="search"
            className="pm-filter-select-search"
            value={filtro}
            onChange={(event) => setFiltro(event.target.value)}
            placeholder="Buscar..."
            aria-label={`Buscar en ${label}`}
            autoComplete="off"
            maxLength={100}
          />
          <div role="listbox" aria-label={label}>
            {opcionesFiltradas.map((option) => (
              <button
                type="button"
                key={option.value}
                className="pm-filter-select-option"
                role="option"
                aria-selected={option.value === value}
                onClick={() => {
                  onChange(option.value);
                  setAbierto(false);
                }}
              >
                {option.label}
              </button>
            ))}
            {opcionesFiltradas.length === 0 && (
              <div className="pm-filter-select-empty">Sin resultados</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function PromoDatePicker({
  id,
  label,
  value,
  min,
  max,
  onChange,
  style,
}: {
  id: string;
  label: string;
  value: string;
  min?: string;
  max?: string;
  onChange: (value: string) => void;
  style?: CSSProperties;
}) {
  
  const [abierto, setAbierto] = useState(false);
  const contenedorRef = useRef<HTMLDivElement>(null);
  const fechaInicial = value ? new Date(`${value}T00:00:00`) : new Date();
  const [mesVisible, setMesVisible] = useState(() => new Date(fechaInicial.getFullYear(), fechaInicial.getMonth(), 1));

  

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
    <div className="compras-date-picker pm-date-picker" ref={contenedorRef}>
      <button
        id={id}
        type="button"
        className="compras-date-trigger"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={abierto}
        style={{ ...style, width: '100%', height: 44, padding: '0 13px' }}
        onClick={() => {
          if (!abierto) {
            const fecha = value ? new Date(`${value}T00:00:00`) : new Date();
            setMesVisible(new Date(fecha.getFullYear(), fecha.getMonth(), 1));
          }
          setAbierto((actual) => !actual);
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
                  onClick={() => {
                    onChange(fecha);
                    setAbierto(false);
                  }}
                >
                  {dia}
                </button>
              );
            })}
          </div>
          <div className="compras-calendar-footer">
            <Boton variante="eliminar" type="button" onClick={() => { onChange(''); setAbierto(false); }}>Borrar</Boton>
            <Boton variante="hoy" type="button" onClick={() => {
              const hoy = aISO(new Date());
              if ((!min || hoy >= min) && (!max || hoy <= max)) onChange(hoy);
              setAbierto(false);
            }}>Hoy</Boton>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PromocionesAdmin() {
  const [promos, setPromos] = useState<Promocion[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [loading, setLoading] = useState(true);
  const [progreso, setProgreso] = useState(10);
  const [vista, setVista] = useState<'tarjetas' | 'lista'>(() => {
    try {
      return localStorage.getItem('promosAdminVista') === 'lista' ? 'lista' : 'tarjetas';
    } catch {
      return 'tarjetas';
    }
  });

  const { user } = useAuth();
  const esAdmin = normalizarRol(user?.role) === 'admin';

  useEffect(() => {
    try {
      localStorage.setItem('promosAdminVista', vista);
    } catch {
      
    }
  }, [vista]);
  const [guardando, setGuardando] = useState(false);
  

  const [intentado, setIntentado] = useState(false);
  const [buscar, setBuscar] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroProducto, setFiltroProducto] = useState('');
  const [filtroAhorro, setFiltroAhorro] = useState('');

  const [buscarProd, setBuscarProd] = useState('');
  const [eliminar, setEliminar] = useState<Promocion | null>(null);
  const [mostrarForm, setMostrarForm] = useState(false);

  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [seleccion, setSeleccion] = useState<number[]>([]);
  const [descuento, setDescuento] = useState('0');
  const [precioManual, setPrecioManual] = useState(false);
  const [descManual, setDescManual] = useState(false);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [imgActual, setImgActual] = useState(false);
  const [fechasOrig, setFechasOrig] = useState({ inicio: '', fin: '' });

  const fileRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();

  const hayFiltros = buscar !== '' || filtroEstado !== '' || filtroProducto !== '' || filtroAhorro !== '';

  const limpiarFiltros = () => {
    setBuscar('');
    setFiltroEstado('');
    setFiltroProducto('');
    setFiltroAhorro('');
  };

const cargar = useCallback(async () => {
  setLoading(true);
  setProgreso(10);
  try {
    const [r1, r2] = await Promise.all([
      apiClient.get('/promociones'),
      apiClient.get('/productos'),
    ]);
    const lista = toArray<Promocion>(r1.data);
    setPromos(lista);
    setProductos(toArray<Producto>(r2.data));
    setProgreso(40);
    await precargarImagenes(lista.map((p) => p.imagen), setProgreso);
  } catch {
    showToast('No se pudieron cargar las promociones', true);
    setPromos([]);
    setProductos([]);
  } finally {
    setProgreso(100);
    setLoading(false);
  }
}, []);
  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    if (!archivo) return;
    const url = URL.createObjectURL(archivo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [archivo]);

  const mapaProd = useMemo(() => new Map(productos.map((p) => [p.id, p])), [productos]);

  const prodsSel = useMemo(
    () => seleccion.map((id) => mapaProd.get(id)).filter((p): p is Producto => !!p),
    [seleccion, mapaProd],
  );

  const sumaNormal = useMemo(() => prodsSel.reduce((s, p) => s + num(p.valor), 0), [prodsSel]);
  const pct = Math.min(90, Math.max(0, num(descuento)));
  const precioSugerido = Math.round(sumaNormal * (1 - pct / 100));
  const precioForm = num(form.precio);
  const ahorroForm = sumaNormal - precioForm;

  const hoy = hoyLocal();
  const maxFecha = fechaMasDias(MAX_DIAS_ADELANTE);

  const errorFechas = useMemo(() => {
    const revisar = (v: string, original: string, nombre: string) => {
      if (!v || v === original) return '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return `${nombre} no es válida`;
      if (v < hoy) return `${nombre} no puede ser anterior a hoy`;
      if (v > maxFecha) return `${nombre} no puede pasar del ${fechaLegible(maxFecha)}`;
      return '';
    };
    const { fecha_inicio: ini, fecha_fin: fin } = form;
    return (
      revisar(ini, fechasOrig.inicio, 'La fecha de inicio') ||
      revisar(fin, fechasOrig.fin, 'La fecha fin') ||
      (ini && fin && fin < ini ? 'La fecha fin no puede ser anterior a la fecha de inicio' : '')
    );
  }, [form.fecha_inicio, form.fecha_fin, fechasOrig, hoy, maxFecha]);

  const descripcionAuto = useMemo(() => {
    if (!prodsSel.length) return '';
    const t = 'Incluye: ' + prodsSel.map((p) => p.nombre).join(' + ');
    return t.length > 255 ? t.slice(0, 254) + '…' : t;
  }, [prodsSel]);

  useEffect(() => {
    if (precioManual) return;
    setForm((f) => ({ ...f, precio: prodsSel.length ? String(precioSugerido) : '' }));
  }, [precioManual, precioSugerido, prodsSel.length]);

  useEffect(() => {
    if (descManual) return;
    setForm((f) => ({ ...f, descripcion: descripcionAuto }));
  }, [descManual, descripcionAuto]);

  
  const grupos = useMemo(() => {
    const visibles = promos.filter((p) => {
      if (buscar && !p.nombre.toLowerCase().includes(buscar.toLowerCase())) return false;
      if (filtroEstado && estadoPromo(p) !== filtroEstado) return false;
      if (filtroProducto && !(p.productos ?? []).some((x) => String(x.id) === filtroProducto)) return false;
      if (filtroAhorro) {
        const normal = (p.productos ?? []).reduce((s, x) => s + num(x.valor), 0);
        const conAhorro = normal - num(p.precio) > 0;
        if (filtroAhorro === 'con' && !conAhorro) return false;
        if (filtroAhorro === 'sin' && conAhorro) return false;
      }
      return true;
    });
    const orden: EstadoPromo[] = ['Activa', 'Programada', 'Inactiva', 'Finalizada'];
    return orden
      .map((e) => [e, visibles.filter((p) => estadoPromo(p) === e)] as [EstadoPromo, Promocion[]])
      .filter(([, lista]) => lista.length > 0);
  }, [promos, buscar, filtroEstado, filtroProducto, filtroAhorro]);

  const activas = useMemo(() => promos.filter((p) => estadoPromo(p) === 'Activa').length, [promos]);

  const listaProd = useMemo(() => {
    const fil = buscarProd.toLowerCase().trim();
    return productos.filter(
      (p) => !fil || p.nombre.toLowerCase().includes(fil) || (p.categoria ?? '').toLowerCase().includes(fil),
    );
  }, [productos, buscarProd]);

  const toggleProd = (id: number) =>
    setSeleccion((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const cambiarDescuento = (e: ChangeEvent<HTMLInputElement>) => {
    setDescuento(e.target.value.replace(/\D/g, '').slice(0, 2));
    setPrecioManual(false);
  };

  const cambiarPrecio = (e: ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, precio: e.target.value.replace(/\D/g, '').slice(0, 9) }));
    setPrecioManual(true);
  };

  const cambiarDescripcion = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, descripcion: e.target.value }));
    setDescManual(true);
  };

  const elegirArchivo = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    if (!f) return;
    const tiposImagen = ['image/jpeg', 'image/png', 'image/webp'];
    if (!tiposImagen.includes(f.type)) {
      showToast('El archivo debe ser una imagen JPG, PNG o WEBP.', true);
      e.target.value = '';
      return;
    }
    if (f.size > 4 * 1024 * 1024) {
      showToast('La imagen no puede superar los 4 MB.', true);
      e.target.value = '';
      return;
    }
    setArchivo(f);
    setImgActual(false);
  };

  const limpiarFormulario = () => {
    setIntentado(false);
    setForm(emptyForm);
    setEditId(null);
    setSeleccion([]);
    setDescuento('0');
    setPrecioManual(false);
    setDescManual(false);
    setBuscarProd('');
    setArchivo(null);
    setPreview(null);
    setImgActual(false);
    setFechasOrig({ inicio: '', fin: '' });
    if (fileRef.current) fileRef.current.value = '';
    setMostrarForm(false);
  };

  const prepararEdicion = (p: Promocion) => {
    setIntentado(false);
    setEditId(p.id);
    setForm({
      nombre: p.nombre ?? '',
      descripcion: p.descripcion ?? '',
      precio: String(Math.round(num(p.precio))),
      fecha_inicio: p.fecha_inicio?.slice(0, 10) ?? '',
      fecha_fin: p.fecha_fin?.slice(0, 10) ?? '',
      estado: p.estado === 'Inactiva' ? 'Inactiva' : 'Activa',
    });
    setFechasOrig({ inicio: p.fecha_inicio?.slice(0, 10) ?? '', fin: p.fecha_fin?.slice(0, 10) ?? '' });
    setSeleccion((p.productos ?? []).map((x) => x.id));
    setDescuento('0');
    setPrecioManual(true);
    setDescManual(true);
    setBuscarProd('');
    setArchivo(null);
    setPreview(imgValida(p.imagen) ? p.imagen : null);
    setImgActual(!!p.imagen);
    if (fileRef.current) fileRef.current.value = '';
    setMostrarForm(false);
  };

  
  const errores = {
    nombre: form.nombre.trim().length < 2 || form.nombre.trim().length > 100 || /[<>]/.test(form.nombre) || /\d/.test(form.nombre),
    productos: seleccion.length === 0,
    precio: precioForm <= 0 || precioForm > 999999999,
    fechas: !!errorFechas,
    imagen: !preview,
  };

  const rojo = (malo: boolean): CSSProperties | undefined =>
    intentado && malo
      ? { borderColor: 'var(--danger)', boxShadow: '0 0 0 3px rgba(192, 57, 43, 0.12)' }
      : undefined;

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!validarCamposVisibles()) return;
    if (form.nombre.trim().length < 2 || form.nombre.trim().length > 100 || /[<>]/.test(form.nombre) || /\d/.test(form.nombre)) {
      showToast('El nombre debe tener entre 2 y 100 caracteres, sin números y sin < o >', true);
      return;
    }
    if (seleccion.length === 0) { showToast('Selecciona al menos un producto', true); return; }
    if (precioForm <= 0 || precioForm > 999999999) { showToast('Ingresa un precio entre $1 y $999.999.999', true); return; }
    if (form.descripcion.length > 255) { showToast('La descripción no puede superar los 255 caracteres', true); return; }
    if (!form.estado) { showToast('Selecciona un estado para la promoción', true); return; }
    if (errorFechas) { showToast(errorFechas, true); return; }
    if (!preview) { showToast('Selecciona una imagen para la promoción', true); return; }

    const fd = new FormData();
    fd.append('nombre', form.nombre.trim());
    fd.append('descripcion', form.descripcion.trim());
    fd.append('precio', String(precioForm));
    fd.append('fecha_inicio', form.fecha_inicio);
    fd.append('fecha_fin', form.fecha_fin);
    fd.append('estado', form.estado);
    seleccion.forEach((id) => fd.append('productos_ids[]', String(id)));
    if (archivo) fd.append('imagen', archivo);

    setGuardando(true);
    try {
      if (editId) {
        fd.append('_method', 'PUT');
        await apiClient.post(`/promociones/${editId}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      } else {
        await apiClient.post('/promociones', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      }
      showToast(editId ? 'Promoción actualizada' : 'Promoción creada');
      limpiarFormulario();
      await cargar();
    } catch (err) {
      showToast(mensajeError(err, 'No se pudo guardar la promoción'), true);
    } finally {
      setGuardando(false);
    }
  };

  const confirmarEliminar = async () => {
    if (!eliminar) return;
    const p = eliminar;
    setEliminar(null);
    try {
      const { data } = await apiClient.delete(`/promociones/${p.id}`);
      showToast(data?.message ?? 'Promoción eliminada');
      if (editId === p.id) limpiarFormulario();
      await cargar();
    } catch (err) {
      showToast(mensajeError(err, 'No se pudo eliminar la promoción'), true);
    }
  };

  const panelFormulario = (
    <div className="mn-form-panel" style={{ marginBottom: 0, border: 0, boxShadow: 'none' }}>
      <div className="mn-form-header">
        <h3>{editId ? 'Editar promoción' : 'Nueva promoción'}</h3>
        <button type="button" className="mn-form-cerrar" onClick={limpiarFormulario} aria-label="Cerrar">×</button>
      </div>

      <form onSubmit={guardar} noValidate>
        <div className="mn-form-body">
          <div className="mn-form-grid">

            <div className="mn-form-left">
              <div className="mn-field">
                <label htmlFor="pm-nombre">Nombre <span className="mn-req">*</span></label>
                <input id="pm-nombre" style={rojo(errores.nombre)} type="text" required minLength={2} maxLength={100} placeholder="Ej: Combo Familiar"
                  value={form.nombre}
                  onKeyDown={(e) => {
                    if (e.key.length === 1 && /\d/.test(e.key)) e.preventDefault();
                  }}
                  onChange={(e) => setForm((f) => ({ ...f, nombre: sinNumeros(e.target.value) }))} />
              </div>

              <div className="mn-field">
                <label>
                  Productos del combo <span className="mn-req">*</span>
                  <span className="pm-count">{seleccion.length} {seleccion.length === 1 ? 'seleccionado' : 'seleccionados'}</span>
                </label>
                <input type="text" placeholder="Buscar producto o categoría..."
                  value={buscarProd} onChange={(e) => setBuscarProd(e.target.value)}  maxLength={100}/>
                <div className="pm-picker" style={rojo(errores.productos)}>
                  {listaProd.length === 0 ? (
                    <div className="pm-picker-empty">No se encontraron productos</div>
                  ) : (
                    listaProd.map((p) => {
                      const on = seleccion.includes(p.id);
                      return (
                        <label key={p.id} className={`pm-prod${on ? ' on' : ''}`}>
                          <input type="checkbox" checked={on} onChange={() => toggleProd(p.id)} />
                          <span className="pm-prod-name">{p.nombre}</span>
                          <span className="pm-prod-cat">{p.categoria ?? ''}</span>
                          <span className="pm-prod-price">{fmt(num(p.valor))}</span>
                        </label>
                      );
                    })
                  )}
                </div>
                {intentado && errores.productos && <MensajeError>Selecciona al menos un producto para el combo.</MensajeError>}
              </div>

              <div className="mn-row-3">
                <div className="mn-field">
                  <label>Precio normal</label>
                  <div className="pm-readonly">{fmt(sumaNormal)}</div>
                </div>
                <div className="mn-field">
                  <label htmlFor="pm-desc-pct">Descuento (%)</label>
                  <input id="pm-desc-pct" type="text" inputMode="numeric" maxLength={3} pattern="[0-9]{1,3}" title="Porcentaje entre 0 y 100" placeholder="0"
                    value={descuento} onChange={cambiarDescuento} />
                </div>
                <div className="mn-field">
                  <label htmlFor="pm-precio">Precio del combo <span className="mn-req">*</span></label>
                  <input id="pm-precio" style={rojo(errores.precio)} type="text" inputMode="numeric" required maxLength={9} placeholder="$ 0"
                    value={form.precio ? Number(form.precio).toLocaleString('es-CO') : ''}
                    onChange={cambiarPrecio} />
                </div>
              </div>

              <div className="pm-hint">
                {seleccion.length === 0 ? (
                  'Elige los productos y el precio se calcula solo.'
                ) : precioManual ? (
                  <>
                    Precio escrito a mano.{' '}
                    <button type="button" className="pm-link" onClick={() => setPrecioManual(false)}><RotateCcwIcon size={16} className="btn-ico" aria-hidden="true" />
                      Usar el sugerido ({fmt(precioSugerido)})
                    </button>
                  </>
                ) : (
                  'Precio calculado: suma de los productos menos el descuento.'
                )}
                {seleccion.length > 0 && ahorroForm > 0 && (
                  <strong className="pm-ok"> · El cliente ahorra {fmt(ahorroForm)}</strong>
                )}
                {seleccion.length > 0 && precioForm > 0 && ahorroForm < 0 && (
                  <strong className="pm-warn"> · Cuesta más que comprar por separado</strong>
                )}
              </div>

              <div className="mn-row-3">
                <div className="mn-field">
                  <label htmlFor="pm-ini">Fecha inicio</label>
                  <PromoDatePicker id="pm-ini" label="Fecha inicio" style={rojo(errores.fechas)}
                    value={form.fecha_inicio} min={hoy} max={maxFecha}
                    onChange={(value) => setForm((current) => ({ ...current, fecha_inicio: value }))} />
                </div>
                <div className="mn-field">
                  <label htmlFor="pm-fin">Fecha fin</label>
                  <PromoDatePicker id="pm-fin" label="Fecha fin" style={rojo(errores.fechas)}
                    value={form.fecha_fin}
                    min={form.fecha_inicio && form.fecha_inicio > hoy ? form.fecha_inicio : hoy} max={maxFecha}
                    onChange={(value) => setForm((current) => ({ ...current, fecha_fin: value }))} />
                </div>
                <div className="mn-field">
                  <label>Estado <span className="mn-req">*</span></label>
                  <PromoFilterSelect
                    label="Estado"
                    value={form.estado}
                    onChange={(value) => setForm((current) => ({ ...current, estado: value }))}
                    options={[
                      { value: 'Activa', label: 'Activa' },
                      { value: 'Inactiva', label: 'Inactiva' },
                    ]}
                  />
                </div>
              </div>

              {intentado && errorFechas && (
                <MensajeError>{errorFechas}</MensajeError>
              )}

              <div className="mn-field">
                <label htmlFor="pm-desc">Descripción</label>
                <textarea id="pm-desc" maxLength={255} placeholder="Se llena sola al elegir los productos…"                  value={form.descripcion} onChange={cambiarDescripcion} />
                <div className="pm-desc-bar">
                  {descManual && seleccion.length > 0 ? (
                    <button type="button" className="pm-link" onClick={() => setDescManual(false)}><RefreshCwIcon size={16} className="btn-ico" aria-hidden="true" />
                      ↻ Generar descripción automática
                    </button>
                  ) : <span />}
                  <span className="mn-counter">{form.descripcion.length}/255</span>
                </div>
              </div>
            </div>

            <div className="mn-form-right">
              <div className="mn-field" data-campo-error-propio="true">
                <label>Imagen de la promoción <span className="mn-req">*</span></label>
                <div className={`mn-upload${preview ? ' has-img' : ''}${intentado && errores.imagen ? ' campo-error' : ''}`} style={rojo(errores.imagen)} onClick={() => fileRef.current?.click()}>
                  {preview ? (
                    <img className="mn-upload-img" src={preview} alt="Vista previa" />
                  ) : (
                    <div className="mn-upload-empty">
                      <svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor"
                        strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="3" width="18" height="18" rx="3" />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <path d="M21 15l-5-5L5 21" />
                      </svg>
                      <strong>Haz clic para subir una imagen</strong>
                      <small>PNG, JPG o WEBP · máx. 4 MB</small>
                    </div>
                  )}
                </div>
                <div className="mn-upload-bar">
                  <span className="mn-upload-name">
                    {archivo ? archivo.name : imgActual ? 'Imagen actual' : 'Ningún archivo seleccionado'}
                  </span>
                  <button type="button" className="mn-btn-pick" onClick={() => fileRef.current?.click()}><UploadIcon size={16} className="btn-ico" aria-hidden="true" />
                    {preview ? 'Cambiar' : 'Seleccionar'}
                  </button>
                </div>
                <input ref={fileRef} className="mn-file-input" type="file" accept="image/*" onChange={elegirArchivo} />
                {intentado && errores.imagen && <MensajeError>Selecciona una imagen para la promoción.</MensajeError>}
              </div>
            </div>

          </div>
        </div>

        <div className="mn-form-footer">
          <button type="submit" className="mn-btn-submit" disabled={guardando}><SaveIcon size={16} className="btn-ico" aria-hidden="true" />
            {guardando ? 'Guardando…' : editId ? 'Guardar cambios' : 'Guardar Promoción'}
          </button>
          <Boton variante="cancelar" type="button" className="mn-btn-cancel" onClick={limpiarFormulario}>Cancelar</Boton>
        </div>
      </form>
    </div>
  );

  useEscape([
    [!!eliminar, () => setEliminar(null)],
    [mostrarForm || editId !== null, limpiarFormulario],
  ]);

  const columnas: DataTableColumn<Promocion>[] = [
    {
      id: 'promocion',
      header: 'Promoción',
      accessor: (p) => p.nombre,
      cell: (p) => (
        <div className="mn-table-prod">
          <div className="mn-table-img"><CardImg img={p.imagen} nombre={p.nombre} /></div>
          <strong>{p.nombre}</strong>
        </div>
      ),
    },
    {
      id: 'descripcion',
      header: 'Descripción',
      accessor: (p) => p.descripcion ?? '',
      cell: (p) => <span className="mn-table-desc">{p.descripcion || '—'}</span>,
    },
    {
      id: 'productos',
      header: 'Productos',
      accessor: (p) => (p.productos ?? []).map((x) => x.nombre).join(', '),
      cell: (p) => (
        <div className="pm-chips" style={{ margin: 0 }}>
          {(p.productos ?? []).map((x) => <span key={x.id} className="pm-chip">{x.nombre}</span>)}
        </div>
      ),
    },
    {
      id: 'vigencia',
      header: 'Vigencia',
      accessor: (p) => {
        if (!p.fecha_inicio && !p.fecha_fin) return '';
        return `${fechaLegible(p.fecha_inicio)}${p.fecha_inicio && p.fecha_fin ? ' → ' : ''}${fechaLegible(p.fecha_fin)}`;
      },
      cell: (p) => (
        <span className="pm-dates" style={{ whiteSpace: 'nowrap' }}>
          {fechaLegible(p.fecha_inicio)}
          {p.fecha_inicio && p.fecha_fin ? ' → ' : ''}
          {fechaLegible(p.fecha_fin)}
          {!p.fecha_inicio && !p.fecha_fin && '—'}
        </span>
      ),
    },
    {
      id: 'precio',
      header: 'Precio',
      accessor: (p) => num(p.precio),
      exportValue: (p) => fmt(num(p.precio)),
      align: 'right',
      cell: (p) => {
        const normal = (p.productos ?? []).reduce((s, x) => s + num(x.valor), 0);
        const ahorro = normal - num(p.precio);
        return (
          <span className="mn-table-price">
            {fmt(num(p.precio))}
            {ahorro > 0 && <span className="pm-old">{fmt(normal)}</span>}
            {ahorro > 0 && <div className="pm-save">Ahorras {fmt(ahorro)}</div>}
          </span>
        );
      },
    },
    {
      id: 'estado',
      header: 'Estado',
      accessor: (p) => ETIQUETA[estadoPromo(p)],
      cell: (p) => {
        const estado = estadoPromo(p);
        return <span className={`mn-card-estado mn-estado-${estado}`}>{ETIQUETA[estado]}</span>;
      },
    },
    ...(esAdmin
      ? [{
          id: 'acciones',
          header: 'Acciones',
          accessor: () => '',
          sortable: false,
          searchable: false,
          exportable: false,
          align: 'center' as const,
          width: 190,
          cell: (p: Promocion) => (
            <div className="mn-card-actions mn-card-actions-inline">
              <Boton variante="editar" type="button" className="mn-btn-edit" onClick={() => prepararEdicion(p)} data-tooltip="Editar">Editar</Boton>
              <Boton variante="eliminar" type="button" className="mn-btn-del" onClick={() => setEliminar(p)} data-tooltip="Eliminar">Eliminar</Boton>
            </div>
          ),
        }]
      : []),
  ];
  
  if (loading) {
    return <AdminLoading texto="Cargando promociones" subtexto="Armando tus combos" progreso={progreso} />;
  }

  return (
    <div className="page-inner mn-page">
      <div className="page-header">
        <div>
          <h1>Combos y promociones</h1>
          <p className="subtitulo">{activas} {activas === 1 ? 'promoción activa' : 'promociones activas'}</p>
        </div>
        {esAdmin && (
          <button
            type="button"
            className="btn-primary"
            onClick={() => (mostrarForm ? limpiarFormulario() : setMostrarForm(true))}
          >
            {mostrarForm ? <><XIcon size={16} className="btn-ico" aria-hidden="true" />Cancelar</> : <><PlusIcon size={16} className="btn-ico" aria-hidden="true" />Añadir promoción</>}
          </button>
        )}
      </div>

      {(mostrarForm || editId !== null) && (
        <div className="mn-modal-overlay">
          <div
            className="mn-modal-box"
            style={{ maxWidth: 980, width: '95%', maxHeight: '92vh', overflowY: 'auto', padding: 0, textAlign: 'left' }}
          >
            {panelFormulario}
          </div>
        </div>
      )}

      <div className="mn-toolbar" style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 12 }}>
        
        {/* Fila 1: Búsqueda y Vista */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div className="mn-search-wrap" style={{ flex: 1, minWidth: 250, marginBottom: 0 }}>
            <svg className="mn-search-icon" viewBox="0 0 24 24" width="18" height="18" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input className="mn-search" type="text" placeholder="Buscar promoción..." value={buscar} onChange={(e) => setBuscar(e.target.value)}  maxLength={100}/>
          </div>

          <div className="mn-view-toggle" role="group" aria-label="Cambiar vista">
            <button type="button" className={vista === 'lista' ? 'active' : ''}
              onClick={() => setVista('lista')} title="Vista de lista" data-tooltip="Vista de lista" aria-pressed={vista === 'lista'}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
                strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="18" x2="20" y2="18" />
              </svg>
            </button>
            <button type="button" className={vista === 'tarjetas' ? 'active' : ''}
              onClick={() => setVista('tarjetas')} title="Vista de tarjetas" data-tooltip="Vista de tarjeta" aria-pressed={vista === 'tarjetas'}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
                strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="4" y="4" width="7" height="7" rx="1" /><rect x="13" y="4" width="7" height="7" rx="1" />
                <rect x="4" y="13" width="7" height="7" rx="1" /><rect x="13" y="13" width="7" height="7" rx="1" />
              </svg>
            </button>
          </div>
        </div>

        
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="form-group" style={{ marginBottom: 0, minWidth: 190 }}>
            <label>Estado</label>
            <PromoFilterSelect
              label="Estado"
              value={filtroEstado}
              onChange={setFiltroEstado}
              options={[
                { value: '', label: 'Todos los estados' },
                { value: 'Activa', label: 'Activa' },
                { value: 'Programada', label: 'Aún no disponible' },
                { value: 'Inactiva', label: 'Inactiva' },
                { value: 'Finalizada', label: 'Finalizada' },
              ]}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0, minWidth: 210 }}>
            <label>Producto incluido</label>
            <PromoFilterSelect
              label="Producto incluido"
              value={filtroProducto}
              onChange={setFiltroProducto}
              options={[
                { value: '', label: 'Todos los productos' },
                ...productos.map((producto) => ({ value: String(producto.id), label: producto.nombre })),
              ]}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0, minWidth: 190 }}>
            <label>Descuento</label>
            <PromoFilterSelect
              label="Descuento"
              value={filtroAhorro}
              onChange={setFiltroAhorro}
              options={[
                { value: '', label: 'Todas' },
                { value: 'con', label: 'Con ahorro' },
                { value: 'sin', label: 'Sin ahorro' },
              ]}
            />
          </div>

          {hayFiltros && (
            <Boton variante="limpiar" type="button" className="btn-cancel" onClick={limpiarFiltros} style={{ height: 42 }}>Limpiar filtros</Boton>
          )}
        </div>
      </div>

      {loading ? (
        <AdminLoading area texto="Cargando promociones" subtexto="Armando tus combos" />
      ) : grupos.length === 0 ? (
        <div className="mn-empty">
          No se encontraron promociones{hayFiltros ? ' con los filtros seleccionados' : ''}.
        </div>
      ) : vista === 'lista' ? (
        <DataTable
          columnas={columnas}
          datos={grupos.flatMap(([, lista]) => lista)}
          obtenerId={(p) => p.id}
          tituloExportar="Combos y Promociones"
          archivoExportar="promociones"
          etiqueta="promoción"
          etiquetaPlural="promociones"
          busqueda={false}
          mensajeVacio="No se encontraron promociones"
          minWidth={1000}
          classNameFila={(p) => (['Inactiva', 'Finalizada'].includes(estadoPromo(p)) ? 'fila-inactiva' : undefined)}
        />
      ) : (
        <div className="mn-container">
          {grupos.map(([estado, lista]) => (
            <section key={estado}>
              <div className="mn-cat-header">
                <div className="mn-cat-name">{TITULO_GRUPO[estado]}</div>
                <div className="mn-cat-count">{lista.length} {lista.length === 1 ? 'promoción' : 'promociones'}</div>
              </div>
              <div className="mn-grid">
                {lista.map((p) => {
                  const normal = (p.productos ?? []).reduce((s, x) => s + num(x.valor), 0);
                  const ahorro = normal - num(p.precio);
                  return (
                    <article key={p.id} className={`mn-card${estado === 'Inactiva' || estado === 'Finalizada' ? ' agotado' : ''}`}>
                      <div className="mn-card-imgwrap"><CardImg img={p.imagen} nombre={p.nombre} /></div>
                      <div className="mn-card-body">
                        <div className="mn-card-name">{p.nombre}</div>
                        <div className="mn-card-desc">{p.descripcion || ''}</div>
                        {(p.productos ?? []).length > 0 && (
                          <div className="pm-chips">
                            {p.productos.map((x) => <span key={x.id} className="pm-chip">{x.nombre}</span>)}
                          </div>
                        )}
                        {(p.fecha_inicio || p.fecha_fin) && (
                          <div className="pm-dates">
                            {fechaLegible(p.fecha_inicio)}
                            {p.fecha_inicio && p.fecha_fin ? ' → ' : ''}
                            {fechaLegible(p.fecha_fin)}
                          </div>
                        )}
                        {estado === 'Programada' && (
                          <div className="pm-soon">Disponible desde el {fechaLegible(p.fecha_inicio)}</div>
                        )}
                        <div className="mn-card-meta">
                          <div className="mn-card-price">
                            {fmt(num(p.precio))}
                            {ahorro > 0 && <span className="pm-old">{fmt(normal)}</span>}
                          </div>
                          <span className={`mn-card-estado mn-estado-${estado}`}>{ETIQUETA[estado]}</span>
                        </div>
                        {ahorro > 0 && <div className="pm-save">Ahorras {fmt(ahorro)}</div>}
                      </div>
                      {esAdmin && (
                        <div className="mn-card-actions">
                          <Boton variante="editar" type="button" className="mn-btn-edit" onClick={() => prepararEdicion(p)} data-tooltip="Editar">Editar</Boton>
                          <Boton variante="eliminar" type="button" className="mn-btn-del" onClick={() => setEliminar(p)} data-tooltip="Eliminar">Eliminar</Boton>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {eliminar && (
        <div className="mn-modal-overlay" onClick={() => setEliminar(null)}>
          <div className="mn-modal-box" onClick={(e) => e.stopPropagation()}>
            <p>¿Eliminar "{eliminar.nombre}"? Esta acción no se puede deshacer.</p>
            <div className="mn-modal-actions">
              <Boton variante="cancelar" type="button" className="mn-btn-cancel" onClick={() => setEliminar(null)}>Cancelar</Boton>
              <Boton variante="eliminar" type="button" className="mn-btn-confirm" onClick={confirmarEliminar}>Sí, eliminar</Boton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}