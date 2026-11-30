import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import ContenidoPoliticaLegal from './ContenidoPoliticaLegal';
import '../styles/legal-modal.css';

export type DocumentoLegal = 'terminos' | 'datos' | 'derechos' | 'cookies';

type ModalLegalProps = {
  documentoInicial: DocumentoLegal;
  onClose: () => void;
};

export default function ModalLegal({ documentoInicial, onClose }: ModalLegalProps) {
  const cerrarRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const overflowAnterior = document.body.style.overflow;
    const elementoAnterior = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    cerrarRef.current?.focus();

    const manejarTecla = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', manejarTecla);

    const temporizador = window.setTimeout(() => {
      document.getElementById(`modal-${documentoInicial}`)?.scrollIntoView({
        behavior: 'instant',
        block: 'start',
      });
    }, 80);

    return () => {
      window.clearTimeout(temporizador);
      document.body.style.overflow = overflowAnterior;
      document.removeEventListener('keydown', manejarTecla);
      elementoAnterior?.focus();
    };
  }, [documentoInicial, onClose]);

  return createPortal(
    <div
      className="legal-modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="legal-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Términos, datos personales y condiciones de uso"
      >
        <button
          ref={cerrarRef}
          type="button"
          className="legal-modal-cerrar"
          aria-label="Cerrar ventana"
          onClick={onClose}
        >
          ×
        </button>

        <div className="legal-modal-contenido">
          <ContenidoPoliticaLegal enModal />
        </div>
      </section>
    </div>,
    document.body,
  );
}
