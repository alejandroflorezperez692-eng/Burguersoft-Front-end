/**
 * Lleva la cuenta de las peticiones que hay en curso, con la hora en que empezó cada una.
 * Así el cargador de pantalla completa solo espera las peticiones de la página nueva
 * y no las de fondo (alertas, notificaciones, cierre de sesión...) que ya venían corriendo.
 */
const enCurso = new Map<number, number>();
let contador = 0;

export function cargaIniciada(): number {
  contador += 1;
  enCurso.set(contador, performance.now());
  return contador;
}

export function cargaFinalizada(token: number): void {
  enCurso.delete(token);
}

/** Cuántas peticiones iniciadas desde `desde` (performance.now) siguen en curso. */
export function pendientesDesde(desde: number): number {
  let n = 0;
  enCurso.forEach((inicio) => {
    if (inicio >= desde) n += 1;
  });
  return n;
}

/* ---- Cargador forzado: lo pone Login / cerrar sesión y lo mantiene CargaGlobal
   hasta que la página siguiente esté lista. Es un solo cargador continuo. ---- */
export type CargaForzada = { texto: string; subtexto: string } | null;
let forzada: CargaForzada = null;
let seguro = 0;
const oyentesForzada = new Set<(f: CargaForzada) => void>();

export function forzarCarga(texto: string, subtexto: string): void {
  forzada = { texto, subtexto };
  window.clearTimeout(seguro);
  seguro = window.setTimeout(() => soltarCarga(), 60000); // por si algo falla
  oyentesForzada.forEach((o) => o(forzada));
}

export function soltarCarga(silencioso = false): void {
  forzada = null;
  window.clearTimeout(seguro);
  if (!silencioso) oyentesForzada.forEach((o) => o(null));
}

export function cargaForzada(): CargaForzada {
  return forzada;
}

export function suscribirForzada(o: (f: CargaForzada) => void): () => void {
  oyentesForzada.add(o);
  return () => {
    oyentesForzada.delete(o);
  };
}