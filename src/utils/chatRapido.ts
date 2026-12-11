/**
 * Ayudas para que Burgi responda en menos tiempo desde el cliente.
 *
 * La demora real la produce el modelo en el servidor, pero aquí recortamos
 * trabajo evitable:
 *  - menos historial y más corto (menos tokens = respuesta más rápida),
 *  - saludos y agradecimientos contestados al instante, sin viaje al servidor.
 */

export type MensajeChat = { role: 'user' | 'assistant'; content: string };

const MAX_MENSAJES = 6;
const MAX_CARACTERES = 400;

/** Historial mínimo que se envía al modelo: 6 mensajes y 400 caracteres cada uno. */
export function historialLigero(mensajes: MensajeChat[], maxMensajes = MAX_MENSAJES): MensajeChat[] {
  return mensajes
    .filter((m) => m.content?.trim())
    .slice(-maxMensajes)
    .map((m) => ({
      role: m.role,
      content:
        m.content.length > MAX_CARACTERES
          ? `${m.content.slice(0, MAX_CARACTERES).trimEnd()}…`
          : m.content,
    }));
}

/** Texto comparable: sin tildes, minúsculas, espacios simples y sin signos de cierre. */
const comparable = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[¿¡]+/, '')
    .replace(/[?!.,;:]+$/, '');

const RESPUESTAS_RAPIDAS: Record<'negocio' | 'cliente', { prueba: RegExp; texto: string }[]> = {
  negocio: [
    {
      prueba: /^(hola+|holi|buenas|buen dia|buenos dias|buenas tardes|buenas noches|hey|que tal|saludos)( burgi)?$/,
      texto:
        '¡Hola! 👋 Soy Burgi, tu asistente del negocio. Pregúntame por ventas, compras, inventario o márgenes y te respondo con datos reales.',
    },
    {
      prueba: /^(gracias|muchas gracias|mil gracias|listo|ok|okay|vale|perfecto)$/,
      texto: '¡Con gusto! Si necesitas otra cosa, aquí estoy.',
    },
    {
      prueba: /^(ayuda|que puedes hacer|que sabes hacer|en que me puedes ayudar|para que sirves|como funcionas)$/,
      texto:
        'Puedo contarte ventas del día, la semana o el mes, qué insumos se están acabando, en qué proveedor gastaste más, qué se vende más y mostrarte gráficas. Pregúntame como se te ocurra.',
    },
  ],
  cliente: [
    {
      prueba: /^(hola+|holi|buenas|buen dia|buenos dias|buenas tardes|buenas noches|hey|que tal|saludos)( burgi)?$/,
      texto:
        '¡Hola! 👋 Soy Burgi. Puedo contarte el menú, las promociones, los horarios, cómo pagar y cómo va tu pedido.',
    },
    {
      prueba: /^(gracias|muchas gracias|mil gracias|listo|ok|okay|vale|perfecto)$/,
      texto: '¡Con gusto! Si necesitas otra cosa, aquí estoy.',
    },
    {
      prueba: /^(ayuda|que puedes hacer|que sabes hacer|en que me puedes ayudar|para que sirves|como funcionas)$/,
      texto:
        'Puedo ayudarte con el menú, los precios, las promociones, los horarios, las formas de pago y el estado de tu pedido.',
    },
  ],
};

/** Respuesta inmediata para saludos y preguntas triviales (null si hay que consultar al servidor). */
export function respuestaInmediata(mensaje: string, modo: 'negocio' | 'cliente'): string | null {
  const texto = comparable(mensaje);
  if (!texto) return null;
  return RESPUESTAS_RAPIDAS[modo].find((r) => r.prueba.test(texto))?.texto ?? null;
}

