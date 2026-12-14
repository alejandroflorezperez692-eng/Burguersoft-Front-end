/**
 * Dibuja los gráficos del reporte en un canvas y los devuelve como PNG.
 * Así los archivos descargados (Excel y PDF) incluyen exactamente los mismos
 * gráficos que se ven en pantalla, sin depender de librerías externas.
 */

export interface PuntoGrafico {
  etiqueta: string;
  valor: number;
}

export interface ImagenGrafico {
  titulo: string;
  /** data:image/png;base64,... */
  dataUrl: string;
  /** Ancho lógico en píxeles (el canvas se dibuja al doble para que se vea nítido). */
  ancho: number;
  /** Alto lógico en píxeles. */
  alto: number;
}

const PALETA = ['#E8821A', '#C2410C', '#7C9A3C', '#2F7FB8', '#8E5BB5', '#B5563F', '#0E7490', '#A16207'];
const ESCALA = 2;
const NARANJA = '#E8821A';
const NARANJA_OSCURO = '#7A3B00';
const TEXTO = '#3F3F3F';
const TEXTO_SUAVE = '#8A8A8A';
const BORDE = '#E7E1D9';

const fuente = (peso: number, tam: number) => `${peso} ${tam}px Arial, Helvetica, sans-serif`;

const dinero = (valor: number) => `$${Math.round(valor).toLocaleString('es-CO')}`;

const dineroCorto = (valor: number) => {
  if (valor >= 1_000_000) return `$${(valor / 1_000_000).toFixed(1)}M`;
  if (valor >= 1_000) return `$${Math.round(valor / 1_000)}k`;
  return `$${Math.round(valor)}`;
};

const recortar = (ctx: CanvasRenderingContext2D, texto: string, maxAncho: number) => {
  if (ctx.measureText(texto).width <= maxAncho) return texto;
  let recorte = texto;
  while (recorte.length > 1 && ctx.measureText(`${recorte}…`).width > maxAncho) {
    recorte = recorte.slice(0, -1);
  }
  return `${recorte.trimEnd()}…`;
};

const redondo = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ancho: number,
  alto: number,
  radio: number,
) => {
  const r = Math.min(radio, alto / 2, ancho / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + ancho - r, y);
  ctx.quadraticCurveTo(x + ancho, y, x + ancho, y + r);
  ctx.lineTo(x + ancho, y + alto - r);
  ctx.quadraticCurveTo(x + ancho, y + alto, x + ancho - r, y + alto);
  ctx.lineTo(x + r, y + alto);
  ctx.quadraticCurveTo(x, y + alto, x, y + alto - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
};

const escalarBonito = (maximo: number) => {
  if (!Number.isFinite(maximo) || maximo <= 0) return 1;
  const magnitud = 10 ** Math.floor(Math.log10(maximo));
  const normalizado = maximo / magnitud;
  const paso = normalizado <= 1 ? 1 : normalizado <= 2 ? 2 : normalizado <= 5 ? 5 : 10;
  return paso * magnitud;
};

function crearLienzo(ancho: number, alto: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(ancho * ESCALA);
  canvas.height = Math.round(alto * ESCALA);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(ESCALA, ESCALA);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, ancho, alto);
  ctx.textBaseline = 'alphabetic';
  return { canvas, ctx };
}

const terminar = (canvas: HTMLCanvasElement, titulo: string, ancho: number, alto: number): ImagenGrafico => ({
  titulo,
  dataUrl: canvas.toDataURL('image/png'),
  ancho,
  alto,
});

const cabecera = (ctx: CanvasRenderingContext2D, titulo: string, subtitulo: string) => {
  ctx.textAlign = 'left';
  ctx.fillStyle = NARANJA_OSCURO;
  ctx.font = fuente(700, 16);
  ctx.fillText(titulo, 24, 30);
  ctx.fillStyle = TEXTO_SUAVE;
  ctx.font = fuente(500, 11);
  ctx.fillText(subtitulo, 24, 48);
};

/** Gráfico de línea con área para la evolución diaria de ingresos. */
export function graficoIngresos(
  puntos: PuntoGrafico[],
  titulo = 'Ingresos por día',
): ImagenGrafico | null {
  const serie = puntos.filter((p) => Number.isFinite(p.valor));
  if (!serie.length || serie.every((p) => p.valor <= 0)) return null;

  const ancho = 760;
  const alto = 300;
  const lienzo = crearLienzo(ancho, alto);
  if (!lienzo) return null;
  const { canvas, ctx } = lienzo;

  cabecera(ctx, titulo, 'Solo pedidos pagados · no incluye ventas canceladas ni reembolsadas');

  const x0 = 70;
  const x1 = ancho - 26;
  const y0 = 72;
  const y1 = alto - 46;
  const techo = escalarBonito(Math.max(...serie.map((p) => p.valor), 1));

  // Rejilla horizontal y etiquetas del eje Y.
  ctx.textAlign = 'right';
  ctx.font = fuente(500, 10);
  for (let i = 0; i <= 4; i += 1) {
    const y = y1 - ((y1 - y0) * i) / 4;
    ctx.strokeStyle = BORDE;
    ctx.setLineDash([3, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = TEXTO_SUAVE;
    ctx.fillText(dineroCorto((techo * i) / 4), x0 - 10, y + 3);
  }

  const px = (i: number) =>
    serie.length === 1 ? (x0 + x1) / 2 : x0 + (i * (x1 - x0)) / (serie.length - 1);
  const py = (valor: number) => y1 - (valor / techo) * (y1 - y0);

  // Área bajo la línea.
  const degradado = ctx.createLinearGradient(0, y0, 0, y1);
  degradado.addColorStop(0, 'rgba(232, 130, 26, 0.32)');
  degradado.addColorStop(1, 'rgba(232, 130, 26, 0.02)');
  ctx.beginPath();
  ctx.moveTo(px(0), y1);
  serie.forEach((p, i) => ctx.lineTo(px(i), py(p.valor)));
  ctx.lineTo(px(serie.length - 1), y1);
  ctx.closePath();
  ctx.fillStyle = degradado;
  ctx.fill();

  // Línea principal.
  ctx.beginPath();
  serie.forEach((p, i) => {
    if (i === 0) ctx.moveTo(px(i), py(p.valor));
    else ctx.lineTo(px(i), py(p.valor));
  });
  ctx.strokeStyle = NARANJA;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  // Puntos y etiquetas del eje X.
  ctx.textAlign = 'center';
  ctx.font = fuente(500, 10);
  const cada = Math.max(1, Math.ceil(serie.length / 9));
  serie.forEach((p, i) => {
    if (serie.length <= 14) {
      ctx.beginPath();
      ctx.arc(px(i), py(p.valor), 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = NARANJA;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (i % cada === 0) {
      ctx.fillStyle = TEXTO_SUAVE;
      ctx.fillText(p.etiqueta, px(i), y1 + 20);
    }
  });

  // Ejes.
  ctx.strokeStyle = BORDE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0, y1);
  ctx.lineTo(x1, y1);
  ctx.stroke();

  return terminar(canvas, titulo, ancho, alto);
}

/** Barras horizontales, útil para rankings (productos, insumos, proveedores...). */
export function graficoBarras(
  titulo: string,
  puntos: PuntoGrafico[],
  opciones: { formato?: 'dinero' | 'numero'; subtitulo?: string } = {},
): ImagenGrafico | null {
  const datos = puntos.filter((p) => p.valor > 0).slice(0, 10);
  if (!datos.length) return null;

  const formato = opciones.formato ?? 'dinero';
  const formatoValor = formato === 'dinero' ? dinero : (v: number) => String(Math.round(v));
  const ancho = 760;
  const altoFila = 32;
  const alto = 64 + datos.length * altoFila + 18;
  const lienzo = crearLienzo(ancho, alto);
  if (!lienzo) return null;
  const { canvas, ctx } = lienzo;

  cabecera(
    ctx,
    titulo,
    opciones.subtitulo ?? (formato === 'dinero' ? 'Valor acumulado en el periodo' : 'Unidades en el periodo'),
  );

  const x0 = 236;
  const x1 = ancho - 108;
  const maximo = Math.max(...datos.map((d) => d.valor), 1);

  datos.forEach((d, i) => {
    const centro = 80 + i * altoFila;
    ctx.textAlign = 'left';
    ctx.font = fuente(600, 12);
    ctx.fillStyle = TEXTO;
    ctx.fillText(recortar(ctx, d.etiqueta, x0 - 48), 24, centro + 4);

    // Pista y barra.
    redondo(ctx, x0, centro - 9, x1 - x0, 18, 9);
    ctx.fillStyle = '#F2EEE9';
    ctx.fill();

    const proporcion = Math.max(d.valor / maximo, 0.015);
    redondo(ctx, x0, centro - 9, (x1 - x0) * proporcion, 18, 9);
    ctx.fillStyle = PALETA[i % PALETA.length];
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.font = fuente(700, 11);
    ctx.fillStyle = NARANJA_OSCURO;
    ctx.fillText(formatoValor(d.valor), x1 + 12, centro + 4);
  });

  return terminar(canvas, titulo, ancho, alto);
}

/** Dona de participación con leyenda, para métodos de pago. */
export function graficoDona(
  titulo: string,
  puntos: PuntoGrafico[],
  opciones: { subtitulo?: string } = {},
): ImagenGrafico | null {
  const datos = puntos
    .filter((p) => p.valor > 0)
    .sort((a, b) => b.valor - a.valor)
    .slice(0, 6);
  if (!datos.length) return null;

  const ancho = 760;
  const alto = Math.max(320, 150 + datos.length * 44);
  const lienzo = crearLienzo(ancho, alto);
  if (!lienzo) return null;
  const { canvas, ctx } = lienzo;

  cabecera(ctx, titulo, opciones.subtitulo ?? 'Participación en los ingresos del periodo');

  const total = datos.reduce((a, d) => a + d.valor, 0) || 1;
  const cx = 170;
  const radio = 86;
  const grosor = 32;
  const cy = Math.max(150 + grosor / 2 + 12, 118 + ((datos.length - 1) * 44) / 2);

  // Fondo de la dona.
  ctx.beginPath();
  ctx.arc(cx, cy, radio, 0, Math.PI * 2);
  ctx.strokeStyle = '#F1EDE7';
  ctx.lineWidth = grosor;
  ctx.stroke();

  let inicio = -Math.PI / 2;
  datos.forEach((d, i) => {
    const angulo = (d.valor / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radio, inicio + 0.012, inicio + angulo - 0.012);
    ctx.strokeStyle = PALETA[i % PALETA.length];
    ctx.lineWidth = grosor;
    ctx.lineCap = 'butt';
    ctx.stroke();
    inicio += angulo;
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = NARANJA_OSCURO;
  ctx.font = fuente(700, 17);
  ctx.fillText(dinero(total), cx, cy + 1);
  ctx.fillStyle = TEXTO_SUAVE;
  ctx.font = fuente(500, 11);
  ctx.fillText('en ventas', cx, cy + 18);

  // Leyenda.
  const x = 330;
  let y = 118;
  datos.forEach((d, i) => {
    ctx.beginPath();
    ctx.arc(x, y - 4, 6, 0, Math.PI * 2);
    ctx.fillStyle = PALETA[i % PALETA.length];
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.font = fuente(600, 12);
    ctx.fillStyle = TEXTO;
    ctx.fillText(recortar(ctx, d.etiqueta, 230), x + 16, y);

    ctx.textAlign = 'right';
    ctx.font = fuente(700, 12);
    ctx.fillStyle = NARANJA_OSCURO;
    ctx.fillText(`${Math.round((d.valor / total) * 100)}%`, ancho - 34, y);

    ctx.textAlign = 'left';
    ctx.font = fuente(500, 10);
    ctx.fillStyle = TEXTO_SUAVE;
    ctx.fillText(dinero(d.valor), x + 16, y + 14);

    y += 44;
  });

  return terminar(canvas, titulo, ancho, alto);
}
