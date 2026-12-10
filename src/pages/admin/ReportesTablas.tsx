import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import apiClient from '../../api/client';
import AdminLoading from '../../components/AdminLoading';
import AdminDatePicker from '../../components/AdminDatePicker';
import ReportesAdmin from './ReportesAdmin';
import DataTable, { type DataTableColumn } from '../../components/DataTable';

/* ---------- Tipos mínimos (solo lo que usa este reporte) ---------- */
interface Detalle { cantidad: number; subtotal: number; producto?: { id?: number; nombre?: string } }
interface Venta {
  id: number; fecha: string; valor_total: number; metodo_pago: string; estado: string;
  tipo_entrega: string; usuario_id: number; cliente_nombre?: string | null;
  telefono_contacto?: string | null; direccion?: string | null; barrio?: string | null;
  usuario?: { nombre: string; apellido: string }; detalles: Detalle[];
}
interface Compra { id: number; fecha: string; metodo_pago: string; valor_total: number; detalles: unknown[] }
interface Producto { id: number; nombre: string; valor: number; categoria?: string | null; activo?: boolean }
interface UsuarioApi {
  id: number; nombre: string; apellido: string; email?: string; correo?: string;
  telefono?: string | null; estado?: string | number | boolean; rol?: { nombre: string };
}

const TABS = [
  { tipo: 'ventas', label: 'Ventas' },
  { tipo: 'productos', label: 'Productos' },
  { tipo: 'compras', label: 'Compras' },
  { tipo: 'clientes', label: 'Clientes' },
];

const cop = (n: number) => `$${Math.round(n || 0).toLocaleString('es-CO')}`;
const dia = (f: string) => new Date(f).toLocaleDateString('es-CO');
const toArray = <T,>(d: unknown): T[] =>
  Array.isArray(d) ? d : Array.isArray((d as { data?: T[] })?.data) ? (d as { data: T[] }).data : [];
const contable = (v: Venta) => v.estado === 'Pagado';

export default function ReportesTablas() {
  const { tipo = '' } = useParams();
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [compras, setCompras] = useState<Compra[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioApi[]>([]);
  const [cargando, setCargando] = useState(true);
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const alCambiarRango = useCallback((d: string, h: string) => { setDesde(d); setHasta(h); }, []);

  useEffect(() => {
    let vivo = true;
    Promise.allSettled([
      apiClient.get('/ventas', { params: { todas: 1 } }),
      apiClient.get('/compras'),
      apiClient.get('/productos', { params: { todos: 1 } }),
      apiClient.get('/usuarios'),
    ]).then(([v, c, p, u]) => {
      if (!vivo) return;
      if (v.status === 'fulfilled') setVentas(toArray<Venta>(v.value.data));
      if (c.status === 'fulfilled') setCompras(toArray<Compra>(c.value.data));
      if (p.status === 'fulfilled') setProductos(toArray<Producto>(p.value.data));
      if (u.status === 'fulfilled') setUsuarios(toArray<UsuarioApi>(u.value.data));
      setCargando(false);
    });
    return () => { vivo = false; };
  }, []);

  const enRango = <T extends { fecha: string }>(l: T[]) =>
    l.filter((x) => {
      const d = x.fecha.slice(0, 10);
      return (!desde || d >= desde) && (!hasta || d <= hasta);
    });

  const vRango = useMemo(() => enRango(ventas), [ventas, desde, hasta]);
  const cRango = useMemo(() => enRango(compras), [compras, desde, hasta]);

  /* ---------- Productos: unidades e ingresos vendidos ---------- */
  const filasProductos = useMemo(() => {
    const m = new Map<string, { cant: number; total: number }>();
    vRango.filter(contable).forEach((v) =>
      v.detalles?.forEach((d) => {
        const k = d.producto?.nombre ?? 'Sin nombre';
        const a = m.get(k) ?? { cant: 0, total: 0 };
        m.set(k, { cant: a.cant + d.cantidad, total: a.total + Number(d.subtotal) });
      }));
    return productos.map((p) => ({ ...p, cant: m.get(p.nombre)?.cant ?? 0, total: m.get(p.nombre)?.total ?? 0 }));
  }, [productos, vRango]);

  /* ---------- Clientes: usuarios + su actividad + última dirección ---------- */
  const filasClientes = useMemo(() => {
    const ordenadas = [...vRango].sort((a, b) => +new Date(b.fecha) - +new Date(a.fecha));
    return usuarios
      .filter((u) => (u.rol?.nombre ?? '').toLowerCase() === 'cliente')
      .map((u) => {
        const mias = ordenadas.filter((v) => v.usuario_id === u.id);
        const conDir = mias.find((v) => v.direccion);
        return {
          id: u.id,
          nombre: `${u.nombre} ${u.apellido}`.trim(),
          correo: u.email ?? u.correo ?? '',
          telefono: u.telefono ?? mias.find((v) => v.telefono_contacto)?.telefono_contacto ?? '',
          direccion: conDir ? [conDir.direccion, conDir.barrio].filter(Boolean).join(', ') : '',
          pedidos: mias.length,
          total: mias.filter(contable).reduce((s, v) => s + Number(v.valor_total), 0),
          ultima: mias[0]?.fecha ?? '',
        };
      });
  }, [usuarios, vRango]);

  /* ---------- Columnas ---------- */
  const colVentas: DataTableColumn<Venta>[] = [
    { id: 'id', header: '#', accessor: (v) => v.id, width: 80 },
    { id: 'fecha', header: 'Fecha', accessor: (v) => new Date(v.fecha), exportValue: (v) => dia(v.fecha), cell: (v) => dia(v.fecha) },
    { id: 'cliente', header: 'Cliente', accessor: (v) => v.cliente_nombre || (v.usuario ? `${v.usuario.nombre} ${v.usuario.apellido}` : 'Mostrador') },
    { id: 'entrega', header: 'Entrega', accessor: (v) => v.tipo_entrega },
    { id: 'dir', header: 'Dirección', accessor: (v) => [v.direccion, v.barrio].filter(Boolean).join(', ') },
    { id: 'pago', header: 'Pago', accessor: (v) => v.metodo_pago },
    { id: 'estado', header: 'Estado', accessor: (v) => v.estado },
    { id: 'total', header: 'Total', align: 'right', accessor: (v) => Number(v.valor_total), exportValue: (v) => Number(v.valor_total), cell: (v) => cop(v.valor_total) },
  ];
  const colProductos: DataTableColumn<(typeof filasProductos)[number]>[] = [
    { id: 'nombre', header: 'Producto', accessor: (p) => p.nombre },
    { id: 'cat', header: 'Categoría', accessor: (p) => p.categoria },
    { id: 'valor', header: 'Precio', align: 'right', accessor: (p) => Number(p.valor), cell: (p) => cop(p.valor) },
    { id: 'cant', header: 'Unidades vendidas', align: 'right', accessor: (p) => p.cant },
    { id: 'total', header: 'Ingresos', align: 'right', accessor: (p) => p.total, cell: (p) => cop(p.total) },
    { id: 'activo', header: 'Estado', accessor: (p) => (p.activo === false ? 'Inactivo' : 'Activo') },
  ];
  const colCompras: DataTableColumn<Compra>[] = [
    { id: 'id', header: '#', accessor: (c) => c.id, width: 80 },
    { id: 'fecha', header: 'Fecha', accessor: (c) => new Date(c.fecha), exportValue: (c) => dia(c.fecha), cell: (c) => dia(c.fecha) },
    { id: 'pago', header: 'Pago', accessor: (c) => c.metodo_pago },
    { id: 'items', header: 'Ítems', align: 'right', accessor: (c) => c.detalles?.length ?? 0 },
    { id: 'total', header: 'Total', align: 'right', accessor: (c) => Number(c.valor_total), cell: (c) => cop(c.valor_total) },
  ];
  const colClientes: DataTableColumn<(typeof filasClientes)[number]>[] = [
    { id: 'nombre', header: 'Cliente', accessor: (c) => c.nombre },
    { id: 'correo', header: 'Correo', accessor: (c) => c.correo },
    { id: 'tel', header: 'Teléfono', accessor: (c) => c.telefono },
    { id: 'dir', header: 'Última dirección', accessor: (c) => c.direccion },
    { id: 'pedidos', header: 'Pedidos', align: 'right', accessor: (c) => c.pedidos },
    { id: 'total', header: 'Total comprado', align: 'right', accessor: (c) => c.total, cell: (c) => cop(c.total) },
    { id: 'ultima', header: 'Última compra', accessor: (c) => (c.ultima ? new Date(c.ultima) : null), exportValue: (c) => (c.ultima ? dia(c.ultima) : '—'), cell: (c) => (c.ultima ? dia(c.ultima) : '—') },
  ];

  if (!TABS.some((t) => t.tipo === tipo)) return <Navigate to="/reportes/ventas" replace />;
  if (cargando) {
    return (
      <div className="page-inner">
        <AdminLoading area texto="Cargando reportes" subtexto="Preparando las tablas de información" />
      </div>
    );
  }

  const conGraficas = tipo !== 'clientes';
  const filtros = conGraficas ? undefined : (
    <>
      <AdminDatePicker label="Desde" value={desde} max={hasta || undefined} onChange={setDesde} />
      <AdminDatePicker label="Hasta" value={hasta} min={desde || undefined} onChange={setHasta} />
    </>
  );
  const comunes = { filtros, busqueda: true, exportable: true, obtenerId: (_: unknown, i: number) => i } as const;

  const tabla = (
    <>
      {tipo === 'ventas' && <DataTable {...comunes} columnas={colVentas} datos={vRango} tituloExportar="Reporte de ventas" archivoExportar="reporte-ventas" etiqueta="venta" ordenInicial={[{ id: 'fecha', desc: true }]} minWidth={900} />}
      {tipo === 'productos' && <DataTable {...comunes} columnas={colProductos} datos={filasProductos} tituloExportar="Reporte de productos" archivoExportar="reporte-productos" etiqueta="producto" ordenInicial={[{ id: 'cant', desc: true }]} minWidth={800} />}
      {tipo === 'compras' && <DataTable {...comunes} columnas={colCompras} datos={cRango} tituloExportar="Reporte de compras" archivoExportar="reporte-compras" etiqueta="compra" ordenInicial={[{ id: 'fecha', desc: true }]} />}
      {tipo === 'clientes' && <DataTable {...comunes} columnas={colClientes} datos={filasClientes} tituloExportar="Reporte de clientes" archivoExportar="reporte-clientes" etiqueta="cliente" ordenInicial={[{ id: 'total', desc: true }]} minWidth={900} />}
    </>
  );

  if (!conGraficas) {
    return (
      <div className="page-inner reportes-page">
        <div className="page-header">
          <div>
            <h1>Reporte de clientes</h1>
            <p className="subtitulo">Clientes registrados con su actividad y última dirección de entrega</p>
          </div>
        </div>
        {tabla}
      </div>
    );
  }

  return (
    <>
      <ReportesAdmin vista={tipo as 'ventas' | 'productos' | 'compras'} onRango={alCambiarRango} />
      <div className="page-inner reportes-page" style={{ paddingTop: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '8px 0 14px' }}>
          <h2 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>Detalle de {tipo}</h2>
        </div>
        {tabla}
      </div>
    </>
  );
}