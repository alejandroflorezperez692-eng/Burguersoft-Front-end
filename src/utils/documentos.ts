export type ReglaDocumento = {
  tipo: string;
  min: number;
  max: number;
  soloNumeros: boolean;
  nombre: string;
};

export const REGLAS_DOCUMENTO: ReglaDocumento[] = [
  { tipo: 'Cédula de Ciudadanía', min: 6, max: 10, soloNumeros: true, nombre: 'La cédula de ciudadanía' },
  { tipo: 'Cédula de Extranjería', min: 6, max: 10, soloNumeros: true, nombre: 'La cédula de extranjería' },
  { tipo: 'Pasaporte', min: 6, max: 9, soloNumeros: false, nombre: 'El pasaporte' },
  { tipo: 'Registro Civil', min: 8, max: 11, soloNumeros: true, nombre: 'El registro civil' },
  { tipo: 'Tarjeta de Identidad', min: 10, max: 11, soloNumeros: true, nombre: 'La tarjeta de identidad' },
  { tipo: 'Permiso por Protección Temporal', min: 6, max: 8, soloNumeros: true, nombre: 'El permiso por protección temporal' },
];

export const TIPOS_DOCUMENTO: string[] = REGLAS_DOCUMENTO.map((r) => r.tipo);

const MAX_POR_DEFECTO = 12;

export function reglaDe(tipo: string): ReglaDocumento | undefined {
  return REGLAS_DOCUMENTO.find((r) => r.tipo === tipo);
}

export function maxLenDocumento(tipo: string): number {
  return reglaDe(tipo)?.max ?? MAX_POR_DEFECTO;
}

export function ayudaDocumento(tipo: string): string {
  const regla = reglaDe(tipo);
  if (!regla) return '';
  return `${regla.min} a ${regla.max} ${regla.soloNumeros ? 'dígitos' : 'letras o números'}`;
}

export function limpiarDocumento(tipo: string, valor: string): string {
  const regla = reglaDe(tipo);
  const limpio = regla?.soloNumeros === false
    ? valor.replace(/[^0-9A-Za-z]/g, '').toUpperCase()
    : valor.replace(/\D/g, '');
  return limpio.slice(0, maxLenDocumento(tipo));
}

export function validarNumeroDocumento(tipo: string, numero: string): string | null {
  const valor = numero.trim();
  if (!valor) return 'El número de documento es obligatorio.';

  const regla = reglaDe(tipo);
  if (!regla) return null;

  const patron = regla.soloNumeros ? /^[0-9]+$/ : /^[A-Za-z0-9]+$/;
  if (!patron.test(valor) || valor.length < regla.min || valor.length > regla.max) {
    const formato = regla.soloNumeros ? 'dígitos (solo números)' : 'caracteres (letras y números)';
    return `${regla.nombre} debe tener entre ${regla.min} y ${regla.max} ${formato}.`;
  }
  return null;
}