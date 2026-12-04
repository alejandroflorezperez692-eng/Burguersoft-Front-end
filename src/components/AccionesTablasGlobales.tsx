import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import {
  copiarTabla,
  exportarTablaExcel,
  exportarTablaPdf,
  imprimirTabla,
  leerTabla,
} from '../utils/exportarTabla';
import { useToast } from './Toast';
import '../styles/acciones-tablas.css';

const MARCA = 'data-acciones-tabla';
const ICONOS = {
  pdf: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h8"/></svg>',
  excel: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>',
  copy: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>',
  print: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/></svg>',
} as const;

function crearBoton(etiqueta: string, iconoId: keyof typeof ICONOS, titulo: string): HTMLButtonElement {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'acciones-tabla-btn';
  boton.title = titulo;
  boton.setAttribute('aria-label', titulo);

  const icono = document.createElement('span');
  icono.setAttribute('aria-hidden', 'true');
  icono.innerHTML = ICONOS[iconoId];

  const texto = document.createElement('span');
  texto.textContent = etiqueta;
  boton.append(icono, texto);

  boton.addEventListener('click', () => {
    boton.parentElement?.querySelectorAll('.acciones-tabla-btn.is-selected').forEach((seleccionado) => {
      seleccionado.classList.remove('is-selected');
    });
    boton.classList.add('is-selected');
  });

  return boton;
}

/**
 * Agrega a cada tabla de la aplicación los cuatro botones del checklist:
 * PDF, Excel, Copiar e Imprimir. Se monta una sola vez y se actualiza cuando
 * cambia la ruta o cuando React pinta nuevas tablas (modales incluidos).
 */
export default function AccionesTablasGlobales() {
  const location = useLocation();
  const { showToast } = useToast();
  const toastRef = useRef(showToast);
  toastRef.current = showToast;

  useEffect(() => {
    let temporizador = 0;
    let observando = false;

    const conectar = () => {
      if (observando) return;
      observador.observe(document.body, { childList: true, subtree: true });
      observando = true;
    };

    const desconectar = () => {
      if (!observando) return;
      observador.disconnect();
      observando = false;
    };

    const agregar = (tabla: HTMLTableElement) => {
      if (tabla.hasAttribute(MARCA)) return;
      if (tabla.closest('[data-sin-acciones]')) return;
      if (tabla.classList.contains('no-acciones')) return;
      if (tabla.querySelector('th,td') === null) return;

      const anclaTabla =
        tabla.closest<HTMLElement>('.dt-wrap') ??
        tabla.closest<HTMLElement>('.tabla-responsive') ??
        tabla;
      const anterior = anclaTabla.previousElementSibling;
      if (anterior instanceof HTMLElement && anterior.classList.contains('acciones-tabla')) {
        tabla.setAttribute(MARCA, '1');
        return;
      }

      const barra = document.createElement('div');
      barra.className = 'acciones-tabla';
      barra.setAttribute('role', 'group');
      barra.setAttribute('aria-label', 'Exportar tabla');

      const etiqueta = document.createElement('span');
      etiqueta.className = 'acciones-tabla-label';
      etiqueta.textContent = 'Exportar:';
      barra.appendChild(etiqueta);

      const pdf = crearBoton('PDF', 'pdf', 'Descargar esta tabla en PDF');
      const excel = crearBoton('Excel', 'excel', 'Descargar esta tabla en Excel');
      const copiar = crearBoton('Copiar', 'copy', 'Copiar esta tabla');
      const imprimir = crearBoton('Imprimir', 'print', 'Imprimir esta tabla');

      pdf.addEventListener('click', () => {
        void exportarTablaPdf(leerTabla(tabla)).catch(() =>
          toastRef.current('No se pudo generar el PDF. Intenta de nuevo.', true),
        );
      });

      excel.addEventListener('click', () => {
        void exportarTablaExcel(leerTabla(tabla)).catch(() =>
          toastRef.current('No se pudo generar el Excel. Intenta de nuevo.', true),
        );
      });

      copiar.addEventListener('click', () => {
        void copiarTabla(leerTabla(tabla))
          .then(() => toastRef.current('Tabla copiada al portapapeles.', false))
          .catch(() => toastRef.current('No se pudo copiar la tabla.', true));
      });

      imprimir.addEventListener('click', () => {
        try {
          imprimirTabla(leerTabla(tabla));
        } catch {
          toastRef.current('No se pudo abrir la impresión.', true);
        }
      });

      barra.append(pdf, excel, copiar, imprimir);
      anclaTabla.parentElement?.insertBefore(barra, anclaTabla);
      tabla.setAttribute(MARCA, '1');
    };

    const escanear = () => {
      desconectar();
      // Quita barras que quedaron huérfanas porque React desmontó su tabla.
      document.querySelectorAll('.acciones-tabla').forEach((barra) => {
        const siguiente = barra.nextElementSibling;
        const tablaSiguiente = siguiente instanceof HTMLTableElement
          ? siguiente
          : siguiente instanceof HTMLElement
            ? siguiente.querySelector<HTMLTableElement>('table')
            : null;
        if (!tablaSiguiente?.hasAttribute(MARCA)) {
          barra.remove();
        }
      });
      document
        .querySelectorAll<HTMLTableElement>('table')
        .forEach((tabla) => agregar(tabla));
      conectar();
    };

    const programar = () => {
      window.clearTimeout(temporizador);
      temporizador = window.setTimeout(escanear, 180);
    };

    const observador = new MutationObserver((mutaciones) => {
      const cambiaTabla = mutaciones.some((mutacion) => {
        if (mutacion.type !== 'childList') return false;
        const nodos = [...mutacion.addedNodes, ...mutacion.removedNodes];
        return nodos.some(
          (nodo) =>
            nodo instanceof HTMLElement &&
            (nodo.tagName === 'TABLE' ||
              nodo.tagName === 'TR' ||
              nodo.querySelector?.('table') !== null ||
              nodo.classList.contains('acciones-tabla')),
        );
      });
      if (cambiaTabla) programar();
    });

    const limpiarBarras = () => {
      document.querySelectorAll('.acciones-tabla').forEach((barra) => barra.remove());
      document.querySelectorAll<HTMLTableElement>(`table[${MARCA}]`).forEach((tabla) => {
        tabla.removeAttribute(MARCA);
      });
    };

    limpiarBarras();
    programar();

    return () => {
      window.clearTimeout(temporizador);
      observador.disconnect();
    };
  }, [location.pathname]);

  return null;
}
