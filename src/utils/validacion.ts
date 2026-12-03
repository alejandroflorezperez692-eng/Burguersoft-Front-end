/**
 * Validaciones reutilizables para los formularios del frontend.
 *
 * Nota importante: la validación del navegador se puede saltar (DevTools o
 * llamando la API directamente). Estas reglas mejoran la experiencia y evitan
 * envíos inválidos, pero la garantía real siempre es la validación del backend.
 */

export const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const RE_NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]+$/;
export const RE_TELEFONO_CO = /^(\+57|57)?3\d{9}$/;

/** Une espacios repetidos y quita los de los extremos. */
export function limpiarTexto(valor: string): string {
  return valor.replace(/\s+/g, ' ').trim();
}

export function esEmail(valor: string): boolean {
  return RE_EMAIL.test(valor.trim());
}

/** Nombre/apellido: solo letras, espacios, apóstrofo, punto y guion. */
export function esNombre(valor: string): boolean {
  const limpio = limpiarTexto(valor);
  return limpio.length >= 2 && limpio.length <= 100 && RE_NOMBRE.test(limpio);
}

/** Celular colombiano: 10 dígitos y empieza por 3 (acepta +57 o 57). */
export function esTelefonoCO(valor: string): boolean {
  return RE_TELEFONO_CO.test(valor.replace(/[\s()-]/g, ''));
}

/** Teléfono de contacto flexible (fijo o celular), 7 a 15 dígitos. */
export function esTelefonoContacto(valor: string): boolean {
  const limpio = valor.replace(/[\s()+.-]/g, '');
  return /^\d{7,15}$/.test(limpio);
}

/** Monto en pesos: acepta separadores de miles y coma decimal. */
export function esMonto(
  valor: string | number,
  opciones: { min?: number; max?: number } = {},
): boolean {
  const { min = 0, max = Number.MAX_SAFE_INTEGER } = opciones;
  const texto = String(valor).trim();
  if (texto === '') return false;
  const normalizado = texto.replace(/\./g, '').replace(',', '.');
  const numero = Number(normalizado);
  return Number.isFinite(numero) && numero >= min && numero <= max;
}

export function numeroDe(valor: string | number): number {
  return Number(String(valor).trim().replace(/\./g, '').replace(',', '.'));
}

/** Entero dentro de un rango. */
export function esEntero(
  valor: string | number,
  opciones: { min?: number; max?: number } = {},
): boolean {
  const { min = 0, max = Number.MAX_SAFE_INTEGER } = opciones;
  const numero = Number(valor);
  return Number.isInteger(numero) && numero >= min && numero <= max;
}

export function esFechaValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}/.test(valor)) return false;
  const fecha = new Date(valor);
  return !Number.isNaN(fecha.getTime());
}

/** Devuelve el primer mensaje de error no vacío. */
export function primerError(
  errores: Array<string | null | undefined | false>,
): string | null {
  return errores.find((error): error is string => typeof error === 'string' && error !== '') ?? null;
}

/** Recorta sin partir caracteres y sin dejar espacios sobrantes. */
export function recortarTexto(valor: string, maximo: number): string {
  return valor.slice(0, maximo);
}
