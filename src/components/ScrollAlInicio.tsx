import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Al cambiar de página (ruta) siempre se empieza desde arriba.
 * No hace nada si solo cambian los parámetros de búsqueda (?filtro=...).
 */
export default function ScrollAlInicio() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    document.querySelector('.main-content')?.scrollTo?.({ top: 0, left: 0 });
  }, [pathname]);

  return null;
}