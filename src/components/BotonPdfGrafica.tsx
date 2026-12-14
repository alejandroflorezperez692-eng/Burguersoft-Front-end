import { FileText } from 'lucide-react';
import logoUrl from '../assets/img/logo-burguersoft.png';
import { useToast } from './Toast';

const EMPRESA = 'Burguersoft · El Oriente';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function logoBase64(): Promise<string> {
  const blob = await (await fetch(logoUrl)).blob();
  return new Promise((ok) => {
    const r = new FileReader();
    r.onload = () => ok(r.result as string);
    r.readAsDataURL(blob);
  });
}

export interface GraficoPdf {
  titulo: string;
  /** Imagen PNG en data URL. */
  dataUrl: string;
  ancho: number;
  alto: number;
}

export interface TablaPdf {
  titulo: string;
  cabeceras: string[];
  filas: Array<Array<string | number>>;
}

export interface InformePdf {
  titulo: string;
  periodo: string;
  empresa?: string;
  resumen?: Array<{ etiqueta: string; valor: string }>;
  graficos?: GraficoPdf[];
  tablas?: TablaPdf[];
}

interface Props {
  /** Título que aparece en el encabezado del PDF. */
  titulo: string;
  /** Informe estructurado: portada, gráficos y tablas. */
  informe?: InformePdf;
  /** Selector CSS del bloque a imprimir (modo anterior, si no hay informe). */
  selector?: string;
}

const limpiarNombre = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'reporte';

export default function BotonPdfGrafica({ titulo, informe, selector }: Props) {
  const { showToast } = useToast();

  const generarInforme = async (datos: InformePdf) => {
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([
      import('jspdf'),
      import('jspdf-autotable'),
    ]);

    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const ANCHO = 210;
    const ALTO = 297;
    const M = 16;
    const EMPRESA_INFORME = datos.empresa ?? EMPRESA;
    const NARANJA: [number, number, number] = [232, 130, 26];
    const NARANJA_OSCURO: [number, number, number] = [122, 59, 0];
    const generado = new Date().toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' });

    let logo = '';
    try {
      logo = await logoBase64();
    } catch {
      // sin logo
    }

    /* ---------- Portada ---------- */
    doc.setFillColor(...NARANJA);
    doc.rect(0, 0, ANCHO, 70, 'F');

    doc.setFillColor(255, 255, 255);
    doc.roundedRect(M, 13, 46, 37, 3, 3, 'F');
    if (logo) doc.addImage(logo, 'PNG', M + 5, 16, 36, 29.6);

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(26);
    doc.text('BURGUERSOFT', M + 54, 31);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    doc.text('El Oriente', M + 54, 40);
    doc.setFontSize(9);
    doc.text('Sistema de gestión de pedidos y ventas', M + 54, 47);
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.3);
    doc.line(M + 54, 52, ANCHO - M, 52);

    doc.setTextColor(55, 55, 55);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    const lineasTitulo = doc.splitTextToSize(datos.titulo, ANCHO - 2 * M);
    doc.text(lineasTitulo, M, 98);
    let y = 98 + lineasTitulo.length * 8.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    doc.setTextColor(110, 110, 110);
    doc.text(`Periodo: ${datos.periodo}`, M, y);
    doc.text(`Generado: ${generado}`, M, y + 7);

    doc.setDrawColor(...NARANJA);
    doc.setLineWidth(1.2);
    doc.line(M, y + 14, ANCHO - M, y + 14);

    const secciones = [
      ...new Set([
        ...(datos.resumen?.length ? ['Resumen ejecutivo'] : []),
        ...(datos.graficos ?? []).map((g) => g.titulo),
        ...(datos.tablas ?? []).map((t) => t.titulo),
      ]),
    ];

    if (secciones.length) {
      let yContenido = y + 26;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(55, 55, 55);
      doc.text('Contenido', M, yContenido);
      yContenido += 9;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(90, 90, 90);
      secciones.slice(0, 12).forEach((seccion) => {
        doc.setFillColor(...NARANJA);
        doc.circle(M + 1.6, yContenido - 1.3, 1.2, 'F');
        doc.text(doc.splitTextToSize(seccion, ANCHO - 2 * M - 8)[0], M + 6, yContenido);
        yContenido += 7;
      });
    }

    /* ---------- Pie de la portada ---------- */
    doc.setFillColor(253, 247, 240);
    doc.rect(0, ALTO - 26, ANCHO, 26, 'F');
    doc.setFillColor(...NARANJA);
    doc.rect(0, ALTO - 26, ANCHO, 1.2, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(135, 135, 135);
    doc.text('Documento generado automáticamente por Burguersoft · El Oriente', M, ALTO - 12);
    doc.text('Uso interno', ANCHO - M, ALTO - 12, { align: 'right' });

    /* ---------- Encabezado de páginas de contenido ---------- */
    const cabeceraPagina = () => {
      if (logo) doc.addImage(logo, 'PNG', M, 8, 10, 8.2);
      doc.setTextColor(80, 80, 80);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text(doc.splitTextToSize(datos.titulo, ANCHO - 2 * M - 50)[0], M + 14, 13);
      doc.setTextColor(...NARANJA);
      doc.setFontSize(8);
      doc.text(EMPRESA_INFORME, ANCHO - M, 13, { align: 'right' });
      doc.setDrawColor(230, 226, 220);
      doc.setLineWidth(0.3);
      doc.line(M, 18, ANCHO - M, 18);
      return 28;
    };

    /* ---------- Resumen ejecutivo ---------- */
    y = 0;
    const resumen = datos.resumen ?? [];
    if (resumen.length) {
      doc.addPage();
      y = cabeceraPagina();

      doc.setTextColor(...NARANJA_OSCURO);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('Resumen ejecutivo', M, y);
      y += 8;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(110, 110, 110);
      doc.text(`Periodo: ${datos.periodo}`, M, y);
      y += 10;

      const anchoTarjeta = (ANCHO - 2 * M - 8) / 2;
      resumen.forEach((item, i) => {
        const columna = i % 2;
        const fila = Math.floor(i / 2);
        const x = M + columna * (anchoTarjeta + 8);
        const yt = y + fila * 26;

        doc.setFillColor(253, 247, 240);
        doc.roundedRect(x, yt, anchoTarjeta, 20, 2, 2, 'F');
        doc.setFillColor(...NARANJA);
        doc.rect(x, yt, 1.6, 20, 'F');

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(120, 120, 120);
        doc.text(item.etiqueta, x + 5, yt + 7.5);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(55, 55, 55);
        doc.text(doc.splitTextToSize(item.valor, anchoTarjeta - 10)[0], x + 5, yt + 15);
      });

      y += Math.ceil(resumen.length / 2) * 26 + 4;
    }

    const asegurarEspacio = (altoNecesario: number) => {
      if (y === 0 || y + altoNecesario > ALTO - 22) {
        doc.addPage();
        y = cabeceraPagina();
      }
    };

    /* ---------- Gráficos ---------- */
    // Las imágenes ya traen su propio título, así que no se repite aquí.
    for (const grafico of datos.graficos ?? []) {
      const anchoImagen = ANCHO - 2 * M;
      const altoImagen = (anchoImagen * grafico.alto) / grafico.ancho;

      asegurarEspacio(altoImagen + 6);
      y += 2;

      doc.addImage(grafico.dataUrl, 'PNG', M, y, anchoImagen, altoImagen, undefined, 'FAST');
      y += altoImagen + 10;
    }

    /* ---------- Tablas ---------- */
    for (const tabla of datos.tablas ?? []) {
      asegurarEspacio(30);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(...NARANJA_OSCURO);
      doc.text(tabla.titulo, M, y);
      y += 4;

      autoTable(doc, {
        startY: y,
        head: [tabla.cabeceras],
        body: tabla.filas.map((fila) => fila.map((valor) => String(valor ?? ''))),
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 8,
          cellPadding: 2,
          textColor: [60, 60, 60],
          lineColor: [235, 230, 224],
          lineWidth: 0.2,
        },
        headStyles: {
          fillColor: NARANJA,
          textColor: [255, 255, 255],
          fontStyle: 'bold',
        },
        alternateRowStyles: { fillColor: [253, 247, 240] },
        margin: { left: M, right: M, top: 26, bottom: 18 },
        didDrawPage: () => {
          cabeceraPagina();
        },
      });

      const ultima = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
      y = (ultima?.finalY ?? y) + 12;
    }

    /* ---------- Pie de página ---------- */
    const totalPaginas = doc.getNumberOfPages();
    for (let pagina = 1; pagina <= totalPaginas; pagina += 1) {
      if (pagina === 1) continue; // la portada tiene su propia banda inferior
      doc.setPage(pagina);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      doc.text(EMPRESA_INFORME, M, ALTO - 9);
      doc.text(`Página ${pagina} de ${totalPaginas}`, ANCHO - M, ALTO - 9, { align: 'right' });
    }

    doc.save(`${limpiarNombre(datos.titulo)}_${datos.periodo.replace(/\//g, '-')}.pdf`);
  };

  /** Modo anterior: imprime el bloque HTML con encabezado. */
  const imprimirBloque = async (origen: HTMLElement, evento: React.MouseEvent<HTMLButtonElement>) => {
    const w = window.open('', '_blank', 'width=1000,height=750');
    if (!w) {
      showToast('El navegador bloqueó la ventana de impresión', true);
      return;
    }

    let logo = '';
    try {
      logo = await logoBase64();
    } catch {
      // sin logo
    }

    const copia = origen.cloneNode(true) as HTMLElement;
    copia.querySelectorAll('[data-no-pdf]').forEach((n) => n.remove());
    const estilos = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((n) => n.outerHTML)
      .join('\n');
    const fecha = new Date().toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' });

    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(titulo)}</title>
      <base href="${location.origin}/">${estilos}
      <style>
        @page{size:A4;margin:12mm}
        *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
        body{background:#fff!important;color:#000;padding:16px;font-family:Arial,sans-serif}
        .pdf-enc{display:flex;align-items:center;gap:14px;border-bottom:3px solid #e8821a;padding-bottom:10px;margin-bottom:18px}
        .pdf-enc img{width:60px;height:60px;object-fit:contain}
        .pdf-enc h1{font-size:20px;margin:0}.pdf-enc p{margin:2px 0;font-size:12px;color:#444}
        .pdf-pie{margin-top:18px;font-size:11px;color:#666;text-align:center}
        .pdf-cuerpo{break-inside:avoid}
      </style></head><body>
      <div class="pdf-enc">${logo ? `<img src="${logo}" alt="Logo">` : ''}
        <div><h1>${esc(EMPRESA)}</h1><p><b>${esc(titulo)}</b></p><p>Generado: ${esc(fecha)}</p></div></div>
      <div class="pdf-cuerpo">${copia.outerHTML}</div>
      <div class="pdf-pie">${esc(EMPRESA)} · ${esc(fecha)}</div>
      </body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => {
      w.print();
      w.close();
    }, 900);
  };

  const generar = async (e: React.MouseEvent<HTMLButtonElement>) => {
    try {
      if (informe) {
        await generarInforme(informe);
        showToast('PDF generado correctamente');
        return;
      }

      const origen = selector
        ? document.querySelector<HTMLElement>(selector)
        : e.currentTarget.closest<HTMLElement>('[data-pdf-card]');
      if (!origen) {
        showToast('No se encontró la gráfica para exportar', true);
        return;
      }
      await imprimirBloque(origen, e);
    } catch {
      showToast('No se pudo generar el PDF', true);
    }
  };

  return (
    <button
      type="button"
      data-no-pdf
      onClick={generar}
      title={`Descargar ${titulo} en PDF`}
      aria-label={`Descargar ${titulo} en PDF`}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 10px', fontSize: 12,
        fontWeight: 700, borderRadius: 8, border: '1px solid var(--border)', background: 'transparent',
        color: 'var(--text-600)', cursor: 'pointer', flex: 'none',
      }}
    >
      <FileText size={14} /> PDF
    </button>
  );
}
