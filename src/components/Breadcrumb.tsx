import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import '../styles/breadcrumb.css';

const MAX_HISTORIAL_ADMIN = 12;

type VisitaAdmin = {
  ruta: string;
  etiqueta: string;
};

const ETIQUETAS_ADMIN: Record<string, string> = {
  '/inicio': 'Inicio',
  '/menu': 'Menú',
  '/promociones': 'Promociones',
  '/pedidos-en-vivo': 'Pedidos',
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
};

const ETIQUETAS_PUBLICAS: Record<string, string> = {
  '/nosotros': 'Nosotros',
  '/menu-publico': 'Menú',
  '/contactanos': 'Contáctanos',
  '/mis-compras': 'Mis compras',
  '/checkout': 'Finalizar compra',
  '/ayuda': 'Ayuda',
  '/ayuda-cliente': 'Ayuda para clientes',
  '/terminos': 'Términos y condiciones',
  '/privacidad': 'Política de privacidad',
  '/creditos': 'Créditos y licencias',
  '/terminos-y-condiciones': 'Términos y condiciones',
  '/login': 'Iniciar sesión',
  '/registro': 'Crear cuenta',
};

type Props = {
  variante?: 'admin' | 'publica';
  esAdministrador?: boolean;
};

function embellecer(segmento: string): string {
  return segmento
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (letra) => letra.toUpperCase());
}

function visitaDesdeRuta(pathname: string): VisitaAdmin {
  const segmentos = pathname.split('/').filter(Boolean);
  const ruta = segmentos.length > 0 ? `/${segmentos.join('/')}` : '/';
  const ultimoSegmento = segmentos[segmentos.length - 1] ?? 'Inicio';
  const segmentoReporte = segmentos[0] === 'reportes' ? segmentos[1] : undefined;

  return {
    ruta,
    etiqueta: segmentoReporte
      ? `Reportes: ${embellecer(segmentoReporte)}`
      : ETIQUETAS_ADMIN[ruta] ?? embellecer(ultimoSegmento),
  };
}

/**
 * Ruta de navegación (breadcrumb) siempre visible. En el panel interno
 * se apoya en el menú lateral; en las páginas públicas, en el header.
 */
export default function Breadcrumb({ variante = 'admin', esAdministrador = false }: Props) {
  const { pathname } = useLocation();
  const [historialAdmin, setHistorialAdmin] = useState<VisitaAdmin[]>([]);
  const historialListaRef = useRef<HTMLOListElement>(null);
  const etiquetas = variante === 'admin' ? ETIQUETAS_ADMIN : ETIQUETAS_PUBLICAS;
  const segmentos = pathname.split('/').filter(Boolean);
  const visitaActual = visitaDesdeRuta(pathname);
  const ultimoRegistro = historialAdmin[historialAdmin.length - 1];
  const visitas = ultimoRegistro?.ruta === visitaActual.ruta
    ? historialAdmin
    : [...historialAdmin, visitaActual].slice(-MAX_HISTORIAL_ADMIN);

  useEffect(() => {
    if (variante !== 'admin' || !esAdministrador) return;

    const visita = visitaDesdeRuta(pathname);

    setHistorialAdmin((visitas) => {
      if (visitas[visitas.length - 1]?.ruta === visita.ruta) return visitas;
      return [...visitas, visita].slice(-MAX_HISTORIAL_ADMIN);
    });
  }, [esAdministrador, pathname, variante]);

  useEffect(() => {
    if (variante !== 'admin' || !esAdministrador || !historialListaRef.current) return;
    historialListaRef.current.scrollLeft = historialListaRef.current.scrollWidth;
  }, [esAdministrador, variante, visitas.length]);

  if (variante === 'admin' && esAdministrador) {
    return (
      <nav
        className="breadcrumb breadcrumb-admin breadcrumb-admin-historial"
        aria-label="Historial de navegación del administrador"
      >
        <ol ref={historialListaRef}>
          {visitas.map((visita, indice) => (
            <li key={`${visita.ruta}-${indice}`}>
              {indice > 0 && (
                <span className="breadcrumb-sep" aria-hidden="true">/</span>
              )}
              {indice === visitas.length - 1 ? (
                <span className="breadcrumb-actual" aria-current="page">{visita.etiqueta}</span>
              ) : (
                <Link to={visita.ruta}>{visita.etiqueta}</Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
    );
  }

  if (variante === 'admin' && segmentos[0] === 'reportes') return null;

  // Con un solo nivel no hay ruta que mostrar: el título de la página
  // ya cumple esa función y la barra solo ocupaba espacio.
  if (segmentos.length < 2) return null;

  const migas = segmentos.map((segmento, indice) => {
    const ruta = `/${segmentos.slice(0, indice + 1).join('/')}`;
    return {
      ruta,
      etiqueta: etiquetas[ruta] ?? embellecer(segmento),
      actual: indice === segmentos.length - 1,
    };
  });

  return (
    <nav
      className={`breadcrumb breadcrumb-${variante}`}
      aria-label="Ruta de navegación"
    >
      <ol>
        {migas.map((miga, indice) => (
          <li key={miga.ruta}>
            {indice > 0 && (
              <span className="breadcrumb-sep" aria-hidden="true">
                /
              </span>
            )}
            {miga.actual ? (
              <span className="breadcrumb-actual" aria-current="page">
                {miga.etiqueta}
              </span>
            ) : (
              <Link to={miga.ruta}>{miga.etiqueta}</Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
