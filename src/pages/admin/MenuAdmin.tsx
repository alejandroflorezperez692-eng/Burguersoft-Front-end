import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, CSSProperties } from 'react';
import apiClient from '../../api/client';
import { useToast } from '../../components/Toast';
import AdminLoading from '../../components/AdminLoading';
import '../../styles/nu-admin.css';
import { useEscape } from '../../hooks/useEscape';
import { useAuth } from '../../hooks/useAuth';
import { normalizarRol } from '../../utils/roles';
import { validarCamposVisibles } from '../../utils/validarCampos';
import { mensajeError as mensajeErrorBase } from '../../utils/errores';
import { categoriaSinExtras } from '../../utils/categorias';
import SelectOscuro from '../../components/SelectOscuro';
import Boton from '../../components/Boton';
import MensajeError from '../../components/MensajeError';
import { Check as CheckIcon, Plus as PlusIcon, Power as PowerIcon, Save as SaveIcon, Upload as UploadIcon, X as XIcon } from 'lucide-react';
import DataTable, { type DataTableColumn } from '../../components/DataTable';

type Estado = 'Disponible' | 'Agotado';

interface Producto {
  id: number;
  nombre: string;
  valor: number | string;
  descripcion: string | null;
  img: string | null;
  categoria: string;
  estado: Estado;
  activo?: boolean;
  requiere_cocina?: boolean;
  adiciones?: { id: number; nombre: string; precio: number | string; tipo?: string }[];
}

const CATEGORIAS = [
  'Hamburguesa', 'Perros Caliente', 'Salchipapa', 'Fritos',
  'Arepas', 'Picada', 'Bebidas Frias', 'Bebidas Calientes', 'Pizza',
];

const ETIQUETA_CATEGORIA: Record<string, string> = {
  'Perros Caliente': 'Perros Calientes',
  'Bebidas Frias': 'Bebidas Frías',
};

const catLabel = (categoria: string): string => ETIQUETA_CATEGORIA[categoria] ?? categoria;

const ESTADOS_FILTRO: Estado[] = ['Disponible', 'Agotado'];

const emptyForm = { nombre: '', valor: '', estado: '', categoria: '', descripcion: '', requiere_cocina: true };
type CampoTexto = Exclude<keyof typeof emptyForm, 'requiere_cocina'>;

const MAX_ADICIONES = 30;
const MAX_QUITAR = 10;
const MAX_PRECIO_ADICION = 50000;
type FilaAdicion = { id?: number; nombre: string; precio: string; tipo: 'adicion' | 'quitar' };
const miles = (v: string) => (v === '' ? '' : Number(v).toLocaleString('es-CO'));
/** Nombre de producto: sin números (se eliminan al escribir o pegar). */
const sinNumeros = (v: string) => v.replace(/\d/g, '');

function MnFormSelect({
  id,
  label,
  value,
  onChange,
  options,
  style,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  style?: CSSProperties;
}) {
  const [modoOscuro, setModoOscuro] = useState(() => document.body.classList.contains('dark-mode'));
  const [abierto, setAbierto] = useState(false);
  const [filtro, setFiltro] = useState('');
  const contenedorRef = useRef<HTMLDivElement>(null);
  const opcionesFiltradas = options.filter((option) =>
    option.label.toLowerCase().includes(filtro.toLowerCase().trim()),
  );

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
      <SelectOscuro id={id} value={value} onChange={(event) => onChange(event.target.value)} style={style}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </SelectOscuro>
    );
  }

  const seleccionada = options.find((option) => option.value === value);
  return (
    <div className="mn-form-select" ref={contenedorRef}>
      <button
        type="button"
        id={id}
        className="mn-form-select-trigger"
        style={style}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={`${id}-options`}
        onClick={() => { setFiltro(''); setAbierto((actual) => !actual); }}
      >
        <span>{seleccionada?.label ?? ''}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M2 4l4 4 4-4" />
        </svg>
      </button>
      {abierto && (
        <div id={`${id}-options`} className="mn-form-select-options" role="listbox" aria-label={label}>
          <input
            type="text"
            value={filtro}
            onChange={(event) => setFiltro(event.target.value)}
            placeholder="Buscar..."
            aria-label={`Buscar en ${label}`}
            autoComplete="off"
            style={{
              width: 'calc(100% - 16px)',
              boxSizing: 'border-box',
              margin: '8px',
              padding: '8px 10px',
              fontSize: 14,
              color: 'var(--text-900)',
              background: 'var(--surface-2)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              outline: 'none',
            }}
           maxLength={100}/>
          {opcionesFiltradas.map((option) => (
            <button
              type="button"
              key={option.value}
              className="mn-form-select-option"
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
            <div style={{ padding: '10px 12px', borderTop: '1px solid var(--brand)', fontSize: 13, color: 'var(--text-400)' }}>No se encontraron opciones</div>
          )}
        </div>
      )}
    </div>
  );
}

const normalizar = (s: unknown) =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/** Nombre comparable: sin mayúsculas, tildes ni espacios repetidos. */
const normalizarNombre = (s: unknown) => normalizar(s).replace(/\s+/g, ' ').trim();

const estadoVisible = (p: Producto): Estado => (p.estado === 'Agotado' ? 'Agotado' : 'Disponible');

const estadoClase = (e: Estado) => `mn-estado-${e.replace(/ /g, '_')}`;

const mensajeError = (err: unknown, porDefecto: string): string => {
  const data = (err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })?.response?.data;
  const primero = data?.errors ? Object.values(data.errors)[0]?.[0] : undefined;
  const msg = primero || data?.message || porDefecto;
  if (/nombre/i.test(msg) && /(ya existe|duplicad|unique|taken|already)/i.test(msg)) {
    return 'Ya existe un producto con ese nombre. Usa un nombre diferente.';
  }
  if (/23503|foreign key|sale_details|llave for[aá]nea/i.test(msg)) {
    return 'No se puede eliminar porque tiene ventas registradas. Puedes desactivarlo.';
  }
  return mensajeErrorBase(err, porDefecto);
};

const imgValida = (img: string | null | undefined): boolean =>
  !!img && /^(https?:\/\/|data:|blob:|\/storage\/)/.test(img);

function CardImg({ img, nombre }: { img: string | null; nombre: string }) {
  const [error, setError] = useState(false);
  const [alta, setAlta] = useState(false);
  if (!imgValida(img) || error) {
    return <div className="mn-card-noimg">{(nombre || '?').charAt(0).toUpperCase()}</div>;
  }
  return (
    <img
      className={`mn-card-img${alta ? ' alta' : ''}`}
      src={img ?? ''}
      alt={nombre}
      loading="lazy"
      decoding="async"
      onLoad={(e) => {
        const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
        setAlta(h > 0 && w / h < 0.85);
      }}
      onError={() => setError(true)}
    />
  );
}

export default function MenuAdmin() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [vista, setVista] = useState<'tarjetas' | 'lista'>(() => {
    try {
      return localStorage.getItem('menuAdminVista') === 'lista' ? 'lista' : 'tarjetas';
    } catch {
      return 'tarjetas';
    }
  });

  const { user } = useAuth();
  const esAdmin = normalizarRol(user?.role) === 'admin';

  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [intentado, setIntentado] = useState(false);
  const [buscar, setBuscar] = useState('');

  const [filtroCategoria, setFiltroCategoria] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [precioMin, setPrecioMin] = useState('');
  const [precioMax, setPrecioMax] = useState('');

  const [eliminar, setEliminar] = useState<Producto | null>(null);
  const [cambiarEstado, setCambiarEstado] = useState<Producto | null>(null);
  const [mostrarForm, setMostrarForm] = useState(false);

  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [imgActual, setImgActual] = useState(false);
  const [adiciones, setAdiciones] = useState<FilaAdicion[]>([]);

  const panelRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();

  const cargarProductos = useCallback(async () => {
    try {
      const r = await apiClient.get<Producto[]>('/productos', { params: { todos: 1 } });
      setProductos(Array.isArray(r.data) ? r.data : []);
    } catch {
      showToast('Error al cargar productos', true);
      setProductos([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarProductos();
  }, [cargarProductos]);

  useEffect(() => {
    try {
      localStorage.setItem('menuAdminVista', vista);
    } catch {

    }
  }, [vista]);

  useEffect(() => {
    if (!archivo) return;
    const url = URL.createObjectURL(archivo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [archivo]);

  const hayFiltros = Boolean(buscar || filtroCategoria || filtroEstado || precioMin || precioMax);

  const limpiarFiltros = () => {
    setBuscar('');
    setFiltroCategoria('');
    setFiltroEstado('');
    setPrecioMin('');
    setPrecioMax('');
  };

  const grupos = useMemo(() => {
    const fil = normalizar(buscar).trim();
    const min = precioMin ? Number(precioMin) : null;
    const max = precioMax ? Number(precioMax) : null;

    const visibles = productos.filter((p) => {
      if (fil) {
        const haystack = normalizar(`${p.nombre} ${p.descripcion ?? ''} ${p.categoria ?? ''}`);
        if (!haystack.includes(fil)) return false;
      }

      if (filtroCategoria) {
        if (filtroCategoria === 'Otras') {
          if (CATEGORIAS.includes(p.categoria)) return false;
        } else if (p.categoria !== filtroCategoria) {
          return false;
        }
      }

      if (filtroEstado && estadoVisible(p) !== filtroEstado) return false;

      const valor = Number(p.valor) || 0;
      if (min !== null && valor < min) return false;
      if (max !== null && valor > max) return false;

      return true;
    });

    const res: [string, Producto[]][] = [];
    CATEGORIAS.forEach((cat) => {
      const lista = visibles.filter((p) => p.categoria === cat);
      if (lista.length) res.push([cat, lista]);
    });
    const otras = visibles.filter((p) => !CATEGORIAS.includes(p.categoria));
    if (otras.length) res.push(['Otras', otras]);
    return res;
  }, [productos, buscar, filtroCategoria, filtroEstado, precioMin, precioMax]);

  const totalVisibles = grupos.reduce((acc, [, lista]) => acc + lista.length, 0);

  const alternarActivo = async (p: Producto) => {
    const nuevo = p.activo === false;
    try {
      await apiClient.patch(`/productos/${p.id}/activo`, { activo: nuevo });
      showToast(nuevo ? 'Producto activado' : 'Producto desactivado');
      await cargarProductos();
    } catch (err) {
      showToast(mensajeError(err, 'No se pudo cambiar el estado del producto'), true);
    }
  };

  const confirmarCambioActivo = async () => {
    if (!cambiarEstado) return;
    const p = cambiarEstado;
    setCambiarEstado(null);
    await alternarActivo(p);
  };

  /* ---------- Formulario ---------- */
  const setCampo = (campo: CampoTexto) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [campo]: e.target.value }));

  const elegirArchivo = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    if (!f) return;
    const tiposImagen = ['image/jpeg', 'image/png', 'image/webp'];
    if (!tiposImagen.includes(f.type)) {
      showToast('El archivo debe ser una imagen JPG, PNG o WEBP.', true);
      e.target.value = '';
      return;
    }
    if (f.size === 0) {
      showToast('La imagen está vacía.', true);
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
    setArchivo(null);
    setPreview(null);
    setImgActual(false);
    setAdiciones([]);
    if (fileRef.current) fileRef.current.value = '';
    setMostrarForm(false);
  };

  const prepararEdicion = (p: Producto) => {
    setIntentado(false);
    setEditId(p.id);
    setForm({
      nombre: p.nombre,
      valor: String(Math.round(Number(p.valor))),
      estado: p.estado === 'Agotado' ? 'Agotado' : 'Disponible',
      categoria: p.categoria,
      descripcion: p.descripcion ?? '',
      requiere_cocina: p.requiere_cocina !== false,
    });
    setArchivo(null);
    setPreview(imgValida(p.img) ? p.img : null);
    setImgActual(!!p.img);
    setAdiciones((p.adiciones ?? []).map((a) => ({
      id: a.id,
      nombre: a.nombre,
      precio: String(Math.round(Number(a.precio))),
      tipo: a.tipo === 'quitar' ? 'quitar' : 'adicion',
    })));
    if (fileRef.current) fileRef.current.value = '';
    setMostrarForm(false);
  };

  const nombreValido = form.nombre.trim().length >= 2 && form.nombre.trim().length <= 40 && !/[<>]/.test(form.nombre) && !/\d/.test(form.nombre);
  const valorNum = Number(form.valor);

  const productoEditado = useMemo(
    () => (editId !== null ? productos.find((p) => p.id === editId) ?? null : null),
    [productos, editId],
  );

  const nombreDuplicado = useMemo(() => {
    const nombre = normalizarNombre(form.nombre);
    if (!nombre) return null;

    // Al editar, conservar el mismo nombre no cuenta como duplicado aunque
    // ya exista otro producto antiguo con ese nombre.
    if (productoEditado && normalizarNombre(productoEditado.nombre) === nombre) return null;

    return productos.find((p) => p.id !== editId && normalizarNombre(p.nombre) === nombre) ?? null;
  }, [form.nombre, productos, editId, productoEditado]);

  const errores = {
    nombre: !nombreValido || !!nombreDuplicado,
    valor: form.valor === '' || !Number.isFinite(valorNum) || valorNum < 1 || valorNum > 999999999,
    categoria: !form.categoria,
    estado: !form.estado,
    descripcion: form.descripcion.trim().length < 3 || form.descripcion.length > 255,
    imagen: !editId && !archivo,
  };

  const rojo = (malo: boolean): CSSProperties | undefined =>
    intentado && malo
      ? { borderColor: 'var(--danger)', boxShadow: '0 0 0 3px rgba(192, 57, 43, 0.12)' }
      : undefined;

  const nAdic = adiciones.filter((a) => a.tipo === 'adicion').length;
  const nQuitar = adiciones.filter((a) => a.tipo === 'quitar').length;
  const permiteExtras = !!form.categoria && !categoriaSinExtras(form.categoria);

  const sugeridas = useMemo(() => {
    const vistos = new Set<string>();
    const lista: FilaAdicion[] = [];
    productos.forEach((p) =>
      (p.adiciones ?? []).forEach((a) => {
        const tipo = a.tipo === 'quitar' ? 'quitar' : 'adicion';
        const precio = String(Math.round(Number(a.precio)));
        const clave = `${tipo}|${a.nombre.toLowerCase()}|${precio}`;
        if (vistos.has(clave)) return;
        vistos.add(clave);
        lista.push({ nombre: a.nombre, precio, tipo });
      }),
    );
    return lista;
  }, [productos]);

  const yaEsta = (tipo: string, nombre: string) =>
    adiciones.some((a) => a.tipo === tipo && a.nombre.trim().toLowerCase() === nombre.toLowerCase());

  const sugAdic = sugeridas.filter((s) => s.tipo === 'adicion' && !yaEsta('adicion', s.nombre));
  const sugQuitar = sugeridas.filter((s) => s.tipo === 'quitar' && !yaEsta('quitar', s.nombre));

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!validarCamposVisibles()) return;
    if (!nombreValido) {
      showToast('El nombre debe tener entre 2 y 40 caracteres, sin números y sin < o >', true);
      return;
    }
    if (nombreDuplicado) {
      showToast(`Ya existe un producto llamado "${nombreDuplicado.nombre}". Usa un nombre diferente.`, true);
      return;
    }
    if (form.valor === '' || !Number.isFinite(valorNum) || valorNum < 1 || valorNum > 999999999) {
      showToast('Ingresa un precio entre $1 y $999.999.999', true);
      return;
    }
    if (!form.categoria) { showToast('Selecciona una categoría', true); return; }
    if (!form.estado) { showToast('Selecciona un estado', true); return; }
    if (form.descripcion.trim().length < 3) { showToast('La descripción debe tener al menos 3 caracteres', true); return; }
    if (form.descripcion.length > 255) { showToast('La descripción no puede superar los 255 caracteres', true); return; }
    if (!editId && !archivo) { showToast('La imagen es obligatoria', true); return; }

    const filas = permiteExtras
      ? adiciones.filter((a) => a.nombre.trim() || (a.tipo === 'adicion' && a.precio !== ''))
      : [];
    if (filas.some((a) => (
      a.nombre.trim().length < 2
      || a.nombre.trim().length > 40
      || /[<>]/.test(a.nombre)
      || (a.tipo === 'adicion' && (a.precio === '' || Number(a.precio) < 1 || Number(a.precio) > MAX_PRECIO_ADICION))
    ))) {
      showToast(`Completa el nombre (2 a 40 caracteres) y el precio (hasta $${MAX_PRECIO_ADICION.toLocaleString('es-CO')}) de cada adición`, true);
      return;
    }

    const fd = new FormData();
    fd.append('nombre', form.nombre.trim());
    fd.append('valor', form.valor);
    fd.append('descripcion', form.descripcion.trim());
    fd.append('categoria', form.categoria);
    fd.append('estado', form.estado);
    fd.append('requiere_cocina', form.requiere_cocina ? '1' : '0');
    fd.append('adiciones', JSON.stringify(filas.map((a) => ({
      id: a.id,
      nombre: a.nombre.trim(),
      precio: a.tipo === 'quitar' ? 0 : Number(a.precio),
      tipo: a.tipo,
    }))));
    if (archivo) fd.append('imagen', archivo);

    setGuardando(true);
    try {
      if (editId) {
        fd.append('_method', 'PUT');
        await apiClient.post(`/productos/${editId}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      } else {
        await apiClient.post('/productos', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      }
      showToast(editId ? 'Producto actualizado' : 'Producto agregado');
      limpiarFormulario();
      setIntentado(false);
      await cargarProductos();
    } catch (err) {
      showToast(mensajeError(err, 'Error al guardar el producto'), true);
    } finally {
      setGuardando(false);
    }
  };

  const confirmarEliminar = async () => {
    if (!eliminar) return;
    const p = eliminar;
    setEliminar(null);
    try {
      await apiClient.delete(`/productos/${p.id}`);
      showToast('Producto eliminado');
      if (editId === p.id) limpiarFormulario();
      await cargarProductos();
    } catch (err) {
      showToast(mensajeError(err, 'No se pudo eliminar el producto'), true);
    }
  };

  const panelFormulario = (
    <div className="mn-form-panel" ref={panelRef} style={{ marginBottom: 0, border: 0, boxShadow: 'none' }}>
      <div className="mn-form-header">
        <h3>{editId ? 'Editar producto' : 'Nuevo producto'}</h3>
        <button type="button" className="mn-form-cerrar" onClick={limpiarFormulario} aria-label="Cerrar">×</button>
      </div>

      <form onSubmit={guardar} noValidate>
        <div className="mn-form-body">
          <div className="mn-form-grid">

            <div className="mn-form-left">
              <div className="mn-field">
                <label htmlFor="mn-nombre">Nombre <span className="mn-req">*</span></label>
                <input id="mn-nombre" style={rojo(errores.nombre)} type="text" required minLength={2} maxLength={40} placeholder="Ej: Hamburguesa Especial"
                  value={form.nombre}
                  onKeyDown={(e) => {
                    if (e.key.length === 1 && /\d/.test(e.key)) e.preventDefault();
                  }}
                  onChange={(e) => setForm((f) => ({ ...f, nombre: sinNumeros(e.target.value) }))} />
                {intentado && nombreDuplicado && (
                  <MensajeError>Ya existe un producto con ese nombre.</MensajeError>
                )}
              </div>

              <div className="mn-row-3">
                <div className="mn-field">
                  <label htmlFor="mn-precio">Precio <span className="mn-req">*</span></label>
                  <input id="mn-precio" style={rojo(errores.valor)} type="text" inputMode="numeric" required maxLength={9} placeholder="$ 0"
                    value={form.valor ? Number(form.valor).toLocaleString('es-CO') : ''}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, valor: e.target.value.replace(/\D/g, '').slice(0, 9) }))
                    } />
                </div>
                <div className="mn-field" data-campo-error-propio="true">
                  <label htmlFor="mn-categoria">Categoría <span className="mn-req">*</span></label>
                  <MnFormSelect
                    id="mn-categoria"
                    label="Categoría"
                    style={rojo(errores.categoria)}
                    value={form.categoria}
                    onChange={(value) => setForm((actual) => ({ ...actual, categoria: value }))}
                    options={[
                      { value: '', label: 'Selecciona...' },
                      ...CATEGORIAS.map((categoria) => ({ value: categoria, label: catLabel(categoria) })),
                    ]}
                  />
                  {intentado && errores.categoria && <MensajeError>Selecciona una categoría.</MensajeError>}
                </div>
                <div className="mn-field" data-campo-error-propio="true">
                  <label htmlFor="mn-estado">Estado <span className="mn-req">*</span></label>
                  <MnFormSelect
                    id="mn-estado"
                    label="Estado"
                    style={rojo(errores.estado)}
                    value={form.estado}
                    onChange={(value) => setForm((actual) => ({ ...actual, estado: value }))}
                    options={[
                      { value: '', label: 'Selecciona...' },
                      { value: 'Disponible', label: 'Disponible' },
                      { value: 'Agotado', label: 'Agotado' },
                    ]}
                  />
                  {intentado && errores.estado && <MensajeError>Selecciona un estado.</MensajeError>}
                </div>
              </div>

              <div className="mn-field">
                <label htmlFor="mn-desc">Descripción <span className="mn-req">*</span></label>
                <textarea id="mn-desc" style={rojo(errores.descripcion)} required minLength={3} maxLength={255} placeholder="Ej: Carne 150g, queso, tocineta…"
                  value={form.descripcion} onChange={setCampo('descripcion')} />
                <span className="mn-counter">{form.descripcion.length}/255</span>
              </div>

              <div className="mn-field">
                <label htmlFor="mn-cocina" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    id="mn-cocina"
                    type="checkbox"
                    checked={form.requiere_cocina}
                    onChange={(e) => setForm((f) => ({ ...f, requiere_cocina: e.target.checked }))}
                  />
                  <span>
                    Requiere cocina{' '}
                    <small>(desmárcalo para bebidas frías u otros productos listos)</small>
                  </span>
                </label>
              </div>

              {permiteExtras && (
                <>
                  <div className="mn-field">
                    <details className="mn-acc">
                      <summary>
                        Adiciones con precio <small>(opcional · {nAdic}/{MAX_ADICIONES})</small>
                      </summary>
                      <div className="mn-adic-list">
                        {adiciones.map((a, i) =>
                          a.tipo !== 'adicion' ? null : (
                            <div key={i} className="mn-adic-row">
                              <input
                                type="text"
                                maxLength={40}
                                placeholder="Ej: Tocino"
                                value={a.nombre}
                                onChange={(e) =>
                                  setAdiciones((l) => l.map((x, j) => (j === i ? { ...x, nombre: e.target.value } : x)))
                                }
                                required
                              />
                              <div className="mn-adic-precio">
                                <span>$</span>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  placeholder="2.000"
                                  value={miles(a.precio)}
                                  onChange={(e) => {
                                    const n = e.target.value.replace(/\D/g, '').slice(0, 6);
                                    const valor = n === '' ? '' : String(Math.min(Number(n), MAX_PRECIO_ADICION));
                                    setAdiciones((l) => l.map((x, j) => (j === i ? { ...x, precio: valor } : x)));
                                  }}
                                 maxLength={10} pattern="[0-9.,]*" required/>
                              </div>
                              <button
                                type="button"
                                className="mn-adic-del"
                                aria-label="Quitar adición"
                                onClick={() => setAdiciones((l) => l.filter((_, j) => j !== i))}
                              >
                                &times;
                              </button>
                            </div>
                          ),
                        )}
                      </div>
                      {nAdic < MAX_ADICIONES && sugAdic.length > 0 && (
                        <div className="mn-adic-sug">
                          <span>Guardadas:</span>
                          {sugAdic.map((s) => (
                            <button
                              type="button"
                              key={`${s.nombre}-${s.precio}`}
                              className="mn-adic-chip"
                              onClick={() => setAdiciones((l) => [...l, s])}
                            >
                              + {s.nombre} · ${miles(s.precio)}
                            </button>
                          ))}
                        </div>
                      )}
                      {nAdic < MAX_ADICIONES ? (
                        <Boton variante="agregar"
                          type="button"
                          className="mn-adic-add"
                          onClick={() => setAdiciones((l) => [...l, { nombre: '', precio: '', tipo: 'adicion' }])}
                        >Nueva adición</Boton>
                      ) : (
                        <div className="mn-adic-hint">Llegaste al máximo de {MAX_ADICIONES} adiciones.</div>
                      )}
                      <div className="mn-adic-hint">Precio máximo por adición: $50.000</div>
                    </details>
                  </div>

                  <div className="mn-field">
                    <details className="mn-acc">
                      <summary>
                        Personalizaciones <small>(lo que el cliente puede quitar · {nQuitar}/{MAX_QUITAR})</small>
                      </summary>
                      <div className="mn-adic-list">
                        {adiciones.map((a, i) =>
                          a.tipo !== 'quitar' ? null : (
                            <div key={i} className="mn-adic-row quitar">
                              <input
                                type="text"
                                maxLength={40}
                                placeholder="Ej: Salsa blanca (el cliente verá «Sin Salsa blanca»)"
                                value={a.nombre}
                                onChange={(e) =>
                                  setAdiciones((l) => l.map((x, j) => (j === i ? { ...x, nombre: e.target.value } : x)))
                                }
                                required
                              />
                              <button
                                type="button"
                                className="mn-adic-del"
                                aria-label="Quitar personalización"
                                onClick={() => setAdiciones((l) => l.filter((_, j) => j !== i))}
                              >
                                &times;
                              </button>
                            </div>
                          ),
                        )}
                      </div>
                      {nQuitar < MAX_QUITAR && sugQuitar.length > 0 && (
                        <div className="mn-adic-sug">
                          <span>Guardadas:</span>
                          {sugQuitar.map((s) => (
                            <button
                              type="button"
                              key={s.nombre}
                              className="mn-adic-chip"
                              onClick={() => setAdiciones((l) => [...l, s])}
                            >
                              + {s.nombre}
                            </button>
                          ))}
                        </div>
                      )}
                      {nQuitar < MAX_QUITAR ? (
                        <Boton variante="agregar"
                          type="button"
                          className="mn-adic-add"
                          onClick={() => setAdiciones((l) => [...l, { nombre: '', precio: '', tipo: 'quitar' }])}
                        >Nueva personalización</Boton>
                      ) : (
                        <div className="mn-adic-hint">Llegaste al máximo de {MAX_QUITAR} personalizaciones.</div>
                      )}
                    </details>
                  </div>
                </>
              )}
            </div>

            <div className="mn-form-right">
              <div className="mn-field" data-campo-error-propio="true">
                <label>Imagen del producto {!editId && <span className="mn-req">*</span>}</label>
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
                {intentado && errores.imagen && <MensajeError>Selecciona una imagen para el producto.</MensajeError>}
              </div>
            </div>

          </div>
        </div>

        <div className="mn-form-footer">
          <button type="submit" className="mn-btn-submit" disabled={guardando}><SaveIcon size={16} className="btn-ico" aria-hidden="true" />
            {guardando ? 'Guardando…' : editId ? 'Guardar cambios' : 'Guardar Producto'}
          </button>
          <Boton variante="cancelar" type="button" className="mn-btn-cancel" onClick={limpiarFormulario}>Cancelar</Boton>
        </div>
      </form>
    </div>
  );

  useEscape([
    [!!eliminar, () => setEliminar(null)],
    [!!cambiarEstado, () => setCambiarEstado(null)],
    [mostrarForm || editId !== null, limpiarFormulario],
  ]);

  const columnas: DataTableColumn<Producto>[] = [
    {
      id: 'producto',
      header: 'Producto',
      accessor: (p) => p.nombre,
      cell: (p) => (
        <div className="mn-table-prod">
          <div className="mn-table-img"><CardImg img={p.img} nombre={p.nombre} /></div>
          <strong>{p.nombre}</strong>
        </div>
      ),
    },
    {
      id: 'categoria',
      header: 'Categoría',
      accessor: (p) => catLabel(p.categoria),
    },
    {
      id: 'descripcion',
      header: 'Descripción',
      accessor: (p) => p.descripcion ?? '',
      cell: (p) => <span className="mn-table-desc">{p.descripcion || '—'}</span>,
    },
    {
      id: 'precio',
      header: 'Precio',
      accessor: (p) => Number(p.valor) || 0,
      exportValue: (p) => `$${Number(p.valor).toLocaleString('es-CO')}`,
      align: 'right',
      cell: (p) => <span className="mn-table-price">${Number(p.valor).toLocaleString('es-CO')}</span>,
    },
    {
      id: 'estado',
      header: 'Estado',
      accessor: (p) => estadoVisible(p),
      cell: (p) => {
        const est = estadoVisible(p);
        return (
          <>
            <span className={`mn-card-estado ${estadoClase(est)}`}>{est}</span>
            {p.activo === false && <span className="mn-badge-inactivo">Inactivo</span>}
          </>
        );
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
          cell: (p: Producto) => (
            <div className="mn-table-actions">
              <Boton variante="editar" type="button" className="mn-btn-edit" onClick={() => prepararEdicion(p)} data-tooltip="Editar">Editar</Boton>
              <Boton variante="eliminar" type="button" className="mn-btn-del" onClick={() => setEliminar(p)} data-tooltip="Eliminar">Eliminar</Boton>
              <Boton
                variante={p.activo === false ? 'activar' : 'desactivar'}
                type="button"
                className={`mn-btn-toggle ${p.activo === false ? 'activar' : 'desactivar'}`}
                onClick={() => setCambiarEstado(p)}
              >
                {p.activo === false ? 'Activar' : 'Desactivar'}
              </Boton>
            </div>
          ),
        }]
      : []),
  ];

  return (
    <div className="page-inner mn-page mn-menu-admin">
      <div className="page-header">
        <div>
          <h1>Gestión del menú</h1>
          <p className="subtitulo">Productos disponibles en el menú</p>
        </div>
        {esAdmin && (
          <button
            type="button"
            className="btn-primary"
            onClick={() => (mostrarForm ? limpiarFormulario() : setMostrarForm(true))}
          >
            {mostrarForm ? <><XIcon size={16} className="btn-ico" aria-hidden="true" />Cancelar</> : <><PlusIcon size={16} className="btn-ico" aria-hidden="true" />Agregar producto</>}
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

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div className="mn-search-wrap" style={{ flex: 1, minWidth: 250, marginBottom: 0 }}>
            <svg className="mn-search-icon" viewBox="0 0 24 24" width="18" height="18" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              className="mn-search"
              type="search"
              name="buscar-menu"
              placeholder="Buscar por nombre, descripción o categoría..."
              aria-label="Buscar producto"
              autoComplete="off"
              spellCheck={false}
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
              maxLength={100}
            />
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

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' }}>
          <div className="mn-field" style={{ margin: 0 }}>
            <label htmlFor="mn-f-categoria">Categoría</label>
            <SelectOscuro searchable searchPlaceholder="Buscar categoría…" id="mn-f-categoria" value={filtroCategoria} onChange={(e) => setFiltroCategoria(e.target.value)}>
              <option value="">Todas</option>
              {CATEGORIAS.map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}
              <option value="Otras">Otras</option>
            </SelectOscuro>
          </div>

          <div className="mn-field" style={{ margin: 0 }}>
            <label htmlFor="mn-f-estado">Estado</label>
            <SelectOscuro id="mn-f-estado" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
              <option value="">Todos</option>
              {ESTADOS_FILTRO.map((e) => <option key={e} value={e}>{e}</option>)}
            </SelectOscuro>
          </div>

          <div className="mn-field" style={{ margin: 0 }}>
            <label htmlFor="mn-f-pmin">Precio mínimo</label>
            <input
              id="mn-f-pmin"
              type="text"
              inputMode="numeric"
              placeholder="$ 0"
              style={{ width: 120 }}
              value={precioMin ? Number(precioMin).toLocaleString('es-CO') : ''}
              onChange={(e) => setPrecioMin(e.target.value.replace(/\D/g, '').slice(0, 9))}
             maxLength={12} pattern="[0-9.,$ ]*"/>
          </div>

          <div className="mn-field" style={{ margin: 0 }}>
            <label htmlFor="mn-f-pmax">Precio máximo</label>
            <input
              id="mn-f-pmax"
              type="text"
              inputMode="numeric"
              placeholder="$ 0"
              style={{ width: 120 }}
              value={precioMax ? Number(precioMax).toLocaleString('es-CO') : ''}
              onChange={(e) => setPrecioMax(e.target.value.replace(/\D/g, '').slice(0, 9))}
             maxLength={12} pattern="[0-9.,$ ]*"/>
          </div>

          {hayFiltros && (
            <Boton variante="limpiar" type="button" className="mn-btn-cancel" onClick={limpiarFiltros}>Limpiar filtros</Boton>
          )}
        </div>

        {!loading && (
         <p className="contador-lista">
            {totalVisibles} de {productos.length} productos
          </p>
        )}
      </div>

      {loading ? (
        <AdminLoading area texto="Cargando menú" subtexto="Preparando tus productos" />
      ) : grupos.length === 0 ? (
        <div className="mn-empty">
          No se encontraron productos
          {buscar ? <> para "<strong>{buscar}</strong>"</> : ''}
          {hayFiltros ? ' con los filtros seleccionados' : ''}.
        </div>
      ) : vista === 'lista' ? (
        <DataTable
          columnas={columnas}
          datos={grupos.flatMap(([, lista]) => lista)}
          obtenerId={(p) => p.id}
          tituloExportar="Menú de Productos"
          archivoExportar="menu"
          etiqueta="producto"
          busqueda={false}
          mensajeVacio="No se encontraron productos"
          minWidth={900}
          classNameFila={(p) => (p.activo === false || estadoVisible(p) === 'Agotado' ? 'fila-inactiva' : undefined)}
        />
      ) : (
        <div className="mn-container">
          {grupos.map(([cat, lista]) => (
            <section key={cat}>
              <div className="mn-cat-header">
                <div className="mn-cat-name">{catLabel(cat)}</div>
                <div className="mn-cat-count">{lista.length} {lista.length === 1 ? 'producto' : 'productos'}</div>
              </div>
              <div className="mn-grid">
                {lista.map((p) => {
                  const est = estadoVisible(p);
                  return (
                    <article
                      key={p.id}
                      className={`mn-card${est === 'Agotado' ? ' agotado' : ''}${p.activo === false ? ' inactivo' : ''}`}
                    >
                      <div className="mn-card-imgwrap"><CardImg img={p.img} nombre={p.nombre} /></div>
                      <div className="mn-card-body">
                        <div className="mn-card-name">{p.nombre}</div>
                        <div className="mn-card-desc">{p.descripcion || ''}</div>
                        <div className="mn-card-meta">
                          <div className="mn-card-price">${Number(p.valor).toLocaleString('es-CO')}</div>
                          <span className={`mn-card-estado ${estadoClase(est)}`}>{est}</span>
                          {p.activo === false && <span className="mn-badge-inactivo">Inactivo</span>}
                        </div>
                      </div>
                      {esAdmin && (
                        <div className="mn-card-actions">
                          <Boton variante="editar" type="button" className="mn-btn-edit" tamano={14} onClick={() => prepararEdicion(p)} data-tooltip="Editar">Editar</Boton>
                          <Boton variante="eliminar" type="button" className="mn-btn-del" tamano={14} onClick={() => setEliminar(p)} data-tooltip="Eliminar">Eliminar</Boton>

                          <button
                            type="button"
                            className={`mn-btn-toggle ${p.activo === false ? 'activar' : 'desactivar'}`}
                            onClick={() => setCambiarEstado(p)}
                          ><PowerIcon size={14} className="btn-ico" aria-hidden="true" />
                            {p.activo === false ? 'Activar' : 'Desactivar'}
                          </button>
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

      {cambiarEstado && (
        <div className="mn-modal-overlay" onClick={() => setCambiarEstado(null)}>
          <div className="mn-modal-box" onClick={(e) => e.stopPropagation()}>
            <p>
              {cambiarEstado.activo === false
                ? `¿Activar "${cambiarEstado.nombre}"? Volverá a aparecer en el menú y se podrá vender.`
                : `¿Desactivar "${cambiarEstado.nombre}"? Dejará de aparecer en el menú y no se podrá vender.`}
            </p>
            <div className="mn-modal-actions">
              <Boton variante="cancelar" type="button" className="mn-btn-cancel" onClick={() => setCambiarEstado(null)}>Cancelar</Boton>
              <button
                type="button"
                className="mn-btn-confirm"
                style={cambiarEstado.activo === false ? { background: '#16a34a', boxShadow: '0 4px 14px rgba(22,163,74,.3)' } : undefined}
                onClick={confirmarCambioActivo}
              ><CheckIcon size={16} className="btn-ico" aria-hidden="true" />
                {cambiarEstado.activo === false ? 'Sí, activar' : 'Sí, desactivar'}
              </button>
            </div>
          </div>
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