import type ExcelJS from 'exceljs';
import iconoUrl from '../assets/img/icono-reportes.png';

export const NEGOCIO_REPORTE = {
  nombre: 'Burguersoft',
  empresa: 'El Oriente',
};

const NARANJA = 'FFE8821A';
const NARANJA_OSCURO = 'FF7A3B00';
const GRIS = 'FF8A8A8A';
const CREMA = 'FFFFF4E8';

async function iconoBase64(): Promise<{ base64: string; extension: 'png' } | null> {
  try {
    const respuesta = await fetch(iconoUrl);
    const buffer = await respuesta.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binario = '';
    for (let i = 0; i < bytes.length; i += 1) binario += String.fromCharCode(bytes[i]);
    return { base64: btoa(binario), extension: 'png' };
  } catch {
    return null;
  }
}

/**
 * Agrega una hoja "Portada" al libro con una cabecera de marca, el icono de
 * reportes, el título del reporte, el periodo y la fecha de generación.
 * Debe llamarse antes de crear las demás hojas para que quede de primera.
 */
export async function agregarPortada(
  libro: ExcelJS.Workbook,
  titulo: string,
  subtitulo?: string,
): Promise<ExcelJS.Worksheet> {
  const hoja = libro.addWorksheet('Portada');
  hoja.views = [{ showGridLines: false }];
  hoja.columns = [{ width: 4 }, { width: 20 }, { width: 52 }, { width: 22 }];
  hoja.pageSetup = {
    orientation: 'portrait',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 1,
    paperSize: 9,
    margins: { left: 0.4, right: 0.4, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
  };

  // Banda superior con el color de la marca.
  hoja.mergeCells('A1:D2');
  const banda = hoja.getCell('A1');
  banda.value = '';
  banda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NARANJA } };
  hoja.getRow(1).height = 26;
  hoja.getRow(2).height = 26;

  hoja.getRow(3).height = 8;

  // Espacio reservado para el icono de reportes (filas 4 a 9). El texto
  // empieza más abajo para que la imagen nunca se encime con el título.
  for (let fila = 4; fila <= 9; fila += 1) {
    hoja.getRow(fila).height = 20;
  }

  const icono = await iconoBase64();
  if (icono) {
    const id = libro.addImage({ base64: icono.base64, extension: icono.extension });
    hoja.addImage(id, {
      tl: { col: 1.3, row: 3.25 },
      ext: { width: 108, height: 108 },
      editAs: 'oneCell',
    });
  }

  hoja.getRow(10).height = 6;
  hoja.getRow(11).height = 34;
  hoja.getRow(12).height = 20;
  hoja.getRow(13).height = 8;

  hoja.mergeCells('B11:D11');
  const tituloCelda = hoja.getCell('B11');
  tituloCelda.value = titulo;
  tituloCelda.font = { bold: true, size: 22, color: { argb: NARANJA_OSCURO } };
  tituloCelda.alignment = { vertical: 'middle', wrapText: true };

  hoja.mergeCells('B12:D12');
  const sub = hoja.getCell('B12');
  sub.value = subtitulo ?? 'Reporte generado desde el panel administrativo';
  sub.font = { size: 12, color: { argb: GRIS } };
  sub.alignment = { vertical: 'middle', wrapText: true };

  // Línea divisoria naranja.
  hoja.mergeCells('B13:D13');
  const linea = hoja.getCell('B13');
  linea.value = '';
  linea.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NARANJA } };

  const empresa = hoja.getCell('B15');
  empresa.value = `Empresa: ${NEGOCIO_REPORTE.empresa} · ${NEGOCIO_REPORTE.nombre}`;
  empresa.font = { bold: true, size: 12, color: { argb: 'FF3F3F3F' } };

  const generado = hoja.getCell('B16');
  generado.value = `Generado el ${new Date().toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' })}`;
  generado.font = { size: 11, color: { argb: GRIS } };

  hoja.mergeCells('B18:D18');
  const nota = hoja.getCell('B18');
  nota.value = 'Documento generado automáticamente por Burguersoft.';
  nota.font = { italic: true, size: 10, color: { argb: GRIS } };
  nota.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CREMA } };

  return hoja;
}
