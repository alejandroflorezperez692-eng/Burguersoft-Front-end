import { notificarToast } from './notificacion';

/**
 * Ejecuta las validaciones HTML nativas (required, pattern, maxLength, min, max...)
 * sobre los campos visibles del documento, pero SIN mostrar el globo nativo del
 * navegador: avisa con un toast propio y enfoca el primer campo inválido.
 *
 * Los modales que no usan <form> no disparan la validación automática del
 * navegador al pulsar su botón. Llamar a esta función antes de guardar cubre
 * ese caso sin convertir botones "Cancelar" en botones de envío.
 */
export function validarCamposVisibles(): boolean {
  const campos = document.querySelectorAll<
    HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  >('input:not([type="hidden"]), textarea, select');

  for (const campo of Array.from(campos)) {
    if (campo.disabled || ('readOnly' in campo && campo.readOnly)) continue;
    // Los campos de paneles cerrados (<details>, pestañas, modales ocultos)
    // no deben bloquear el guardado de lo que sí está visible.
    if (campo.getClientRects().length === 0) continue;
    if (campo.checkValidity()) continue;

    campo.scrollIntoView({ behavior: 'smooth', block: 'center' });
    campo.focus({ preventScroll: true });
    notificarToast(mensajeCampoInvalido(campo), true);
    return false;
  }

  return true;
}

function etiquetaCampo(campo: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): string {
  if (campo.id) {
    const label = document.querySelector<HTMLLabelElement>(
      `label[for="${campo.id.replace(/"/g, '\\"')}"]`,
    );
    const texto = label?.textContent?.replace(/\s*\*+\s*$/, '').trim();
    if (texto) return `«${texto}»`;
  }
  const aria = campo.getAttribute('aria-label')?.trim();
  if (aria) return `«${aria}»`;
  const placeholder = (campo as HTMLInputElement).placeholder?.trim();
  if (placeholder) return `«${placeholder}»`;
  return 'este campo';
}

function mensajeCampoInvalido(
  campo: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
): string {
  const v = campo.validity;
  const etiqueta = etiquetaCampo(campo);

  if (v.valueMissing) return `Completa ${etiqueta}.`;
  if (v.typeMismatch) return `El formato de ${etiqueta} no es válido.`;
  if (v.patternMismatch) return `El formato de ${etiqueta} no es válido.`;
  if (v.tooShort) return `${etiqueta} es demasiado corto.`;
  if (v.tooLong) return `${etiqueta} es demasiado largo.`;
  if (v.rangeUnderflow) return `${etiqueta} está por debajo del mínimo permitido.`;
  if (v.rangeOverflow) return `${etiqueta} supera el máximo permitido.`;
  if (v.stepMismatch) return `${etiqueta} debe ir en incrementos válidos.`;
  if (v.badInput) return `${etiqueta} debe ser un número válido.`;
  return `Revisa ${etiqueta} antes de continuar.`;
}
