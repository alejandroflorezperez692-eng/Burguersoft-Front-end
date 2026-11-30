import { useEffect, useState } from 'react';
import apiClient from '../../api/client';
import proveedorFallback from '../../assets/img/marca-comercial.png';
import AdminLoading from '../../components/AdminLoading';
import { useToast } from '../../components/Toast';
import '../../styles/nu-admin.css';
import { useEscape } from '../../hooks/useEscape';
import { useAuth } from '../../hooks/useAuth';
import { normalizarRol } from '../../utils/roles';
import { mensajeError } from '../../utils/errores';
import SelectOscuro from '../../components/SelectOscuro';
import Paginacion, { paginar } from '../../components/Paginacion';
import Boton from '../../components/Boton';
import { Save as SaveIcon, Trash2 as Trash2Icon } from 'lucide-react';

interface Proveedor {
  id: number;
  nombre: string;
  img: string;
  telefono: string;
  correo: string;
  nit: string;
}

const empty: Omit<Proveedor, 'id'> = {
  nombre: '',
  img: '',
  telefono: '',
  correo: '',
  nit: '',
};

export default function ProveedoresAdmin() {
  const [items, setItems] = useState<Proveedor[]>([]);

  const [q, setQ] = useState('');

  const [filtroProveedor, setFiltroProveedor] = useState('');
  const [filtroNombre, setFiltroNombre] = useState('');

  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [detalle, setDetalle] = useState<Proveedor | null>(null);
  const [intentado, setIntentado] = useState(false);
  const [vista, setVista] = useState<'tarjetas' | 'lista'>(() => {
    try {
      return localStorage.getItem('proveedoresAdminVista') === 'lista' ? 'lista' : 'tarjetas';
    } catch {
      return 'tarjetas';
    }
  });

const { user } = useAuth();
const esAdmin = normalizarRol(user?.role) === 'admin';

  const [closing, setClosing] = useState(false);
  const [confirmDel, setConfirmDel] = useState<Proveedor | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const [pagina, setPagina] = useState(1);
  const { showToast } = useToast();

const load = async (silencioso = false) => {
    if (!silencioso) setLoading(true);
    try {
      const r = await apiClient.get<Proveedor[]>('/marcas');
      setItems(r.data);
    } catch (err) {
      showToast(mensajeError(err, 'No se pudieron cargar los proveedores'), true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    try {
      localStorage.setItem('proveedoresAdminVista', vista);
    } catch {
     
    }
  }, [vista]);

  
  const proveedoresOrdenados = [...items].sort((a, b) => (a.nombre ?? '').localeCompare(b.nombre ?? '', 'es'));

  const hayFiltros = q !== '' || filtroProveedor !== '' || filtroNombre !== '';

  const limpiarFiltros = () => {
    setQ('');
    setFiltroProveedor('');
    setFiltroNombre('');
  };

  const filtered = items.filter((m) => {
    
    if (q) {
      const coincideTexto = [m.nombre, m.correo, m.telefono].some((v) => v?.toLowerCase().includes(q.toLowerCase()));
      if (!coincideTexto) return false;
    }
    
    if (filtroProveedor && String(m.id) !== filtroProveedor) return false;
    if (filtroNombre && !(m.nombre ?? '').toLowerCase().includes(filtroNombre.trim().toLowerCase())) return false;

    return true;
  });

  useEffect(() => { setPagina(1); }, [q, filtroProveedor, filtroNombre]);

  const { visibles: proveedoresPagina, paginaActual: paginaProveedores } = paginar(filtered, pagina);

  const openNew = () => { setForm(empty); setEditId(null); setIntentado(false); setModal(true); };

  const openEdit = (m: Proveedor) => {
    setForm({
      nombre: m.nombre,
      img: m.img,
      telefono: m.telefono,
      correo: m.correo,
      nit: m.nit,
    });
    setEditId(m.id);
    setIntentado(false);
    setModal(true);
    closeDetail();
  };

  const soloNitNum = (v: string) => v.split('-')[0].replace(/[^0-9]/g, '');
  const limpiarNit = (v: string) => {
    const [base, dv] = v.replace(/[^\d-]/g, '').split('-');
    const b = base.slice(0, 9);
    return dv === undefined ? b : `${b}-${dv.slice(0, 1)}`;
  };

  const errores = {
    nombre: !form.nombre.trim(),
    img: !form.img.trim(),
    telefono: form.telefono.replace(/\D/g, '').length < 7 || form.telefono.replace(/\D/g, '').length > 10,
    correo: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.correo.trim()),
    nit: !editId && ![8, 9].includes(soloNitNum(form.nit).length),
  };

  const bordeError = (malo: boolean): React.CSSProperties | undefined =>
    intentado && malo ? { borderColor: 'var(--danger)' } : undefined;

  const save = async () => {
    setIntentado(true);
    if (errores.nombre) { showToast('El nombre es obligatorio', true); return; }
    if (errores.img) { showToast('El logotipo (URL) es obligatorio', true); return; }
    if (errores.telefono) { showToast('Escribe un teléfono válido (entre 7 y 10 dígitos, celular o línea fija)', true); return; }
    if (errores.correo) { showToast('Escribe un correo válido', true); return; }
    if (errores.nit) { showToast('El NIT debe tener 8 o 9 dígitos (sin contar el dígito de verificación)', true); return; }
    try {
      if (editId) {
        const { nit: _nit, ...body } = form;
        await apiClient.put(`/marcas/${editId}`, { ...body, nombre: body.nombre.trim(), img: body.img.trim(), telefono: body.telefono.trim(), correo: body.correo.trim() });
        showToast('Proveedor actualizado correctamente');
      } else {
        await apiClient.post('/marcas', { ...form, nombre: form.nombre.trim(), img: form.img.trim(), telefono: form.telefono.trim(), correo: form.correo.trim(), nit: Number(soloNitNum(form.nit)) });
        showToast('Proveedor creado correctamente');
      }
      setModal(false);
      load(true);
    } catch (err) {
      showToast(mensajeError(err, 'No se pudo guardar el proveedor'), true);
    }
  };

  const pedirEliminar = (id: number) => {
    const m = items.find((x) => x.id === id);
    if (m) setConfirmDel(m);
  };

  const del = async () => {
    if (!confirmDel) return;
    setEliminando(true);

    try {
      await apiClient.delete(`/marcas/${confirmDel.id}`);
      showToast('Proveedor eliminado');
      setConfirmDel(null);
      closeDetail();
      load();
    } catch (err) {
      showToast(mensajeError(err, 'No se pudo eliminar el proveedor'), true);
      setConfirmDel(null);
    } finally {
      setEliminando(false);
    }
  };

  const verDetalle = (m: Proveedor) => { setClosing(false); setDetalle(m); };

  const closeDetail = () => {
    if (!detalle || closing) return;
    setClosing(true);
    window.setTimeout(() => { setDetalle(null); setClosing(false); }, 280);
  };

  useEscape([
    [!!confirmDel, () => { if (!eliminando) setConfirmDel(null); }],
    [modal, () => setModal(false)],
    [!!detalle, closeDetail],
  ]);

  return (
    <div className="page-inner proveedores-page">
      <div className="page-header">
        <div>
          <h1>Gestión de proveedores</h1>
          <p className="subtitulo">Administra los proveedores de insumos</p>
        </div>
        {esAdmin && (
          <Boton variante="agregar" className="btn-primary" onClick={openNew}>Nuevo proveedor</Boton>
        )}
      </div>

      
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 24 }}>

       
        <div className="mn-toolbar" style={{ marginBottom: 0 }}>
          <div className="mn-search-wrap">
            <svg className="mn-search-icon" viewBox="0 0 24 24" width="18" height="18" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              className="mn-search"
              type="text"
              placeholder="Buscar por nombre, correo o teléfono..."
              aria-label="Buscar proveedor"
              value={q}
              onChange={(e) => setQ(e.target.value)}
             maxLength={100}/>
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
          <div className="form-group" style={{ marginBottom: 0, minWidth: 210 }}>
            <label htmlFor="prov-f-proveedor">Proveedores</label>
            <SelectOscuro id="prov-f-proveedor" searchable searchPlaceholder="Buscar proveedor…" value={filtroProveedor} onChange={(e) => setFiltroProveedor(e.target.value)}>
              <option value="">Todos los proveedores</option>
              {proveedoresOrdenados.map((m) => (
                <option key={m.id} value={String(m.id)}>{m.nombre}</option>
              ))}
            </SelectOscuro>
          </div>

          <div className="form-group" style={{ marginBottom: 0, minWidth: 220 }}>
            <label htmlFor="prov-f-nombre">Nombre</label>
            <input
              id="prov-f-nombre"
              type="text"
              placeholder="Filtrar por nombre..."
              value={filtroNombre}
              onChange={(e) => setFiltroNombre(e.target.value)}
             maxLength={100}/>
          </div>

          {hayFiltros && (
            <Boton variante="limpiar" type="button" className="btn-cancel" onClick={limpiarFiltros} style={{ height: 42 }}>Limpiar filtros</Boton>
          )}
        </div>
      </div>

      <div className="meta-bar">
        <span>{filtered.length} proveedor{filtered.length !== 1 ? 'es' : ''}</span>
      </div>

      {loading ? (
        <AdminLoading area texto="Cargando proveedores" subtexto="Listando tus proveedores" />
      ) : vista === 'lista' ? (
        filtered.length === 0 ? (
          <div className="empty-state">No se encontraron proveedores</div>
        ) : (
          <div className="mn-table-wrap">
            <table className="mn-table">
              <thead>
                <tr>
                  <th>Proveedor</th>
                  <th>NIT</th>
                  <th>Teléfono</th>
                  <th>Correo</th>
                  <th className="th-acciones">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {proveedoresPagina.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <div className="mn-table-prod">
                        <div className="mn-table-img">
                          <img
                            src={m.img || proveedorFallback}
                            alt={m.nombre}
                            loading="lazy"
                            decoding="async"
                            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                            onError={(e) => { (e.target as HTMLImageElement).src = proveedorFallback; }}
                          />
                        </div>
                        <strong>{m.nombre}</strong>
                      </div>
                    </td>
                    <td>{m.nit || '—'}</td>
                    <td>{m.telefono || '—'}</td>
                    <td>{m.correo || '—'}</td>
                    <td>
                      {esAdmin && (
                        <div className="mn-table-actions">
                          <Boton variante="editar" type="button" className="mn-btn-edit" onClick={() => openEdit(m)} data-tooltip="Editar">Editar</Boton>
                          <Boton variante="eliminar" type="button" className="mn-btn-del" onClick={() => pedirEliminar(m.id)} data-tooltip="Eliminar">Eliminar</Boton>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="marcas-grid">
          {proveedoresPagina.map((m) => (
            <article className="marca-card" key={m.id} onClick={() => verDetalle(m)}>
              <div className="marca-img-wrap">
                <img
                  src={m.img || proveedorFallback}
                  alt={m.nombre}
                  loading="lazy"
                  decoding="async"
                  onError={(e) => { (e.target as HTMLImageElement).src = proveedorFallback; }}
                />
              </div>
              <div className="marca-body">
                <div>
                  <div className="marca-nombre">{m.nombre}</div>
                  <div className="marca-id">NIT {m.nit || '—'} · ID {m.id}</div>
                </div>
              </div>
            </article>
          ))}
          {filtered.length === 0 && (
            <div className="empty-state">No se encontraron proveedores</div>
          )}
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <Paginacion
          total={filtered.length}
          pagina={paginaProveedores}
          onCambiar={setPagina}
          etiqueta="proveedores"
          siempre
        />
      )}

      <div className={`detalle-overlay${detalle ? ' show' : ''}${closing ? ' closing' : ''}`} onClick={closeDetail}>
        {detalle && (
          <div className="detalle-box" onClick={(e) => e.stopPropagation()}>
            <button className="detalle-close" onClick={closeDetail} title="Cerrar">✕</button>
            <div className="detalle-content">
              <div className="detalle-nombre">{detalle.nombre}</div>
              <div className="detalle-info">
                {detalle.telefono && <p><strong>Teléfono:</strong> {detalle.telefono}</p>}
                {detalle.correo && <p><strong>Correo:</strong> {detalle.correo}</p>}
                {detalle.nit && <p><strong>NIT:</strong> {detalle.nit}</p>}
              </div>
              <span className="detalle-estado dot-activo">ID {detalle.id}</span>
              {esAdmin && (
                <div className="detalle-actions">
                  <Boton variante="editar" className="btn-det-editar" onClick={() => openEdit(detalle)} data-tooltip="Editar">Editar</Boton>
                  <Boton variante="eliminar" className="btn-det-eliminar" onClick={() => pedirEliminar(detalle.id)} data-tooltip="Eliminar">Eliminar</Boton>
                </div>
              )}
            </div>
            <div className="detalle-logo-bg" />
            <img
              className="detalle-logo-flotante"
              src={detalle.img || proveedorFallback}
              alt={detalle.nombre}
              onError={(e) => { (e.target as HTMLImageElement).src = proveedorFallback; }}
            />
          </div>
        )}
      </div>

      {modal && (
        <div className="modal-overlay open" onClick={() => setModal(false)}>
          <div className="modal-box" style={{ maxWidth: 560, padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ background: 'var(--text-900)', padding: '18px 28px', flexShrink: 0 }}>
              <h3 style={{ fontFamily: 'var(--font-sans)', fontSize: 16, fontWeight: 700, margin: 0, color: 'var(--surface)' }}>{editId ? 'Editar proveedor' : 'Nuevo proveedor'}</h3>
              <button type="button" className="mn-form-cerrar" onClick={() => setModal(false)} aria-label="Cerrar">×</button>
            </div>
            <div style={{ padding: '24px 32px 28px', overflowY: 'auto', flex: 1, minHeight: 0 }}>

            <div className="form-group" style={{ marginBottom: 14 }}>
              <label htmlFor="prov-nombre">Nombre <span className="mn-req">*</span></label>
              <input id="prov-nombre" style={bordeError(errores.nombre)} value={form.nombre} required minLength={2} maxLength={80} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Ej. Postobón" />
            </div>

            <div style={{ display: 'flex', gap: 14, alignItems: 'flex-end', marginBottom: 14 }}>
              <div
                className="logo-preview-wrap"
                style={{ width: 84, height: 84, minHeight: 0, padding: 6, marginBottom: 0, flexShrink: 0 }}
              >
                {form.img ? (
                  <img
                    src={form.img}
                    alt="Vista previa"
                    style={{ maxHeight: 70 }}
                    onError={(e) => { (e.target as HTMLImageElement).src = proveedorFallback; }}
                  />
                ) : (
                  <span style={{ color: 'var(--text-400)', fontSize: 11 }}>Sin logotipo</span>
                )}
              </div>
              <div className="form-group" style={{ marginBottom: 0, flex: 1 }}>
                <label htmlFor="prov-img">Logotipo (URL) <span className="mn-req">*</span></label>
                <input id="prov-img" style={bordeError(errores.img)} type="url" value={form.img} required maxLength={500} onChange={(e) => setForm({ ...form, img: e.target.value })} placeholder="https://..." />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="prov-telefono">Teléfono <span className="mn-req">*</span></label>
                <input
                  id="prov-telefono"
                  style={bordeError(errores.telefono)}
                  type="tel"
                  inputMode="numeric"
                  required
                  minLength={7}
                  maxLength={10}
                  pattern="[0-9]{7,10}"
                  title="Entre 7 y 10 dígitos"
                  placeholder="Ej. 3001234567"
                  value={form.telefono}
                  onChange={(e) => setForm({ ...form, telefono: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="prov-correo">Correo <span className="mn-req">*</span></label>
                <input id="prov-correo" style={bordeError(errores.correo)} type="email" required maxLength={150} value={form.correo} onChange={(e) => setForm({ ...form, correo: e.target.value })} />
              </div>
            </div>

            {!editId && (
              <div className="form-group" style={{ marginBottom: 14, maxWidth: 260 }}>
                <label htmlFor="prov-nit">NIT <span className="mn-req">*</span></label>
                <input
                  id="prov-nit"
                  style={bordeError(errores.nit)}
                  inputMode="numeric"
                  pattern="[0-9\-]*"
                  maxLength={11}
                  required
                  placeholder="Ej. 830047819-9"
                  value={form.nit}
                  onChange={(e) => setForm({ ...form, nit: limpiarNit(e.target.value) })}
                />
              </div>
            )}

            <div className="modal-actions">
              <Boton variante="cancelar" type="button" className="btn-cancel" onClick={() => setModal(false)}>Cancelar</Boton>
              <button type="button" className="btn-save" onClick={save}><SaveIcon size={16} className="btn-ico" aria-hidden="true" />{editId ? 'Actualizar' : 'Crear'}</button>
            </div>
            </div>
          </div>
        </div>
      )}

      {confirmDel && (
        <div className="mn-modal-overlay" style={{ zIndex: 400 }} onClick={() => !eliminando && setConfirmDel(null)}>
          <div className="mn-modal-box" onClick={(e) => e.stopPropagation()}>
            <p>
              ¿Eliminar el proveedor "{confirmDel.nombre}"? Esta acción no se puede deshacer.
            </p>
            <div className="mn-modal-actions">
              <Boton variante="cancelar" type="button" className="mn-btn-cancel" onClick={() => setConfirmDel(null)} disabled={eliminando}>Cancelar</Boton>
              <button type="button" className="mn-btn-confirm" onClick={del} disabled={eliminando}><Trash2Icon size={16} className="btn-ico" aria-hidden="true" />
                {eliminando ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}