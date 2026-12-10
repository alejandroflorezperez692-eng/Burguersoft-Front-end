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

type Props = {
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
 * Ruta de navegación (breadcrumb) del panel interno. Se apoya en el menú
 * lateral y conserva un historial de las últimas pantallas visitadas.
 */
export default function Breadcrumb({ esAdministrador = false }: Props) {
  const { pathname } = useLocation();
  const [historialAdmin, setHistorialAdmin] = useState<VisitaAdmin[]>([]);
  const historialListaRef = useRef<HTMLOListElement>(null);
  const segmentos = pathname.split('/').filter(Boolean);
  const visitaActual = visitaDesdeRuta(pathname);
  const ultimoRegistro = historialAdmin[historialAdmin.length - 1];
  const visitas = ultimoRegistro?.ruta === visitaActual.ruta
    ? historialAdmin
    : [...historialAdmin, visitaActual].slice(-MAX_HISTORIAL_ADMIN);

  useEffect(() => {
    if (!esAdministrador) return;

    const visita = visitaDesdeRuta(pathname);

    setHistorialAdmin((visitas) => {
      if (visitas[visitas.length - 1]?.ruta === visita.ruta) return visitas;
      return [...visitas, visita].slice(-MAX_HISTORIAL_ADMIN);
    });
  }, [esAdministrador, pathname]);

  useEffect(() => {
    if (!esAdministrador || !historialListaRef.current) return;
    historialListaRef.current.scrollLeft = historialListaRef.current.scrollWidth;
  }, [esAdministrador, visitas.length]);

  if (esAdministrador) {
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

  if (segmentos.length === 0 || segmentos[0] === 'reportes') return null;
  if (segmentos.length < 2) return null;

  const migas = segmentos.map((segmento, indice) => {
    const ruta = `/${segmentos.slice(0, indice + 1).join('/')}`;
    return {
      ruta,
      etiqueta: ETIQUETAS_ADMIN[ruta] ?? embellecer(segmento),
      actual: indice === segmentos.length - 1,
    };
  });

  return (
    <nav className="breadcrumb breadcrumb-admin" aria-label="Ruta de navegación">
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
