import type { ReactNode } from 'react';

/**
 * Mensaje de error que se muestra debajo de un campo inválido.
 * Se usa tanto desde la validación global como desde los formularios que ya
 * tenían sus propios mensajes, para que todos se vean igual.
 */
export default function MensajeError({ children }: { children: ReactNode }) {
  return (
    <p className="campo-error-msg" data-campo-error-msg="propio" role="alert">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="9" />
        <line x1="12" y1="7.5" x2="12" y2="13" />
        <circle cx="12" cy="16.5" r="0.9" fill="currentColor" stroke="none" />
      </svg>
      <span>{children}</span>
    </p>
  );
}
