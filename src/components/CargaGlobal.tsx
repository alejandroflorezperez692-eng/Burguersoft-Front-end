import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import AdminLoading from './AdminLoading';
import {
  cargaForzada,
  pendientesDesde,
  prepararCargaVentas,
  soltarCarga,
  suscribirCarga,
  suscribirForzada,
  ventasCargadas,
} from '../utils/cargaGlobal';

/** Rutas sin datos del servidor: no necesitan cargador. */
const RUTAS_ESTATICAS = new Set([
  '/nosotros', '/contactanos', '/creditos', '/ayuda', '/ayuda-cliente', '/ayuda-admin',
  '/terminos', '/privacidad', '/terminos-y-condiciones', '/politica-legal',
]);
/** Tiempo mínimo visible para que no parpadee. */
const MINIMO_MS = 300;
/** Revisiones seguidas sin peticiones antes de cerrar (deja arrancar las de la página). */
const REVISIONES_QUIETAS = 2;
/** Tope de seguridad por si alguna petición se queda colgada. */
const MAXIMO_MS = 4000;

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

/**
 * Muestra el cargador de pantalla completa cada vez que se cambia de página.
 * Permanece visible mientras la ruta nueva tenga peticiones en curso.
 */
export default function CargaGlobal() {
  const { pathname, state } = useLocation();
  const [visible, setVisible] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const [texto, setTexto] = useState('Cargando');
  const [subtexto, setSubtexto] = useState('Un momento, por favor');
  const primeraCarga = useRef(true);
  const ultimaRuta = useRef(pathname);
  const rutaActiva = useRef(false);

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
    // La primera pintura ya la cubre el Suspense de App.tsx.
    if (primeraCarga.current) {
      primeraCarga.current = false;
      ultimaRuta.current = pathname;
      return;
    }

    const cambioRuta = ultimaRuta.current !== pathname;
    ultimaRuta.current = pathname;
    const forzada = cargaForzada() !== null;
    if (!cambioRuta && !forzada) return;

    const cerrandoSesion = (state as { toast?: string } | null)?.toast === 'logout_ok';
    if (!forzada && (RUTAS_ESTATICAS.has(pathname) || cerrandoSesion)) {
      rutaActiva.current = false;
      setVisible(false);
      setSaliendo(false);
      return;
    }

    if (pathname === '/ventas') prepararCargaVentas();

    if (!forzada) {
      setTexto(textoDeRuta(pathname));
      setSubtexto('Un momento, por favor');
    }
    setSaliendo(false);
    setVisible(true);
    rutaActiva.current = true;

    const inicio = performance.now();
    let quietas = 0;
    let cerrado = false;
    let salida = 0;

    const cerrar = () => {
      if (cerrado) return;
      cerrado = true;
      soltarCarga(true);
      setSaliendo(true);
      salida = window.setTimeout(() => {
        setVisible(false);
        rutaActiva.current = false;
      }, 180);
    };

    const revisar = () => {
      if (cerrado) return;
      const transcurrido = performance.now() - inicio;
      quietas = pendientesDesde(inicio) === 0 ? quietas + 1 : 0;
      const listo =
        pathname === '/ventas'
          ? ventasCargadas()
          : transcurrido >= MINIMO_MS &&
            quietas >= REVISIONES_QUIETAS;
      if (listo || (transcurrido >= MAXIMO_MS && pathname !== '/ventas')) cerrar();
    };

    const intervalo = window.setInterval(revisar, 80);
    const desuscribir = suscribirCarga(revisar);

    return () => {
      window.clearInterval(intervalo);
      window.clearTimeout(salida);
      desuscribir();
    };
  }, [pathname]);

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