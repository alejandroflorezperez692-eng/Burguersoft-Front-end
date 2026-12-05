/** Evento global para mostrar un toast desde código que no es un componente React. */
export const EVENTO_TOAST = 'burguersoft:toast';

export type DetalleToast = { msg: string; error?: boolean; aviso?: boolean };

export function notificarToast(msg: string, error = true, aviso = false): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<DetalleToast>(EVENTO_TOAST, { detail: { msg, error, aviso } }),
  );
}
