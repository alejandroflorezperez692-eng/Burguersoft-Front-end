import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import apiClient from '../../api/client';
import proveedorFallback from '../../assets/img/marca-comercial.png';
import AdminLoading from '../../components/AdminLoading';
import { useToast } from '../../components/Toast';
import '../../styles/nu-admin.css';
import { useEscape } from '../../hooks/useEscape';
import { useAuth } from '../../hooks/useAuth';
import { normalizarRol } from '../../utils/roles';
import { mensajeError } from '../../utils/errores';
import { esEmail } from '../../utils/validacion';
import SelectOscuro from '../../components/SelectOscuro';
import Paginacion, { paginar } from '../../components/Paginacion';
import DataTable, { type DataTableColumn } from '../../components/DataTable';
import Boton from '../../components/Boton';
import MensajeError from '../../components/MensajeError';
import { Trash2 as Trash2Icon } from 'lucide-react';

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
  const [archivo, setArchivo] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const limpiarLogo = () => {
    setArchivo(null);
    setPreview(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const elegirLogo = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const tiposImagen = ['image/jpeg', 'image/png', 'image/webp'];
    if (!tiposImagen.includes(f.type)) { showToast('El archivo debe ser una imagen JPG, PNG o WEBP', true); e.target.value = ''; return; }
    if (f.size === 0) { showToast('La imagen está vacía', true); e.target.value = ''; return; }
    if (f.size > 4 * 1024 * 1024) { showToast('La imagen no puede pesar más de 4 MB', true); e.target.value = ''; return; }
    setArchivo(f);
    setPreview(URL.createObjectURL(f));
  };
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
  const { showToast, confirmar } = useToast();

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

  const openNew = () => { setForm(empty); limpiarLogo(); setEditId(null); setIntentado(false); setModal(true); };

  const openEdit = (m: Proveedor) => {
    limpiarLogo();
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

  const nombreValido =
    form.nombre.trim().length >= 2 &&
    form.nombre.trim().length <= 100 &&
    !/[<>]/.test(form.nombre) &&
    /\p{L}/u.test(form.nombre);

  const errores = {
    nombre: !nombreValido,
    img: !form.img.trim() && !archivo,
    telefono: form.telefono.replace(/\D/g, '').length < 7 || form.telefono.replace(/\D/g, '').length > 10,
    correo: !esEmail(form.correo),
    nit: !editId && ![8, 9].includes(soloNitNum(form.nit).length),
  };

  const bordeError = (malo: boolean): React.CSSProperties | undefined =>
    intentado && malo ? { borderColor: 'var(--danger)' } : undefined;

  const save = async () => {
    setIntentado(true);
    if (errores.nombre) { showToast('El nombre debe tener entre 2 y 100 caracteres, incluir al menos una letra y no puede incluir < o >', true); return; }
    if (errores.img) { showToast('Selecciona el logo del proveedor', true); return; }
    if (errores.telefono) { showToast('Escribe un teléfono válido (entre 7 y 10 dígitos, celular o línea fija)', true); return; }
    if (errores.correo) { showToast('Escribe un correo válido', true); return; }
    if (errores.nit) { showToast('El NIT debe tener 8 o 9 dígitos (sin contar el dígito de verificación)', true); return; }

    const nombreLimpio = form.nombre.trim().replace(/\s+/g, ' ');
    if (/[^\p{L}\p{N}\s.\-&'’,°+]/u.test(nombreLimpio)) {
      const continuar = await confirmar(
        `El nombre "${nombreLimpio}" contiene símbolos inusuales. ¿Estás seguro de que deseas guardarlo así?`,
        'Sí, guardar igual'
      );
      if (!continuar) return;
    }

    try {
      if (editId) {
        const fd = new FormData();
        fd.append('nombre', form.nombre.trim());
        fd.append('telefono', form.telefono.trim());
        fd.append('correo', form.correo.trim());
        if (archivo) fd.append('imagen', archivo); else fd.append('img', form.img.trim());
        fd.append('_method', 'PUT');
        await apiClient.post(`/marcas/${editId}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        showToast('Proveedor actualizado correctamente');
      } else {
        const fd = new FormData();
        fd.append('nombre', form.nombre.trim());
        fd.append('telefono', form.telefono.trim());
        fd.append('correo', form.correo.trim());
        fd.append('nit', String(Number(soloNitNum(form.nit))));
        if (archivo) fd.append('imagen', archivo);
        await apiClient.post('/marcas', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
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

  const columnas: DataTableColumn<Proveedor>[] = [
    {
      id: 'proveedor',
      header: 'Proveedor',
      accessor: (m) => m.nombre ?? '',
      cell: (m) => (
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
      ),
    },
    {
      id: 'nit',
      header: 'NIT',
      accessor: (m) => m.nit ?? '',
      cell: (m) => m.nit || '—',
    },
    {
      id: 'telefono',
      header: 'Teléfono',
      accessor: (m) => m.telefono ?? '',
      cell: (m) => m.telefono || '—',
    },
    {
      id: 'correo',
      header: 'Correo',
      accessor: (m) => m.correo ?? '',
      cell: (m) => m.correo || '—',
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
          cell: (m: Proveedor) => (
            <div className="mn-table-actions">
              <Boton variante="editar" type="button" className="mn-btn-edit" onClick={() => openEdit(m)} data-tooltip="Editar">Editar</Boton>
              <Boton variante="eliminar" type="button" className="mn-btn-del" onClick={() => pedirEliminar(m.id)} data-tooltip="Eliminar">Eliminar</Boton>
            </div>
          ),
        }]
      : []),
  ];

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
              type="search"
              name="buscar-proveedores"
              placeholder="Buscar por nombre, correo o teléfono..."
              aria-label="Buscar proveedor"
              autoComplete="off"
              spellCheck={false}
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
        <DataTable
          columnas={columnas}
          datos={filtered}
          obtenerId={(m) => m.id}
          tituloExportar="Listado de proveedores"
          archivoExportar="proveedores"
          etiqueta="proveedor"
          etiquetaPlural="proveedores"
          busqueda={false}
          ordenInicial={[{ id: 'proveedor', desc: false }]}
          mensajeVacio="No se encontraron proveedores"
          minWidth={760}
        />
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

      {!loading && vista === 'tarjetas' && filtered.length > 0 && (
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
        <div className="mn-modal-overlay" onClick={() => setModal(false)}>
          <div
            className="mn-modal-box"
            style={{ maxWidth: 980, width: '95%', maxHeight: '92vh', overflowY: 'auto', padding: 0, textAlign: 'left' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mn-form-panel" style={{ marginBottom: 0, border: 0, boxShadow: 'none' }}>
              <div className="mn-form-header">
                <h3>{editId ? 'Editar proveedor' : 'Nuevo proveedor'}</h3>
                <button type="button" className="mn-form-cerrar" onClick={() => setModal(false)} aria-label="Cerrar">×</button>
              </div>

              <div className="mn-form-body">
                <div className="mn-form-grid">
                  <div className="mn-form-left">
                    <div className="mn-field">
                      <label>Nombre <span className="mn-req">*</span></label>
                      <input style={bordeError(errores.nombre)} minLength={2} maxLength={100} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Ej. Postobón" />
                      {intentado && errores.nombre && <MensajeError>Escribe el nombre del proveedor (2 a 100 caracteres y al menos una letra).</MensajeError>}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                      <div className="mn-field">
                        <label>Teléfono <span className="mn-req">*</span></label>
                        <input
                          style={bordeError(errores.telefono)}
                          inputMode="numeric"
                          maxLength={10}
                          placeholder="Ej. 3001234567"
                          value={form.telefono}
                          onChange={(e) => setForm({ ...form, telefono: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                        />
                        {intentado && errores.telefono && <MensajeError>Escribe un teléfono de 7 a 10 dígitos.</MensajeError>}
                      </div>
                      <div className="mn-field">
                        <label>Correo <span className="mn-req">*</span></label>
                        <input style={bordeError(errores.correo)} type="email" maxLength={150} value={form.correo} onChange={(e) => setForm({ ...form, correo: e.target.value })} />
                        {intentado && errores.correo && <MensajeError>Escribe un correo electrónico válido.</MensajeError>}
                      </div>
                    </div>

                    {!editId && (
                      <div className="mn-field" style={{ maxWidth: 260 }}>
                        <label>NIT <span className="mn-req">*</span></label>
                        <input
                          style={bordeError(errores.nit)}
                          inputMode="numeric"
                          maxLength={11}
                          placeholder="Ej. 830047819-9"
                          value={form.nit}
                          onChange={(e) => setForm({ ...form, nit: limpiarNit(e.target.value) })}
                        />
                        {intentado && errores.nit && <MensajeError>El NIT debe tener 8 o 9 dígitos.</MensajeError>}
                      </div>
                    )}
                  </div>

                  <div className="mn-form-right">
                    <div className="mn-field">
                      <label>Logo <span className="mn-req">*</span></label>
                      <div
                        className={`mn-upload${preview || form.img ? ' has-img' : ''}${intentado && errores.img ? ' campo-error' : ''}`}
                        style={bordeError(errores.img)}
                        onClick={() => fileRef.current?.click()}
                      >
                        {preview || form.img ? (
                          <img
                            className="mn-upload-img"
                            src={preview ?? form.img}
                            alt="Vista previa"
                            onError={(e) => { (e.target as HTMLImageElement).src = proveedorFallback; }}
                          />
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
                          {archivo ? archivo.name : form.img ? 'Logo actual' : 'Ningún archivo seleccionado'}
                        </span>
                        <Boton variante="subir" type="button" className="mn-btn-pick" onClick={() => fileRef.current?.click()}>
                          {preview || form.img ? 'Cambiar' : 'Seleccionar'}
                        </Boton>
                      </div>
                      <input ref={fileRef} className="mn-file-input" type="file" accept="image/*" onChange={elegirLogo} />
                      {intentado && errores.img && <MensajeError>Selecciona el logo del proveedor.</MensajeError>}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mn-form-footer">
                <Boton variante={editId ? 'actualizar' : 'guardar'} type="button" className="mn-btn-submit" onClick={save}>{editId ? 'Actualizar' : 'Guardar proveedor'}</Boton>
                <Boton variante="cancelar" type="button" className="mn-btn-cancel" onClick={() => setModal(false)}>Cancelar</Boton>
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