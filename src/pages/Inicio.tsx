import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  ChefHat,
  ClipboardList,
  CreditCard,
  DollarSign,
  Download,
  Package,
  Receipt,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import usuarioPerfil from '../assets/img/usuario-perfil.png';
import { useAuth } from '../hooks/useAuth';
import AlertasIA from '../components/AlertasIA';
import AdminLoading from '../components/AdminLoading';
import apiClient from '../api/client';
import { mensajeError } from '../utils/errores';
import { normalizarRol, type RolNormalizado } from '../utils/roles';

type DiaEstadistica = { dia: string; total: number; pedidos: number };
type ProductoEstadistica = { nombre: string; cantidad: number };
type PagoEstadistica = { metodo: string; total: number };

type Estadisticas = {
  dias: number;
  total_periodo: number;
  pedidos_periodo: number;
  total_previo: number;
  ventas_hoy: number;
  ingresos_hoy: number;
  total_ventas: number;
  ingresos_totales: number;
  por_dia: DiaEstadistica[];
  por_producto: ProductoEstadistica[];
  por_pago: PagoEstadistica[];
};

const TTL_ESTADISTICAS_MS = 60_000;
const cacheEstadisticas = new Map<string, { datos: Estadisticas; expira: number }>();

function leerCacheEstadisticas(clave: string): Estadisticas | null {
  const entrada = cacheEstadisticas.get(clave);
  if (!entrada || entrada.expira <= Date.now()) {
    cacheEstadisticas.delete(clave);
    return null;
  }
  return entrada.datos;
}

type AccesoRapido = {
  a: string;
  titulo: string;
  texto: string;
  Icono: typeof ShoppingCart;
};

const numeroSeguro = (valor: unknown) =>
  typeof valor === 'number' && Number.isFinite(valor) ? valor : 0;

/** Deja las estadísticas en una forma segura aunque el servidor responda distinto. */
function normalizarEstadisticas(crudo: unknown): Estadisticas | null {
  if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) return null;
  const datos = crudo as Partial<Estadisticas>;
  return {
    dias: numeroSeguro(datos.dias),
    total_periodo: numeroSeguro(datos.total_periodo),
    pedidos_periodo: numeroSeguro(datos.pedidos_periodo),
    total_previo: numeroSeguro(datos.total_previo),
    ventas_hoy: numeroSeguro(datos.ventas_hoy),
    ingresos_hoy: numeroSeguro(datos.ingresos_hoy),
    total_ventas: numeroSeguro(datos.total_ventas),
    ingresos_totales: numeroSeguro(datos.ingresos_totales),
    por_dia: Array.isArray(datos.por_dia) ? datos.por_dia : [],
    por_producto: Array.isArray(datos.por_producto) ? datos.por_producto : [],
    por_pago: Array.isArray(datos.por_pago) ? datos.por_pago : [],
  };
}

function formatReloj(fecha: Date): string {
  let horas = fecha.getHours();
  const sufijo = horas >= 12 ? 'pm' : 'am';
  horas %= 12;
  if (horas === 0) horas = 12;
  const minutos = String(fecha.getMinutes()).padStart(2, '0');
  const segundos = String(fecha.getSeconds()).padStart(2, '0');
  return `${horas}:${minutos}:${segundos} ${sufijo}`;
}

function formatFecha(fecha: Date): string {
  return fecha.toLocaleDateString('es-ES', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function saludo(fecha: Date): string {
  const h = fecha.getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

function capitalizar(t: string): string {
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const moneda = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

const numero = new Intl.NumberFormat('es-CO');

function dinero(valor: number): string {
  return moneda.format(Number.isFinite(valor) ? valor : 0);
}

function diaCorto(fechaIso: string): string {
  const fecha = new Date(`${fechaIso}T00:00:00`);
  return fecha.toLocaleDateString('es-CO', { weekday: 'short' });
}

function diaNumero(fechaIso: string): string {
  const fecha = new Date(`${fechaIso}T00:00:00`);
  return String(fecha.getDate());
}

function variacion(actual: number, previo: number): number | null {
  if (!previo) return null;
  return ((actual - previo) / previo) * 100;
}

function accesosPorRol(rol: RolNormalizado | ''): AccesoRapido[] {
  const comunes: AccesoRapido[] = [
    {
      a: '/pedidos-en-vivo',
      titulo: 'Pedidos en vivo',
      texto: 'Sigue el flujo de cocina, meseros y caja.',
      Icono: ClipboardList,
    },
    {
      a: '/menu',
      titulo: 'Menú',
      texto: 'Productos, precios y disponibilidad.',
      Icono: UtensilsCrossed,
    },
    {
      a: '/ayuda-admin',
      titulo: 'Ayuda y manuales',
      texto: 'Descarga el manual de tu rol.',
      Icono: Download,
    },
  ];

  if (rol === 'admin') {
    return [
      {
        a: '/ventas',
        titulo: 'Ventas',
        texto: 'Consulta y registra las ventas del día.',
        Icono: ShoppingCart,
      },
      {
        a: '/reportes',
        titulo: 'Reportes',
        texto: 'Analiza el desempeño y exporta resultados.',
        Icono: Receipt,
      },
      {
        a: '/inventario',
        titulo: 'Inventario',
        texto: 'Revisa existencias y productos por agotarse.',
        Icono: Package,
      },
      {
        a: '/usuarios',
        titulo: 'Usuarios',
        texto: 'Administra cuentas, roles y accesos.',
        Icono: Users,
      },
      ...comunes,
    ];
  }

  if (rol === 'cajero') {
    return [
      {
        a: '/ventas',
        titulo: 'Ventas',
        texto: 'Cobra pedidos y consulta operaciones.',
        Icono: ShoppingCart,
      },
      {
        a: '/cierre-inventario',
        titulo: 'Cierre de inventario',
        texto: 'Registra el conteo del turno.',
        Icono: Package,
      },
      ...comunes,
    ];
  }

  if (rol === 'cocinero') {
    return [
      {
        a: '/pedidos-en-vivo',
        titulo: 'Cocina',
        texto: 'Toma pedidos y marca los preparados.',
        Icono: ChefHat,
      },
      ...comunes,
    ];
  }

  return comunes;
}

export default function Inicio() {
  const { user } = useAuth();
  const [ahora, setAhora] = useState(() => new Date());
  const [toastVisible, setToastVisible] = useState(false);
  const [dias, setDias] = useState<7 | 30>(7);
  const claveEstadisticas = `${user?.id ?? user?.email ?? 'sin-usuario'}:${dias}`;
  const [datos, setDatos] = useState<Estadisticas | null>(() => leerCacheEstadisticas(claveEstadisticas));
  // Admin: arranca en "cargando" para no mostrar un instante el aviso de "sin estadísticas".
  const [cargando, setCargando] = useState(
    () => normalizarRol(user?.role ?? 'Cliente') === 'admin' && !leerCacheEstadisticas(claveEstadisticas)
  );
  const [error, setError] = useState('');
  const location = useLocation();

  const rol = user?.role ?? 'Cliente';
  const nombre = user?.name ?? 'Usuario';
  const rolNormalizado = normalizarRol(rol);
  const esAdmin = rolNormalizado === 'admin';

  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (location.state?.toast === 'login_ok') {
    // El estado de navegación sobrevive a F5: se borra para que el aviso no vuelva a salir al recargar.
    window.history.replaceState({ ...window.history.state, usr: null }, '');
      const mostrar = setTimeout(() => setToastVisible(true), 100);
      const ocultar = setTimeout(() => setToastVisible(false), 3500);
      return () => {
        clearTimeout(mostrar);
        clearTimeout(ocultar);
      };
    }
  }, [location.state]);

  const cargarEstadisticas = useCallback(async (forzar = false) => {
    if (!esAdmin) return;
    if (!forzar) {
      const cacheadas = leerCacheEstadisticas(claveEstadisticas);
      if (cacheadas) {
        setDatos(cacheadas);
        setError('');
        setCargando(false);
        return;
      }
    }

    setCargando(true);
    setError('');
    try {
      const { data } = await apiClient.get<Estadisticas>('/ventas/estadisticas', {
        params: { dias },
      });
      const normalizadas = normalizarEstadisticas(data);
      if (!normalizadas) {
        setDatos(null);
        setError('No se pudieron cargar las estadísticas');
        return;
      }
      cacheEstadisticas.set(claveEstadisticas, {
        datos: normalizadas,
        expira: Date.now() + TTL_ESTADISTICAS_MS,
      });
      setDatos(normalizadas);
    } catch (err) {
      setError(mensajeError(err, 'No se pudieron cargar las estadísticas'));
    } finally {
      setCargando(false);
    }
  }, [claveEstadisticas, dias, esAdmin]);

  useEffect(() => {
    void cargarEstadisticas();
  }, [cargarEstadisticas]);

  const accesos = useMemo(() => accesosPorRol(rolNormalizado), [rolNormalizado]);

  const maxDia = useMemo(
    () => Math.max(1, ...(datos?.por_dia.map((d) => d.total) ?? [1])),
    [datos]
  );

  const maxProducto = useMemo(
    () =>
      Math.max(1, ...(datos?.por_producto.map((p) => p.cantidad) ?? [1])),
    [datos]
  );

  const totalPagos = useMemo(
    () => (datos?.por_pago ?? []).reduce((total, p) => total + p.total, 0),
    [datos]
  );

  const cambioPeriodo = datos ? variacion(datos.total_periodo, datos.total_previo) : null;

  return (
    <div className="dashboard-wrap">
      <div className="page-header">
        <div>
          <h1>Panel de inicio</h1>
          <p className="subtitulo">Resumen de la operación de El Oriente</p>
        </div>
      </div>

      <div className="wb">
        <div className="wb-info">
          <span className="wb-saludo">{saludo(ahora)}</span>
          <h2 className="wb-nombre">{nombre}</h2>
          <span className="wb-rol">{rol}</span>
          <div className="wb-fecha">
            <span>{capitalizar(formatFecha(ahora))}</span>
            <span className="wb-punto">•</span>
            <span className="wb-hora">{formatReloj(ahora)}</span>
          </div>
        </div>
        <div className="wb-avatar">
          <img src={usuarioPerfil} alt="" />
        </div>
      </div>

      {rol !== 'Cliente' && <AlertasIA />}

      {esAdmin && (
        <section className="dash-stats" aria-labelledby="dash-stats-titulo">
          <div className="dash-stats-head">
            <div>
              <h3 id="dash-stats-titulo">Resumen de la empresa</h3>
              <p>Estadísticas de los módulos y del movimiento comercial.</p>
            </div>
            <div className="dash-stats-acciones">
              <div className="dash-tabs" role="group" aria-label="Periodo de las estadísticas">
                <button
                  type="button"
                  className={`dash-tab${dias === 7 ? ' activo' : ''}`}
                  aria-pressed={dias === 7}
                  onClick={() => setDias(7)}
                >
                  7 días
                </button>
                <button
                  type="button"
                  className={`dash-tab${dias === 30 ? ' activo' : ''}`}
                  aria-pressed={dias === 30}
                  onClick={() => setDias(30)}
                >
                  30 días
                </button>
              </div>
              <button
                type="button"
                className="dash-refrescar"
                onClick={() => void cargarEstadisticas(true)}
                disabled={cargando}
              >
                <RefreshCw size={15} className={cargando ? 'dash-girando' : undefined} />
                {cargando ? 'Actualizando…' : 'Actualizar'}
              </button>
            </div>
          </div>

          {error && (
            <p className="dash-error" role="alert">
              {error}
            </p>
          )}

          {!datos && cargando && <AdminLoading texto="Cargando estadísticas" subtexto="Preparando el resumen de la empresa" compact />}

          {!datos && !cargando && !error && (
            <p className="dash-vacio">Todavía no hay estadísticas para mostrar en este periodo.</p>
          )}

          {datos && (
            <>
              <div className="dash-kpis">
                <article className="dash-kpi">
                  <div className="dash-kpi-icono dash-kpi-icono-verde">
                    <DollarSign size={20} />
                  </div>
                  <span className="dash-kpi-label">Ingresos de hoy</span>
                  <strong className="dash-kpi-valor">{dinero(datos.ingresos_hoy)}</strong>
                  <span className="dash-kpi-hint">{numero.format(datos.ventas_hoy)} ventas pagadas hoy</span>
                </article>

                <article className="dash-kpi">
                  <div className="dash-kpi-icono">
                    <ShoppingBag size={20} />
                  </div>
                  <span className="dash-kpi-label">Ventas de hoy</span>
                  <strong className="dash-kpi-valor">{numero.format(datos.ventas_hoy)}</strong>
                  <span className="dash-kpi-hint">Pedidos entregados y pagados</span>
                </article>

                <article className="dash-kpi">
                  <div className="dash-kpi-icono">
                    <CalendarDays size={20} />
                  </div>
                  <span className="dash-kpi-label">Ingresos del periodo</span>
                  <strong className="dash-kpi-valor">{dinero(datos.total_periodo)}</strong>
                  <span className={`dash-kpi-hint${cambioPeriodo === null ? '' : cambioPeriodo >= 0 ? ' dash-positivo' : ' dash-negativo'}`}>
                    {cambioPeriodo === null ? (
                      `Últimos ${datos.dias} días`
                    ) : (
                      <>
                        {cambioPeriodo >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                        {`${Math.abs(cambioPeriodo).toFixed(1)}% frente al periodo anterior`}
                      </>
                    )}
                  </span>
                </article>

                <article className="dash-kpi">
                  <div className="dash-kpi-icono">
                    <Receipt size={20} />
                  </div>
                  <span className="dash-kpi-label">Pedidos del periodo</span>
                  <strong className="dash-kpi-valor">{numero.format(datos.pedidos_periodo)}</strong>
                  <span className="dash-kpi-hint">Promedio: {dinero(datos.pedidos_periodo ? datos.total_periodo / datos.pedidos_periodo : 0)} por pedido</span>
                </article>

                <article className="dash-kpi">
                  <div className="dash-kpi-icono">
                    <Users size={20} />
                  </div>
                  <span className="dash-kpi-label">Ventas históricas</span>
                  <strong className="dash-kpi-valor">{numero.format(datos.total_ventas)}</strong>
                  <span className="dash-kpi-hint">{dinero(datos.ingresos_totales)} acumulados</span>
                </article>

                <article className="dash-kpi">
                  <div className="dash-kpi-icono">
                    <CreditCard size={20} />
                  </div>
                  <span className="dash-kpi-label">Métodos de pago</span>
                  <strong className="dash-kpi-valor">{numero.format(datos.por_pago.length)}</strong>
                  <span className="dash-kpi-hint">Activos en el periodo consultado</span>
                </article>
              </div>

              <div className="dash-grid">
                <article className="dash-panel dash-panel-ancho">
                  <div className="dash-panel-head">
                    <div>
                      <h4>Ventas por día</h4>
                      <p>Ingresos de los últimos {datos.dias} días.</p>
                    </div>
                    <span className="dash-panel-total">{dinero(datos.total_periodo)}</span>
                  </div>
                  <div
                    className={`dash-chart${datos.dias > 14 ? ' dash-chart--denso' : ''}`}
                    role="img"
                    aria-label={`Gráfica de ingresos de los últimos ${datos.dias} días`}
                  >
                    {datos.por_dia.map((dia) => {
                      const alto = Math.max(4, Math.round((dia.total / maxDia) * 100));
                      return (
                        <div className="dash-chart-col" key={dia.dia}>
                          <span className="dash-chart-monto">{dinero(dia.total)}</span>
                          <div className="dash-chart-barra">
                            <div
                              className="dash-chart-relleno"
                              style={{ height: `${alto}%` }}
                              title={`${dia.dia}: ${dinero(dia.total)} en ${dia.pedidos} pedidos`}
                            />
                          </div>
                          <span className="dash-chart-dia">
                            {diaCorto(dia.dia)} {diaNumero(dia.dia)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </article>

                <article className="dash-panel">
                  <div className="dash-panel-head">
                    <div>
                      <h4>Productos más vendidos</h4>
                      <p>Lo más vendido del periodo.</p>
                    </div>
                  </div>
                  {datos.por_producto.length === 0 ? (
                    <p className="dash-vacio">Todavía no hay productos vendidos en este periodo.</p>
                  ) : (
                    <ul className="dash-rank">
                      {datos.por_producto.map((producto, indice) => (
                        <li key={producto.nombre} className="dash-rank-item">
                          <span className="dash-rank-puesto">{indice + 1}</span>
                          <div className="dash-rank-cuerpo">
                            <div className="dash-rank-fila">
                              <span className="dash-rank-nombre">{producto.nombre}</span>
                              <strong>{numero.format(producto.cantidad)}</strong>
                            </div>
                            <div className="dash-rank-barra">
                              <div
                                className="dash-rank-relleno"
                                style={{ width: `${Math.round((producto.cantidad / maxProducto) * 100)}%` }}
                              />
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>

                <article className="dash-panel">
                  <div className="dash-panel-head">
                    <div>
                      <h4>Métodos de pago</h4>
                      <p>Distribución de los ingresos.</p>
                    </div>
                  </div>
                  {datos.por_pago.length === 0 ? (
                    <p className="dash-vacio">No hay pagos registrados en el periodo.</p>
                  ) : (
                    <ul className="dash-pagos">
                      {datos.por_pago.map((pago) => {
                        const porcentaje = totalPagos ? Math.round((pago.total / totalPagos) * 100) : 0;
                        return (
                          <li key={pago.metodo} className="dash-pago">
                            <div className="dash-pago-fila">
                              <span>{pago.metodo}</span>
                              <strong>{dinero(pago.total)}</strong>
                            </div>
                            <div className="dash-pago-barra">
                              <div className="dash-pago-relleno" style={{ width: `${porcentaje}%` }} />
                            </div>
                            <span className="dash-pago-porcentaje">{porcentaje}% del total</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </article>
              </div>
            </>
          )}
        </section>
      )}

      {rolNormalizado !== 'admin' && (
        <section className="dash-accesos" aria-labelledby="dash-accesos-titulo">
          <div className="dash-accesos-head">
            <h3 id="dash-accesos-titulo">Accesos rápidos</h3>
            <p>Entra directo a los módulos que más usas.</p>
          </div>
          <div className="dash-accesos-grid">
            {accesos.map(({ a, titulo, texto, Icono }) => (
              <Link key={a} to={a} className="dash-acceso">
                <span className="dash-acceso-icono">
                  <Icono size={20} />
                </span>
                <span className="dash-acceso-texto">
                  <strong>{titulo}</strong>
                  <span>{texto}</span>
                </span>
                <ArrowRight size={16} className="dash-acceso-flecha" />
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className={`toast-bienvenida${toastVisible ? ' mostrar' : ''}`}>
        ¡Bienvenido a BurguerSoft, {nombre}!
      </div>
    </div>
  );
}