import { useCallback, useEffect, useState, type ReactNode } from 'react';
import ModalLegal, { type DocumentoLegal } from './ModalLegal';

const DOCUMENTOS: Record<string, DocumentoLegal> = {
  '/terminos': 'terminos',
  '/terminos-y-condiciones': 'terminos',
  '/privacidad': 'datos',
  '/politica-legal': 'terminos',
  '/politica-legal#terminos': 'terminos',
  '/politica-legal#datos': 'datos',
  '/politica-legal#derechos': 'datos',
  '/politica-legal#cookies': 'datos',
};

export default function ProveedorModalLegal({ children }: { children: ReactNode }) {
  const [documento, setDocumento] = useState<DocumentoLegal | null>(null);
  const cerrar = useCallback(() => setDocumento(null), []);

  useEffect(() => {
    const interceptar = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const objetivo = event.target as HTMLElement | null;
      const enlace = objetivo?.closest('a');
      if (!enlace) return;

      const href = enlace.getAttribute('href') ?? '';
      if (!href || href.startsWith('#')) return;

      let url: URL;
      try {
        url = new URL(enlace.href, window.location.origin);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;

      const documentoDestino = DOCUMENTOS[`${url.pathname}${url.hash}`] ?? DOCUMENTOS[url.pathname];
      if (!documentoDestino) return;

      event.preventDefault();
      event.stopPropagation();
      setDocumento(documentoDestino);
    };

    document.addEventListener('click', interceptar, true);
    return () => document.removeEventListener('click', interceptar, true);
  }, []);

  return (
    <>
      {children}
      {documento && <ModalLegal documentoInicial={documento} onClose={cerrar} />}
    </>
  );
}
