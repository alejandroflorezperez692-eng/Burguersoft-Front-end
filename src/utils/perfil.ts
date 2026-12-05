import { TIPOS_DOCUMENTO, maxLenDocumento, validarNumeroDocumento as validarNumeroDoc } from './documentos';
import { esNombre } from './validacion';

export const tiposDoc = TIPOS_DOCUMENTO;

export { maxLenDocumento };

export function formatearTelefono(v: string): string {
  const limpio = v.replace(/[^0-9]/g, '');
  const partes = [limpio.slice(0, 3), limpio.slice(3, 6), limpio.slice(6, 10)];
  return partes.filter(Boolean).join(' ');
}

/** Celular colombiano: 10 dígitos y empieza por 3 (acepta +57 o 57). */
export function telefonoMovilValido(valor: string): boolean {
  return /^(\+57|57)?3\d{9}$/.test(valor.replace(/\s/g, ''));
}

export function validarDatos(d: {
  nombre: string;
  apellido: string;
  tdoc: string;
  ndoc: string;
  telefono: string;
}, opciones: { validarNumeroDocumento?: boolean } = {}): string | null {
  const validarNumeroDocumento = opciones.validarNumeroDocumento ?? true;
  if (!d.nombre.trim() || !d.apellido.trim()) return 'Nombre y apellido son obligatorios.';
  if (!esNombre(d.nombre)) {
    return 'El nombre debe tener al menos 2 letras y solo puede contener letras, espacios, apóstrofo, punto o guion.';
  }
  if (!esNombre(d.apellido)) {
    return 'El apellido debe tener al menos 2 letras y solo puede contener letras, espacios, apóstrofo, punto o guion.';
  }
  if (!d.tdoc) return 'Debes seleccionar un tipo de documento.';
  if (validarNumeroDocumento) {
    const errDoc = validarNumeroDoc(d.tdoc, d.ndoc);
    if (errDoc) return errDoc;
  }
  if (!d.telefono.trim()) return 'El teléfono es obligatorio.';
  const limpio = d.telefono.replace(/\s/g, '');
  if (!/^(\+57|57)?3[0-9]{9}$/.test(limpio)) return 'El teléfono debe ser un número colombiano válido (ej: 3001234567).';
  return null;
}

export type ReglasPassword = {
  longitud: boolean;
  mayuscula: boolean;
  numero: boolean;
  especial: boolean;
};

export function reglasPassword(nueva: string): ReglasPassword {
  return {
    longitud: nueva.length >= 8,
    mayuscula: /[A-Z]/.test(nueva),
    numero: /[0-9]/.test(nueva),
    especial: /[^A-Za-z0-9]/.test(nueva),
  };
}

export function validarPassword(nueva: string, actual?: string): string | null {
  if (nueva.length < 8) return 'La nueva contraseña debe tener al menos 8 caracteres.';
  if (actual !== undefined && nueva === actual) return 'La nueva contraseña debe ser diferente a la actual.';
  const r = reglasPassword(nueva);
  if (!r.mayuscula || !r.numero || !r.especial) return 'La contraseña debe tener al menos una mayúscula, un número y un símbolo.';
  return null;
}