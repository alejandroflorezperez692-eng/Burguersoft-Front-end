import { notificarToast } from './notificacion';

/**
 * Ejecuta las validaciones HTML nativas (required, pattern, maxLength, min, max...)
 * sobre los campos visibles del formulario, marca en rojo todos los inválidos
 * y enfoca el primero sin mostrar el globo nativo del navegador.
 *
 * También muestra un toast con una descripción del primer error.
 *
 * Los modales que no usan <form> no disparan la validación automática del
 * navegador al pulsar su botón. Llamar a esta función antes de guardar cubre
 * ese caso sin convertir botones "Cancelar" en botones de envío.
 */

type CampoValidable =
  | HTMLInputElement
  | HTMLTextAreaElement
  | HTMLSelectElement;

const CLASE_ERROR = 'campo-error';
const CLASE_MENSAJE = 'campo-error-msg';
const ATRIBUTO_ERROR = 'data-campo-invalido';
const ATRIBUTO_MENSAJE = 'data-campo-error-msg';

let limpiezaInstalada = false;

/** Contenedores que representan el modal/diálogo abierto más reciente. */
const SELECTORES_MODAL = [
  '.modal-overlay.open',
  '.mn-modal-overlay',
  '.verify-modal-overlay',
  '.mp-panel.mp-show',
  '[role="dialog"][aria-modal="true"]',
].join(', ');

/** Contenedores de un campo (label + control + mensaje). */
const SELECTORES_CAMPO = [
  '.form-group',
  '.mn-field',
  '.campo',
  '.mp-field',
  '.input-grupo',
].join(', ');

function esVisible(elemento: Element): boolean {
  return elemento.getClientRects().length > 0;
}

/** Devuelve el modal abierto más reciente; si no hay, todo el documento. */
function obtenerRaiz(): ParentNode {
  const candidatos = Array.from(document.querySelectorAll<HTMLElement>(SELECTORES_MODAL))
    .filter(esVisible);

  return candidatos.length > 0 ? candidatos[candidatos.length - 1] : document;
}

/** Contenedor visual del campo, donde se inserta el mensaje de error. */
function obtenerContenedor(campo: CampoValidable): HTMLElement | null {
  return campo.closest<HTMLElement>(SELECTORES_CAMPO);
}

/** Quita el borde rojo, los atributos de error y el mensaje automático. */
function limpiarMarca(campo: Element): void {
  campo.classList.remove(CLASE_ERROR);
  campo.removeAttribute(ATRIBUTO_ERROR);
  if (campo.getAttribute('aria-invalid') === 'true') {
    campo.removeAttribute('aria-invalid');
  }

  const contenedor = campo.closest<HTMLElement>(SELECTORES_CAMPO);
  contenedor?.querySelector<HTMLElement>(`[${ATRIBUTO_MENSAJE}="auto"]`)?.remove();
}

/** Elimina solo los mensajes que creó la validación global. */
function limpiarMensajesAutomaticos(raiz: ParentNode): void {
  raiz.querySelectorAll<HTMLElement>(`[${ATRIBUTO_MENSAJE}="auto"]`).forEach((mensaje) => {
    mensaje.remove();
  });
}

function limpiarErrores(raiz: ParentNode): void {
  const marcados = raiz.querySelectorAll<HTMLElement>(
    `.${CLASE_ERROR}, [${ATRIBUTO_ERROR}="true"]`,
  );
  marcados.forEach(limpiarMarca);
  limpiarMensajesAutomaticos(raiz);
}

/** Texto del error según el tipo de validación que falló. */
function mensajePara(campo: CampoValidable): string {
  const validez = campo.validity;

  if (validez.valueMissing) {
    if (campo instanceof HTMLSelectElement) return 'Selecciona una opción.';
    if (campo instanceof HTMLInputElement) {
      if (campo.type === 'file') return 'Selecciona un archivo.';
      if (campo.type === 'checkbox' || campo.type === 'radio') return 'Marca esta opción.';
    }
    return 'Completa este campo.';
  }

  if (validez.typeMismatch) {
    if (campo instanceof HTMLInputElement && campo.type === 'email') {
      return 'Escribe un correo electrónico válido.';
    }
    if (campo instanceof HTMLInputElement && campo.type === 'url') {
      return 'Escribe una dirección web válida.';
    }
    return 'Revisa el formato de este campo.';
  }

  if (validez.patternMismatch) {
    return campo.title?.trim() || 'Revisa el formato de este campo.';
  }

  if (validez.tooShort) {
    const minimo = campo instanceof HTMLInputElement || campo instanceof HTMLTextAreaElement
      ? campo.minLength
      : 0;
    return minimo > 0 ? `Escribe al menos ${minimo} caracteres.` : 'Escribe un texto más largo.';
  }

  if (validez.tooLong) {
    const maximo = campo instanceof HTMLInputElement || campo instanceof HTMLTextAreaElement
      ? campo.maxLength
      : 0;
    return maximo > 0 ? `No puede superar los ${maximo} caracteres.` : 'El texto es demasiado largo.';
  }

  if (validez.rangeUnderflow) {
    return `El valor mínimo es ${campo instanceof HTMLInputElement ? campo.min : ''}.`;
  }

  if (validez.rangeOverflow) {
    return `El valor máximo es ${campo instanceof HTMLInputElement ? campo.max : ''}.`;
  }

  if (validez.badInput || validez.stepMismatch) {
    return 'Escribe un valor válido.';
  }

  return 'Revisa este campo.';
}

function crearMensaje(texto: string): HTMLElement {
  const mensaje = document.createElement('p');
  mensaje.className = CLASE_MENSAJE;
  mensaje.setAttribute(ATRIBUTO_MENSAJE, 'auto');
  mensaje.setAttribute('role', 'alert');

  const icono = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icono.setAttribute('viewBox', '0 0 24 24');
  icono.setAttribute('aria-hidden', 'true');
  icono.setAttribute('focusable', 'false');

  const circulo = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  circulo.setAttribute('cx', '12');
  circulo.setAttribute('cy', '12');
  circulo.setAttribute('r', '9');
  icono.appendChild(circulo);

  const linea = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  linea.setAttribute('x1', '12');
  linea.setAttribute('y1', '7.5');
  linea.setAttribute('x2', '12');
  linea.setAttribute('y2', '13');
  icono.appendChild(linea);

  const punto = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  punto.setAttribute('cx', '12');
  punto.setAttribute('cy', '16.5');
  punto.setAttribute('r', '0.9');
  punto.setAttribute('fill', 'currentColor');
  punto.setAttribute('stroke', 'none');
  icono.appendChild(punto);

  const span = document.createElement('span');
  span.textContent = texto;

  mensaje.appendChild(icono);
  mensaje.appendChild(span);

  return mensaje;
}

function marcarError(campo: CampoValidable): void {
  campo.classList.add(CLASE_ERROR);
  campo.setAttribute(ATRIBUTO_ERROR, 'true');
  campo.setAttribute('aria-invalid', 'true');
  // En selects personalizados, la clase también ayuda a pintar el contenedor.
  campo.closest<HTMLElement>('.select-buscable-wrap')?.classList.add(CLASE_ERROR);

  const contenedor = obtenerContenedor(campo);
  if (!contenedor) return;

  // Si el formulario ya muestra su propio mensaje, no duplicarlo.
  const tieneMensajePropio =
    contenedor.hasAttribute('data-campo-error-propio')
    || contenedor.querySelector(`[${ATRIBUTO_MENSAJE}]`) !== null;

  if (tieneMensajePropio) return;
  if (contenedor.querySelector(`[${ATRIBUTO_MENSAJE}="auto"]`)) return;

  contenedor.appendChild(crearMensaje(mensajePara(campo)));
}

/** Quita el rojo en cuanto el usuario escribe/selecciona un valor válido. */
function instalarLimpiezaAutomatica(): void {
  if (limpiezaInstalada || typeof document === 'undefined') return;
  limpiezaInstalada = true;

  const reevaluar = (evento: Event) => {
    const objetivo = evento.target;
    if (!(objetivo instanceof HTMLElement)) return;
    if (!objetivo.classList.contains(CLASE_ERROR)) return;

    const campo = objetivo as CampoValidable;
    if (typeof campo.checkValidity !== 'function') return;

    if (campo.checkValidity()) {
      limpiarMarca(campo);
      campo.closest<HTMLElement>('.select-buscable-wrap')?.classList.remove(CLASE_ERROR);
    }
  };

  document.addEventListener('input', reevaluar, true);
  document.addEventListener('change', reevaluar, true);
  document.addEventListener('blur', reevaluar, true);
}

export function validarCamposVisibles(): boolean {
  if (typeof document === 'undefined') return true;

  instalarLimpiezaAutomatica();

  const raiz = obtenerRaiz();
  limpiarErrores(document);

  const campos = raiz.querySelectorAll<CampoValidable>(
    'input:not([type="hidden"]), textarea, select',
  );

  const invalidos: CampoValidable[] = [];

  for (const campo of Array.from(campos)) {
    if (campo.disabled || ('readOnly' in campo && campo.readOnly)) continue;
    // Los campos de paneles cerrados (<details>, pestañas, modales ocultos)
    // no deben bloquear el guardado de lo que sí está visible.
    if (!esVisible(campo)) continue;
    if (campo.checkValidity()) continue;

    invalidos.push(campo);
    marcarError(campo);
  }

  if (invalidos.length === 0) return true;

  const primero = invalidos[0];
  primero.focus({ preventScroll: true });
  primero.scrollIntoView({ behavior: 'smooth', block: 'center' });
  notificarToast(mensajeCampoInvalido(primero), true);

  return false;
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
