import { useEffect, useState } from 'react';
import { validarCamposVisibles } from '../../utils/validarCampos';
import axios from 'axios';
import apiClient from '../../api/client';
import AdminLoading from '../../components/AdminLoading';
import DataTable, { type DataTableColumn } from '../../components/DataTable';
import { useToast } from '../../components/Toast';
import { Eye, EyeOff } from 'lucide-react';
import { MENSAJE_DESCONOCIDO, mensajeSeguro } from '../../utils/errores';
import { useEscape } from '../../hooks/useEscape';
import Boton from '../../components/Boton';
import { Cloud as CloudIcon, Database as DatabaseIcon, FolderOpen as FolderOpenIcon, RotateCcw as RotateCcwIcon, Unplug as UnplugIcon } from 'lucide-react';

const BACKUPS_CSS = `
.bk-pw{position:relative}
.bk-pw-toggle{position:absolute;right:12px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;padding:0;font-family:inherit;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;color:var(--text-600)}
.bk-hint{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--brand)}
.bk-badge{display:inline-block;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:700;line-height:1.6;white-space:nowrap}
.bk-badge-yes{background:rgba(29,153,84,.13);color:#1d7a44}
.bk-badge-no{background:var(--surface-3);color:var(--text-400)}
.bk-desc{font-size:13px;color:var(--text-600);line-height:1.55;margin:0 0 16px}
.bk-modo{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border:1.5px solid var(--border);border-radius:var(--r-sm);cursor:pointer;margin-bottom:10px;background:var(--surface);transition:border-color .15s,background .15s}
.bk-modo.activo{border-color:var(--brand);background:var(--surface-3)}
.bk-modo input{margin-top:3px;accent-color:var(--brand)}
.bk-modo strong{display:block;font-size:13px;color:var(--text-900);margin-bottom:3px}
.bk-modo p{margin:0;font-size:12px;color:var(--text-600);line-height:1.45}
.bk-warn{font-size:12px;color:#a2651a;background:rgba(232,130,26,.1);border:1px solid rgba(232,130,26,.3);border-radius:var(--r-sm);padding:10px 12px;line-height:1.5;margin:0 0 14px}
body.dark-mode .bk-confirmar{background:#e8821a !important;box-shadow:0 4px 14px rgba(232,130,26,.3) !important}
body.dark-mode .bk-warn{color:#fff;background:#000;border:1px solid #e8821a}
body.dark-mode .bk-modo,body.dark-mode .bk-modo.activo{background:#000;border-color:#e8821a}
.bk-archivo{display:flex;justify-content:space-between;gap:10px;padding:9px 10px;border-bottom:1px solid var(--border);font-size:13px;color:var(--text-900)}
.bk-archivo span:last-child{color:var(--text-400);font-size:12px;white-space:nowrap}
.bk-drive{display:flex;justify-content:space-between;align-items:center;gap:18px;flex-wrap:wrap;background:var(--surface);border:1px solid var(--border);border-radius:var(--r-lg);padding:22px 26px;box-shadow:var(--shadow-sm)}
.bk-drive h3{margin:0 0 4px;font-size:15px;font-weight:700;color:var(--text-900)}
.bk-drive p{margin:0;font-size:12.5px;color:var(--text-600);line-height:1.5;max-width:560px}
.bk-check{display:flex;gap:10px;align-items:flex-start;margin:16px 0 0;font-size:13px;font-weight:600;color:var(--text-900);cursor:pointer}
.bk-check input{margin-top:3px;accent-color:var(--brand)}
.bk-check small{display:block;font-weight:400;font-size:12px;color:var(--text-600);margin-top:2px;line-height:1.45}
`;


interface Backup {
  id: number;
  nombre: string;
  nombre_tabla: string;
  fecha: string;
  usuario_id: number;
  archivo?: string | null;
  ruta?: string | null;
  modo?: string | null;
  tamano_bytes?: number | null;
  total_registros?: number | null;
  tablas_incluidas?: string[] | string | null;
  subido_drive?: boolean | number | null;
  drive_file_id?: string | null;
}

interface Tabla {
  tabla: string;
  etiqueta: string;
  grupo?: string;
}

interface RespuestaGeneracion {
  success?: boolean;
  message?: string;
  archivo?: string;
  carpeta?: string;
  tablas?: string[];
  total?: number;
  registros?: number | unknown[];
  tamano_bytes?: number;
  total_registros?: number;
  id?: number;
  drive?: { success?: boolean; message?: string } | null;
}

interface RespuestaRestauracion {
  success?: boolean;
  message?: string;
  tablas_restauradas?: string[];
  total_filas?: number;
}

interface ArchivoDrive {
  id?: string;
  name?: string;
  nombre?: string;
  size?: number | string;
  createdTime?: string;
}

interface EstadoDrive {
  configurada: boolean;
  conectada: boolean;
}

type ModoRestauracion = 'replace' | 'merge';


const mensajeDeError = async (e: unknown): Promise<string> => {
  if (axios.isAxiosError(e)) {
    const status = e.response?.status;
    const data: unknown = e.response?.data;
    const mostrar = (v: unknown) => mensajeSeguro(v, status);
    if (data instanceof Blob) {
      try {
        const json = JSON.parse(await data.text()) as { message?: unknown; error?: unknown };
        const msg = mostrar(json?.message) || mostrar(json?.error);
        if (msg) return msg;
      } catch { /* el cuerpo no era JSON */ }
    } else if (data && typeof data === 'object') {
      const obj = data as { message?: unknown; error?: unknown };
      const msg = mostrar(obj.message) || mostrar(obj.error);
      if (msg) return msg;
    } else if (typeof data === 'string') {
      const msg = mostrar(data);
      if (msg) return msg;
    }
    if (!e.response) return 'No se pudo conectar con el servidor. Revisa tu conexión.';
    return MENSAJE_DESCONOCIDO;
  }
  return MENSAJE_DESCONOCIDO;
};

const descargarBlob = (blob: Blob, nombre: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

const nombreDesdeDisposition = (h: unknown): string | null => {
  if (typeof h !== 'string') return null;
  const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(h);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1].trim());
  } catch {
    return m[1].trim();
  }
};

const formatBytes = (b?: number | null): string => {
  if (!b || b <= 0) return '—';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
};

const extraerBackups = (payload: unknown): { items: Backup[]; total?: number } => {
  if (Array.isArray(payload)) return { items: payload as Backup[] };
  if (payload && typeof payload === 'object') {
    const obj = payload as { data?: unknown; total?: unknown };
    const items = Array.isArray(obj.data) ? (obj.data as Backup[]) : [];
    const total = typeof obj.total === 'number' ? obj.total : undefined;
    return { items, total };
  }
  return { items: [] };
};

const extraerArreglo = <T,>(payload: unknown): T[] => {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === 'object') {
    const data = (payload as { data?: unknown }).data;
    if (Array.isArray(data)) return data as T[];
  }
  return [];
};

const asegurarExtension = (base: string): string =>
  /\.sql\.enc$/i.test(base) ? base : `${base}.sql.enc`;

export default function BackupsAdmin() {
  const { showToast, confirmar } = useToast();
  const [items, setItems] = useState<Backup[]>([]);
  const [tablas, setTablas] = useState<Tabla[]>([]);
  const [buscar, setBuscar] = useState<string>('');
  // El navegador tiende a rellenar este campo con datos guardados (usuario/contraseña).
  // Se mantiene de solo lectura hasta que el usuario lo toca para impedir el autocompletado.
  const [buscarBloqueado, setBuscarBloqueado] = useState(true);
  const [loading, setLoading] = useState(true);


  const [modalGen, setModalGen] = useState(false);
  const [passGen, setPassGen] = useState('');
  const [verPassGen, setVerPassGen] = useState(false);
  const [generando, setGenerando] = useState(false);


  const [restoreSel, setRestoreSel] = useState<Backup | null>(null);
  const [restoreModo, setRestoreModo] = useState<ModoRestauracion>('replace');
  const [restorePass, setRestorePass] = useState('');
  const [restoreConfirm, setRestoreConfirm] = useState('');
  const [verRestorePass, setVerRestorePass] = useState(false);
  const [restaurando, setRestaurando] = useState(false);


  const [descargandoId, setDescargandoId] = useState<number | null>(null);
  const [subiendoDrive, setSubiendoDrive] = useState<number | null>(null);


  const [drive, setDrive] = useState<EstadoDrive>({ configurada: false, conectada: false });
  const [subirAlGenerar, setSubirAlGenerar] = useState(false);
  const [desconectando, setDesconectando] = useState(false);


  const [modalDrive, setModalDrive] = useState(false);
  useEscape([
    [modalGen && !generando, () => setModalGen(false)],
    [!!restoreSel && !restaurando, () => setRestoreSel(null)],
    [modalDrive, () => setModalDrive(false)],
  ]);
  const [driveArchivos, setDriveArchivos] = useState<ArchivoDrive[]>([]);
  const [cargandoDrive, setCargandoDrive] = useState(false);

  const filteredItems = items.filter((item) =>
    `${item.nombre_tabla ?? ''} ${item.nombre ?? ''} ${item.fecha ?? ''} ${item.archivo ?? ''}`
      .toLowerCase()
      .includes(buscar.toLowerCase())
  );

  const load = () => {
    return Promise.all([
      apiClient.get('/backups').catch(() => null),
      apiClient.get('/backups/tablas').catch(() => null),
    ]).then(([r1, r2]) => {
      const { items: backups } = extraerBackups(r1?.data);
      const listaTablas = extraerArreglo<Tabla>(r2?.data);
      setItems(backups);
      setTablas(listaTablas);
      setLoading(false);
    }).catch((e) => {
      console.error('Error en load:', e);
      setItems([]);
      setTablas([]);
      setLoading(false);
    });
  };

  const cargarEstadoDrive = async () => {
    try {
      const r = await apiClient.get<Partial<EstadoDrive>>('/backups/drive/estado');
      setDrive({ configurada: Boolean(r.data?.configurada), conectada: Boolean(r.data?.conectada) });
    } catch {
      setDrive({ configurada: false, conectada: false });
    }
  };

  useEffect(() => {
    load();
    cargarEstadoDrive();
    const alVolver = () => { cargarEstadoDrive(); };
    window.addEventListener('focus', alVolver);
    return () => window.removeEventListener('focus', alVolver);
  }, []);

  const esBackupCompleto = (b: Backup): boolean => {
    const detalle = (b.nombre_tabla ?? '').trim();
    if (!detalle || detalle.toUpperCase() === 'TODAS') return true;
    const incl = b.tablas_incluidas;
    if (Array.isArray(incl) && incl.length === tablas.length && tablas.length > 0) return true;
    return false;
  };

  const resumenContenido = (b: Backup): { texto: string; titulo: string } => {
    const incl = Array.isArray(b.tablas_incluidas)
      ? b.tablas_incluidas.join(', ')
      : typeof b.tablas_incluidas === 'string' && b.tablas_incluidas
        ? b.tablas_incluidas
        : (b.nombre_tabla ?? '');
    if (esBackupCompleto(b)) {
      return { texto: 'Base completa', titulo: 'Todas las tablas de la base de datos' };
    }
    const lista = incl.split(',').map((t) => t.trim()).filter(Boolean);
    if (lista.length > 1) return { texto: `${lista.length} tablas`, titulo: lista.join(', ') };
    return { texto: lista[0] ?? '—', titulo: lista[0] ?? '' };
  };


  const abrirModalGen = () => {
    setPassGen('');
    setVerPassGen(false);
    setSubirAlGenerar(false);
    setModalGen(true);
  };

  const generar = async () => {
    if (!passGen.trim()) {
      showToast('Ingresa tu contraseña para generar la copia.', true);
      return;
    }
    if (passGen.length < 6 || passGen.length > 64) {
      showToast('La contraseña debe tener entre 6 y 64 caracteres.', true);
      return;
    }
    setGenerando(true);
    try {
      const r = await apiClient.post<RespuestaGeneracion>('/backups', {
        password: passGen,
        subir_drive: drive.conectada && subirAlGenerar,
      });
      const data = r.data ?? {};

      if (data.success === false) {
        showToast(data.message || 'Error al generar la copia de seguridad.', true);
        return;
      }

      const registrosTotales = typeof data.registros === 'number'
        ? data.registros
        : Array.isArray(data.registros)
          ? data.registros.length
          : Number(data.total_registros) || 0;

      const numRegistros = registrosTotales > 0 ? ` · ${registrosTotales.toLocaleString('es-MX')} registros` : '';
      if (data.drive?.success === false) {
        showToast(`Copia generada y guardada en el servidor, pero no se pudo subir a Drive: ${data.drive.message ?? 'error desconocido'}`, true);
      } else if (data.drive?.success) {
        showToast(`Copia de seguridad generada${numRegistros}. Guardada en el servidor y en Google Drive.`);
      } else {
        showToast(`Copia de seguridad generada${numRegistros}. Ya está guardada en el servidor.`);
      }

      setModalGen(false);
      setPassGen('');
      load();
    } catch (e) {
      showToast(await mensajeDeError(e), true);
      console.error('Error generando la copia de seguridad:', e);
    } finally {
      setGenerando(false);
    }
  };


  const abrirModalRestore = (b: Backup) => {
    setRestoreSel(b);
    setRestoreModo('replace');
    setRestorePass('');
    setRestoreConfirm('');
    setVerRestorePass(false);
  };

  const confirmarRestaurar = async () => {
    if (!validarCamposVisibles()) return;
    if (!restoreSel) {
      showToast('No se seleccionó ninguna copia para restaurar.', true);
      return;
    }
    if (!restorePass.trim()) {
      showToast('Ingresa la contraseña de tu cuenta o la usada al crear la copia.', true);
      return;
    }
    if (restorePass.length < 6 || restorePass.length > 64) {
      showToast('La contraseña debe tener entre 6 y 64 caracteres.', true);
      return;
    }
    if (restoreModo === 'replace' && restoreConfirm.trim().toUpperCase() !== 'REEMPLAZAR') {
      showToast('Para reemplazar los datos escribe REEMPLAZAR en el campo de confirmación.', true);
      return;
    }
    setRestaurando(true);
    try {
      const r = await apiClient.post<RespuestaRestauracion>(
        `/backups/${restoreSel.id}/restaurar`,
        { password: restorePass, modo: restoreModo }
      );
      const data = r.data ?? {};
      if (data.success === false) {
        showToast(data.message || 'Error al restaurar la copia.', true);
        return;
      }
      const n = data.tablas_restauradas?.length ?? 0;
      const filas = data.total_filas ?? 0;
      showToast(`Copia restaurada: ${n} tabla${n === 1 ? '' : 's'} y ${filas} registro${filas === 1 ? '' : 's'} recuperados.`);
      setRestoreSel(null);
      setRestorePass('');
      load();
    } catch (e) {
      showToast(await mensajeDeError(e), true);
      console.error('Error restaurando la copia de seguridad:', e);
    } finally {
      setRestaurando(false);
    }
  };


  const descargarCifrado = async (b: Backup) => {
    setDescargandoId(b.id);
    try {
      const r = await apiClient.get<Blob>(`/backups/${b.id}/descargar`, { responseType: 'blob' });
      const cd: unknown = r.headers?.['content-disposition'];
      const nombre = nombreDesdeDisposition(cd)
        ?? asegurarExtension(b.archivo ?? b.nombre ?? `backup-${b.id}`);
      descargarBlob(r.data, nombre);
      showToast('Descarga iniciada: archivo cifrado (.sql.enc).');
    } catch (e) {
      showToast(await mensajeDeError(e), true);
    } finally {
      setDescargandoId(null);
    }
  };


  const conectarDrive = async () => {
    try {
      const r = await apiClient.get<{ url?: string }>('/backups/drive/auth');
      const url = r.data?.url;
      if (!url) {
        showToast('No se pudo obtener el enlace de autorización de Google.', true);
        return;
      }
      window.open(url, '_blank', 'noopener,noreferrer');
      showToast('Se abrió la autorización de Google Drive en una pestaña nueva.', false, true);
    } catch (e) {
      showToast(await mensajeDeError(e), true);
      console.error('Error conectando con Google Drive:', e);
    }
  };

  const desconectarDrive = async () => {
    const ok = await confirmar(
      '¿Desconectar Google Drive? Las copias que ya están en Drive se conservan, pero no podrás subir ni descargar desde aquí hasta volver a conectar.',
      'Sí, desconectar',
      true
    );
    if (!ok) return;
    setDesconectando(true);
    try {
      const r = await apiClient.post<{ message?: string }>('/backups/drive/desconectar');
      showToast(r.data?.message ?? 'Google Drive desconectado.');
      await cargarEstadoDrive();
    } catch (e) {
      showToast(await mensajeDeError(e), true);
    } finally {
      setDesconectando(false);
    }
  };

  const verCopiasDrive = async () => {
    setCargandoDrive(true);
    try {
      const r = await apiClient.get<{ archivos?: ArchivoDrive[] }>('/backups/drive/listar');
      setDriveArchivos(Array.isArray(r.data?.archivos) ? r.data.archivos : []);
      setModalDrive(true);
    } catch (e) {
      showToast(await mensajeDeError(e), true);
      console.error('Error listando copias de Drive:', e);
      cargarEstadoDrive();
    } finally {
      setCargandoDrive(false);
    }
  };

  const subirDrive = async (b: Backup) => {
    setSubiendoDrive(b.id);
    try {
      const r = await apiClient.post<{ success?: boolean; message?: string }>(`/backups/${b.id}/drive/subir`);
      showToast(r.data?.message ?? 'Copia subida a Google Drive correctamente.');
      load();
    } catch (e) {
      showToast(await mensajeDeError(e), true);
      console.error('Error subiendo la copia de seguridad a Drive:', e);
      cargarEstadoDrive();
    } finally {
      setSubiendoDrive(null);
    }
  };

  const descargarDeDrive = async (b: Backup) => {
    setDescargandoId(b.id);
    try {
      const r = await apiClient.get<Blob>(`/backups/${b.id}/drive/descargar`, { responseType: 'blob' });
      const cd: unknown = r.headers?.['content-disposition'];
      const nombre = nombreDesdeDisposition(cd)
        ?? asegurarExtension(b.archivo ?? b.nombre ?? `backup-${b.id}`);
      descargarBlob(r.data, nombre);
      showToast('Descarga iniciada desde Google Drive.');
    } catch (e) {
      showToast(await mensajeDeError(e), true);
    } finally {
      setDescargandoId(null);
    }
  };


  const del = async (b: Backup) => {
    const ok = await confirmar(
      b.subido_drive
        ? '¿Eliminar esta copia de seguridad? El archivo cifrado se borrará del servidor. La copia que está en Google Drive no se elimina. Esta acción no se puede deshacer.'
        : '¿Eliminar esta copia de seguridad? El archivo cifrado también se borrará del servidor. Esta acción no se puede deshacer.',
      'Sí, eliminar',
      true
    );
    if (!ok) return;
    try {
      await apiClient.delete(`/backups/${b.id}`);
      showToast('Copia de seguridad eliminada correctamente.');
      load();
    } catch (e) {
      showToast(await mensajeDeError(e), true);
    }
  };


  const inputPassword = (
    id: string,
    valor: string,
    setValor: (v: string) => void,
    ver: boolean,
    setVer: (v: boolean) => void,
    onEnter?: () => void,
    placeholder = 'Contraseña de tu cuenta'
  ) => (
    <div className="bk-pw">
      <input
        id={id}
        name={id}
        type={ver ? 'text' : 'password'}
        value={valor}
        required
        minLength={6}
        maxLength={64}
        autoComplete="current-password"
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => setValor(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && onEnter) onEnter(); }}
      />
      <button
        type="button"
        className="bk-pw-toggle"
        data-tooltip={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        onClick={() => setVer(!ver)}
        aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        title={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
      >
        {ver ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );

  const columnas: DataTableColumn<Backup>[] = [
    {
      id: 'id',
      header: '#',
      accessor: (b) => b.id,
      width: 70,
    },
    {
      id: 'contenido',
      header: 'Contenido',
      accessor: (b) => {
        const { texto, titulo } = resumenContenido(b);
        return `${texto} ${titulo ?? ''}`.trim();
      },
      exportValue: (b) => resumenContenido(b).texto,
      cell: (b) => {
        const { texto, titulo } = resumenContenido(b);
        return <span style={{ fontWeight: 600 }} title={titulo || undefined}>{texto}</span>;
      },
    },
    {
      id: 'fecha',
      header: 'Fecha y hora',
      accessor: (b) => (b.fecha ? new Date(b.fecha) : null),
      exportValue: (b) => (b.fecha ? new Date(b.fecha).toLocaleString(undefined, { hour12: true }) : ''),
      cell: (b) => (b.fecha ? new Date(b.fecha).toLocaleString(undefined, { hour12: true }) : '—'),
    },
    {
      id: 'tamano',
      header: 'Tamaño',
      accessor: (b) => b.tamano_bytes ?? 0,
      exportValue: (b) => formatBytes(b.tamano_bytes),
      align: 'right',
      cell: (b) => formatBytes(b.tamano_bytes),
    },
    {
      id: 'registros',
      header: 'Registros',
      accessor: (b) => Number(b.total_registros ?? 0),
      align: 'right',
      cell: (b) => (b.total_registros != null ? Number(b.total_registros).toLocaleString('es-MX') : '—'),
    },
    ...(drive.configurada
      ? [{
          id: 'drive',
          header: 'Drive',
          accessor: (b: Backup) => (b.subido_drive ? 'En Drive' : 'Solo servidor'),
          cell: (b: Backup) => {
            const enDrive = Boolean(b.subido_drive);
            return (
              <span className={`bk-badge ${enDrive ? 'bk-badge-yes' : 'bk-badge-no'}`}>
                {enDrive ? 'En Drive' : 'Solo servidor'}
              </span>
            );
          },
        }]
      : []),
    {
      id: 'acciones',
      header: 'Acciones',
      accessor: () => '',
      sortable: false,
      searchable: false,
      exportable: false,
      align: 'center',
      cell: (b) => {
        const ocupado = restaurando || generando;
        const enDrive = Boolean(b.subido_drive);
        return (
          <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Boton
              variante="restaurar"
              className="btn-icon btn-icon-restore btn-accion"
              onClick={() => abrirModalRestore(b)}
              disabled={ocupado}
              title="Restaurar"
            >
              Restaurar
            </Boton>
            <Boton
              variante="descargar"
              className="btn-icon btn-icon-edit btn-accion"
              onClick={() => descargarCifrado(b)}
              disabled={ocupado || descargandoId === b.id}
              title="Descargar esta copia cifrada a tu PC"
            >
              Descargar
            </Boton>
            {drive.conectada && (
              !enDrive ? (
                <Boton
                  variante="subir"
                  className="btn-accion"
                  onClick={() => subirDrive(b)}
                  disabled={ocupado || subiendoDrive === b.id}
                  title="A Drive"
                >
                  {subiendoDrive === b.id ? 'Subiendo…' : 'A Drive'}
                </Boton>
              ) : (
                <Boton
                  variante="descargar"
                  className="btn-accion"
                  onClick={() => descargarDeDrive(b)}
                  disabled={ocupado || descargandoId === b.id}
                  title="De Drive"
                >
                  {descargandoId === b.id ? 'Descargando…' : 'De Drive'}
                </Boton>
              )
            )}
            <Boton
              variante="eliminar"
              type="button"
              className="btn-icon btn-icon-del btn-accion"
              onClick={() => del(b)}
              disabled={ocupado}
              title="Eliminar"
            >
              Eliminar
            </Boton>
          </div>
        );
      },
    },
  ];

  return (
    <div className="page-inner backups-page">
      <style>{BACKUPS_CSS}</style>

      <div className="page-header">
        <div>
          <h1>Copias de seguridad</h1>
          <p className="subtitulo">Respaldo cifrado y restauración de la base de datos</p>
        </div>

        <div className="mn-search-wrap">
          <svg className="mn-search-icon" viewBox="0 0 24 24" width="18" height="18" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            className="mn-search"
            type="search"
            name="buscar-copias"
            placeholder="Buscar copia..."
            aria-label="Buscar copia"
            autoComplete="new-password"
            spellCheck={false}
            readOnly={buscarBloqueado}
            onFocus={() => setBuscarBloqueado(false)}
            onBlur={() => setBuscarBloqueado(true)}
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            maxLength={100}/>
        </div>
      </div>

      <div style={{ background: 'var(--surface)', borderRadius: 'var(--r-lg)', padding: 28, marginBottom: 28, border: '1px solid var(--border)', boxShadow: 'var(--shadow-sm)' }}>
        <h3 style={{ fontFamily: 'var(--font-sans)', fontSize: 16, fontWeight: 700, margin: '0 0 6px', color: 'var(--text-900)' }}>
          Generar copia de seguridad
        </h3>
        <p className="bk-desc">
          Se respalda <strong>toda la base de datos</strong> (usuarios, ventas, compras, productos, inventario y configuración)
          en un archivo cifrado con tu contraseña. Te la pediremos antes de generarla para confirmar que eres tú.
        </p>
        <button
          type="button"
          className="btn-save"
          onClick={abrirModalGen}
          disabled={generando}
          style={{ width: '100%', padding: '13px 20px', fontSize: 14 }}
        ><DatabaseIcon size={16} className="btn-ico" aria-hidden="true" />
          {generando ? 'Generando copia…' : 'Generar copia de seguridad'}
        </button>
      </div>

      {loading ? (
        <AdminLoading area texto="Cargando copias" subtexto="Revisando tus respaldos" />
      ) : (
        <DataTable
          columnas={columnas}
          datos={filteredItems}
          obtenerId={(b) => b.id}
          tituloExportar="Copias de seguridad"
          archivoExportar="backups"
          etiqueta="copia"
          etiquetaPlural="copias"
          busqueda={false}
          mensajeVacio={items.length === 0 ? 'No hay registros de copias de seguridad' : 'No hay copias que coincidan con tu búsqueda'}
          minWidth={860}
        />
      )}

      {/* ===================== Google Drive ===================== */}
      <div className="bk-drive" style={{ marginTop: 28 }}>
        <div>
          <h3>
            Google Drive{' '}
            {drive.conectada && <span className="bk-badge bk-badge-yes">Conectado</span>}
          </h3>
          <p>
            {!drive.configurada
              ? 'Google Drive no está habilitado en el servidor. Pide al administrador del sistema que configure las credenciales de Google.'
              : drive.conectada
                ? 'Tus copias cifradas pueden guardarse en tu Drive y descargarse desde cualquier dispositivo. Usa "A Drive" en cada copia, o márcalo al generar una nueva.'
                : 'Conecta tu cuenta de Google para guardar tus copias cifradas en la nube. Burguersoft solo accede a los archivos que él mismo sube.'}
          </p>
        </div>
        {drive.configurada && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {!drive.conectada ? (
              <button type="button" className="btn-save" onClick={conectarDrive}><CloudIcon size={16} className="btn-ico" aria-hidden="true" />Conectar con Google Drive</button>
            ) : (
              <>
                <button type="button" className="btn-cancel" onClick={verCopiasDrive} disabled={cargandoDrive}><FolderOpenIcon size={16} className="btn-ico" aria-hidden="true" />
                  {cargandoDrive ? 'Cargando…' : 'Ver copias en Drive'}
                </button>
                <button type="button" className="btn-cancel" onClick={desconectarDrive} disabled={desconectando}><UnplugIcon size={16} className="btn-ico" aria-hidden="true" />
                  {desconectando ? 'Desconectando…' : 'Desconectar'}
                </button>
              </>
            )}
          </div>
        )}
      </div>


      {modalGen && (
        <div className="modal-overlay open" onClick={() => { if (!generando) setModalGen(false); }}>
          <div
            className="modal-box"
            style={{ maxWidth: 460 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="bk-titulo-generar"
          >
            <button type="button" className="modal-x" disabled={generando} onClick={() => setModalGen(false)} aria-label="Cerrar">×</button>   {/* ➕ */}
            <h2 id="bk-titulo-generar">Generar copia de seguridad</h2>
            <p className="bk-desc">
              Se generará una copia <strong>completa de la base de datos</strong> en un archivo SQL cifrado
              (.sql.enc, AES-256-GCM). Ingresa tu contraseña para confirmar tu identidad.
            </p>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="bk-pass-generar">Contraseña de tu cuenta <span className="mn-req">*</span></label>
              {inputPassword('bk-pass-generar', passGen, setPassGen, verPassGen, setVerPassGen, generar)}
            </div>
            {drive.conectada && (
              <label className="bk-check">
                <input
                  type="checkbox"
                  checked={subirAlGenerar}
                  onChange={(e) => setSubirAlGenerar(e.target.checked)}
                  disabled={generando}
                />
                <span>
                  Subir también a Google Drive
                  <small>Se guarda una copia cifrada en tu Drive además del servidor.</small>
                </span>
              </label>
            )}
            <div className="modal-actions">
              <Boton variante="cancelar" className="btn-cancel" onClick={() => setModalGen(false)} disabled={generando}>Cancelar</Boton>
              <button type="button" className="btn-save" onClick={generar} disabled={generando}><DatabaseIcon size={16} className="btn-ico" aria-hidden="true" />
                {generando ? 'Generando...' : 'Generar copia'}
              </button>
            </div>
          </div>
        </div>
      )}


      {restoreSel && (
        <div className="modal-overlay open" onClick={() => { if (!restaurando) setRestoreSel(null); }}>
          <div
            className="modal-box"
            style={{ maxWidth: 520 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="bk-titulo-restaurar"
          >
            <button type="button" className="modal-x" disabled={restaurando} onClick={() => setRestoreSel(null)} aria-label="Cerrar">×</button>   {/* ➕ */}
            <h2 id="bk-titulo-restaurar">Restaurar copia de seguridad</h2>
            <p className="bk-desc">
              Copia <strong>#{restoreSel.id}</strong> — {resumenContenido(restoreSel).texto}, del{' '}
              {restoreSel.fecha ? new Date(restoreSel.fecha).toLocaleString(undefined, { hour12: true }) : '—'}.
            </p>

            <label className={`bk-modo ${restoreModo === 'replace' ? 'activo' : ''}`}>
              <input
                type="radio"
                name="bk-modo-restaurar"
                checked={restoreModo === 'replace'}
                onChange={() => setRestoreModo('replace')}
              />
              <div>
                <strong>Reemplazar datos (restauración completa)</strong>
                <p>
                  Vacía las tablas incluidas en la copia y vuelve a cargar sus datos tal como estaban.
                  Los datos actuales de esas tablas se perderán por completo.
                </p>
              </div>
            </label>

            <label className={`bk-modo ${restoreModo === 'merge' ? 'activo' : ''}`}>
              <input
                type="radio"
                name="bk-modo-restaurar"
                checked={restoreModo === 'merge'}
                onChange={() => setRestoreModo('merge')}
              />
              <div>
                <strong>Combinar con datos actuales</strong>
                <p>
                  Inserta únicamente los registros que no existan en la base de datos, sin borrar ni
                  modificar los actuales y sin duplicar información.
                </p>
              </div>
            </label>

            <p className="bk-warn">
              ATENCIÓN: antes de restaurar, el sistema creará automáticamente una copia de seguridad de
              prevención (PRE-RESTAURACIÓN) por si necesitas deshacer el proceso.
            </p>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="bk-pass-restaurar">Contraseña de tu cuenta o de la copia <span className="mn-req">*</span></label>
              {inputPassword('bk-pass-restaurar', restorePass, setRestorePass, verRestorePass, setVerRestorePass, confirmarRestaurar, 'Contraseña de tu cuenta o de la copia')}
            </div>

            {restoreModo === 'replace' && (
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="bk-confirmar-restaurar">
                  Escribe <strong>REEMPLAZAR</strong> para confirmar <span className="mn-req">*</span>
                </label>
                <input
                  id="bk-confirmar-restaurar"
                  type="text"
                  value={restoreConfirm}
                  maxLength={20}
                  autoComplete="off"
                  placeholder="REEMPLAZAR"
                  onChange={(e) => setRestoreConfirm(e.target.value)}
                />
              </div>
            )}

            <div className="modal-actions">
              <Boton variante="cancelar" className="btn-cancel" onClick={() => setRestoreSel(null)} disabled={restaurando}>Cancelar</Boton>
              <button
                type="button"
                className="btn-save bk-confirmar"
                onClick={confirmarRestaurar}
                disabled={restaurando}
                style={restoreModo === 'replace' ? { background: 'var(--danger)', boxShadow: '0 4px 14px rgba(200,56,42,.3)' } : undefined}
              ><RotateCcwIcon size={16} className="btn-ico" aria-hidden="true" />
                {restaurando ? 'Restaurando...' : 'Confirmar restauración'}
              </button>
            </div>
          </div>
        </div>
      )}


      {modalDrive && (
        <div className="modal-overlay open" onClick={() => setModalDrive(false)}>
          <div
            className="modal-box"
            style={{ maxWidth: 520 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="bk-titulo-drive"
          >
            <button type="button" className="modal-x" onClick={() => setModalDrive(false)} aria-label="Cerrar">×</button>   {/* ➕ */}
            <h2 id="bk-titulo-drive">Copias en Google Drive</h2>
            {driveArchivos.length > 0 ? (
              <div style={{ maxHeight: 340, overflowY: 'auto', marginBottom: 8 }}>
                {driveArchivos.map((f, i) => (
                  <div className="bk-archivo" key={f.id ?? i}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={f.name ?? f.nombre}>
                      {f.name ?? f.nombre ?? `Archivo ${i + 1}`}
                    </span>
                    <span>
                      {[
                        f.createdTime ? new Date(f.createdTime).toLocaleDateString('es-MX') : '',
                        f.size != null && f.size !== '' ? formatBytes(Number(f.size)) : '',
                      ].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="bk-desc">No hay copias almacenadas en Google Drive todavía.</p>

            )}
            <div className="modal-actions">
              <Boton variante="volver" className="btn-cancel" onClick={() => setModalDrive(false)}>Cerrar</Boton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}