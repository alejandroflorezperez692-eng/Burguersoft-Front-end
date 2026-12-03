/**
 * Lleva la cuenta de las peticiones que hay en curso.
 * Así el cargador de pantalla completa no desaparece hasta que la página
 * nueva terminó de pedir sus datos.
 */
type Oyente = (pendientes: number) => void;

let pendientes = 0;
let cargasVentas = 0;
let ventasEsperadas = false;
let cargaVentasIniciada = false;
const oyentes = new Set<Oyente>();

function avisar(): void {
  oyentes.forEach((oyente) => oyente(pendientes));
}

export function cargaIniciada(): void {
  pendientes += 1;
  avisar();
}

export function cargaFinalizada(): void {
  pendientes = Math.max(0, pendientes - 1);
  avisar();
}

export function pendientesDeCarga(): number {
  return pendientes;
}

export function iniciarCargaVentas(): void {
  cargaVentasIniciada = true;
  cargasVentas += 1;
  avisar();
}

export function finalizarCargaVentas(): void {
  cargasVentas = Math.max(0, cargasVentas - 1);
  avisar();
}

export function ventasCargadas(): boolean {
  return !ventasEsperadas || (cargaVentasIniciada && cargasVentas === 0);
}

export function prepararCargaVentas(): void {
  ventasEsperadas = true;
  cargaVentasIniciada = false;
  avisar();
}

/** Avisa cada vez que cambia el número de peticiones en curso. */
export function suscribirCarga(oyente: Oyente): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}
