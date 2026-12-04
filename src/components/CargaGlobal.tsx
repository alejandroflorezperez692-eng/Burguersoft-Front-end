import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import AdminLoading from './AdminLoading';
import {
  cargaForzada,
  forzarCarga,
  pendientesDesde,
  prepararCargaVentas,
  soltarCarga,
  suscribirCarga,
  suscribirForzada,
  ventasCargadas,
} from '../utils/cargaGlobal';
import { precargarPaginaAdmin } from '../utils/precargarPaginaAdmin';

/** Tiempo mínimo visible para que no parpadee. */
const MINIMO_MS = 150;
/** Espera varios ciclos sin solicitudes para incluir llamadas encadenadas de la página. */
const REVISIONES_QUIETAS = 2;
const RUTAS_CARGA_LOCAL = new Set(['/', '/menu-publico', '/inicio']);
const MAXIMO_ESPERA_DATOS_MS = 1200;

const ETIQUETAS: Record<string, string> = {
  '/inicio': 'Inicio',
  '/menu': 'Menú',
  '/promociones': 'Promociones',
  '/pedidos-en-vivo': 'Pedidos en vivo',
  '/ventas': 'Ventas',
  '/compras': 'Compras',
  '/materia-prima': 'Materia prima',
  '/inventario': 'Inventario',
  '/cierre-inventario': 'Cierre de inventario',
  '/gestion-proveedores': 'Proveedores',
  '/reportes': 'Reportes',
  '/copias-de-seguridad': 'Copias de seguridad',
  '/usuarios': 'Usuarios',
  '/ayuda-admin': 'Ayuda',
  '/configuracion': 'Mi perfil',
  '/nosotros': 'Nosotros',
  '/menu-publico': 'Menú',
  '/contactanos': 'Contáctanos',
  '/mis-compras': 'Mis compras',
  '/checkout': 'Finalizar compra',
  '/ayuda': 'Ayuda',
  '/ayuda-cliente': 'Ayuda para clientes',
  '/terminos': 'Términos y condiciones',
  '/privacidad': 'Política de privacidad',
  '/terminos-y-condiciones': 'Términos y condiciones',
  '/creditos': 'Créditos y licencias',
};

function textoDeRuta(pathname: string): string {
  const nombre = ETIQUETAS[pathname];
  return nombre ? `Cargando ${nombre.toLowerCase()}` : 'Cargando';
}

/** Mantiene el cargador hasta que el módulo y las solicitudes de datos de la página terminan. */
export default function CargaGlobal() {
  const { pathname, state } = useLocation();
  const toast = (state as { toast?: string } | null)?.toast;
  const [visible, setVisible] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const [texto, setTexto] = useState('Cargando');
  const [subtexto, setSubtexto] = useState('Un momento, por favor');
  const primeraCarga = useRef(true);
  const ultimaRuta = useRef(pathname);
  const rutaActiva = useRef(false);
  const limpiarCargaPendiente = useRef<number | null>(null);
  const paginaPreparandose = useRef<{ ruta: string; carga: Promise<void> } | null>(null);

  useEffect(() => {
    const alNavegar = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const elemento = event.target;
      if (!(elemento instanceof Element)) return;

      const enlace = elemento.closest<HTMLAnchorElement>('a[href]');
      if (!enlace || enlace.hasAttribute('download') || (enlace.target && enlace.target !== '_self')) return;

      const destino = new URL(enlace.href, window.location.href);
      if (
        destino.origin !== window.location.origin ||
        destino.pathname === pathname
      ) {
        return;
      }

      paginaPreparandose.current = {
        ruta: destino.pathname,
        carga: precargarPaginaAdmin(destino.pathname),
      };
      forzarCarga(textoDeRuta(destino.pathname), 'Preparando la página');
      window.clearTimeout(limpiarCargaPendiente.current ?? undefined);
      const rutaOrigen = pathname;
      limpiarCargaPendiente.current = window.setTimeout(() => {
        if (window.location.pathname === rutaOrigen && cargaForzada()) soltarCarga();
        if (paginaPreparandose.current?.ruta === destino.pathname) paginaPreparandose.current = null;
        limpiarCargaPendiente.current = null;
      }, 1200);
    };

    document.addEventListener('click', alNavegar, true);
    return () => document.removeEventListener('click', alNavegar, true);
  }, [pathname]);

  // Login / cerrar sesión encienden el cargador desde antes de navegar (mismo cargador, sin reiniciarse).
  useEffect(
    () =>
      suscribirForzada((f) => {
        if (f) {
          setTexto(f.texto);
          setSubtexto(f.subtexto);
          setSaliendo(false);
          setVisible(true);
        } else if (!rutaActiva.current) {
          // Se soltó sin navegar (por ejemplo, credenciales inválidas).
          setSaliendo(true);
          window.setTimeout(() => setVisible(false), 180);
        }
      }),
    [],
  );

  // useLayoutEffect: el cargador se pone ANTES de que el navegador pinte la página nueva.
  useLayoutEffect(() => {
    const cargaInicial = primeraCarga.current;
    if (primeraCarga.current) {
      primeraCarga.current = false;
      ultimaRuta.current = pathname;
    }

    const cambioRuta = ultimaRuta.current !== pathname;
    ultimaRuta.current = pathname;
    window.clearTimeout(limpiarCargaPendiente.current ?? undefined);
    limpiarCargaPendiente.current = null;
    const forzada = cargaForzada() !== null;
    if (!cargaInicial && !cambioRuta && !forzada) return;

    const cerrandoSesion = toast === 'logout_ok';
    if (!forzada && cerrandoSesion) {
      rutaActiva.current = false;
      setVisible(false);
      setSaliendo(false);
      return;
    }

    if (!forzada) {
      setTexto(textoDeRuta(pathname));
      setSubtexto('Un momento, por favor');
    }
    setSaliendo(false);
    setVisible(true);
    rutaActiva.current = true;

    const inicio = performance.now();
    let quietas = 0;
    let paginaLista = false;
    let cerrado = false;
    let cancelado = false;
    let salida = 0;
    let maximoEspera = 0;

    const cerrar = () => {
      if (cerrado || cancelado) return;
      cerrado = true;
      window.clearTimeout(maximoEspera);
      soltarCarga(true);
      setSaliendo(true);
      salida = window.setTimeout(() => {
        setVisible(false);
        rutaActiva.current = false;
      }, 180);
    };

    const revisar = () => {
      if (cerrado || cancelado || !paginaLista) return;
      const transcurrido = performance.now() - inicio;
      const peticionesPendientes = pendientesDesde(inicio);
      quietas = peticionesPendientes === 0 ? quietas + 1 : 0;
      const datosDeVentasListos = pathname !== '/ventas' || ventasCargadas();
      if (
        transcurrido >= MINIMO_MS &&
        quietas >= REVISIONES_QUIETAS &&
        datosDeVentasListos
      ) {
        cerrar();
      }
    };

    if (pathname === '/ventas') prepararCargaVentas();
    const pagina = paginaPreparandose.current;
    paginaPreparandose.current = null;
    const cargaPagina = pagina?.ruta === pathname ? pagina.carga : Promise.resolve();
    void cargaPagina.then(() => {
      paginaLista = true;
      if (RUTAS_CARGA_LOCAL.has(pathname)) {
        maximoEspera = window.setTimeout(cerrar, MAXIMO_ESPERA_DATOS_MS);
      }
      revisar();
    });
    const intervalo = window.setInterval(revisar, 80);
    const desuscribir = suscribirCarga(revisar);

    return () => {
      cancelado = true;
      window.clearInterval(intervalo);
      window.clearTimeout(salida);
      window.clearTimeout(maximoEspera);
      desuscribir();
    };
  }, [pathname, toast]);

  if (!visible) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2147483001,
        opacity: saliendo ? 0 : 1,
        pointerEvents: saliendo ? 'none' : 'auto',
        transition: 'opacity 0.18s ease',
      }}
    >
      <AdminLoading texto={texto} subtexto={subtexto} />
    </div>
  );
}