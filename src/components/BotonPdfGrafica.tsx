import { FileText } from 'lucide-react';
import logoUrl from '../assets/img/logo-burguersoft.png';
import { useToast } from './Toast';

const EMPRESA = 'El Oriente - Burguersoft';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function logoBase64(): Promise<string> {
  const blob = await (await fetch(logoUrl)).blob();
  return new Promise((ok) => {
    const r = new FileReader();
    r.onload = () => ok(r.result as string);
    r.readAsDataURL(blob);
  });
}

interface Props {
  /** Título que aparece en el encabezado del PDF. */
  titulo: string;
  /** Selector CSS del bloque a imprimir. Si se omite se usa la tarjeta contenedora ([data-pdf-card]). */
  selector?: string;
}

/**
 * Abre el diálogo de impresión con el bloque (gráfica o sección) y un encabezado
 * con logo, empresa, título, fecha y hora. En el diálogo se elige "Guardar como PDF".
 * Los elementos con [data-no-pdf] (botones, selectores) no se imprimen.
 */
export default function BotonPdfGrafica({ titulo, selector }: Props) {
  const { showToast } = useToast();

  const generar = async (e: React.MouseEvent<HTMLButtonElement>) => {
    const origen = selector
      ? document.querySelector<HTMLElement>(selector)
      : e.currentTarget.closest<HTMLElement>('[data-pdf-card]');
    if (!origen) { showToast('No se encontró la gráfica para exportar', true); return; }

    const w = window.open('', '_blank', 'width=1000,height=750');
    if (!w) { showToast('El navegador bloqueó la ventana de impresión', true); return; }

    let logo = '';
    try { logo = await logoBase64(); } catch { /* sin logo */ }

    const copia = origen.cloneNode(true) as HTMLElement;
    copia.querySelectorAll('[data-no-pdf]').forEach((n) => n.remove());
    const estilos = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((n) => n.outerHTML).join('\n');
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
    setTimeout(() => { w.print(); w.close(); }, 700);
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