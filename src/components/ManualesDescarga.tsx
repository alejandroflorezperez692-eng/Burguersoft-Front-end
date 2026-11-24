import { BookOpen, Download } from 'lucide-react';
import '../styles/manuales-descarga.css';

export type ManualId = 'cliente' | 'administrador' | 'cajero' | 'mesero' | 'cocinero';

type Manual = {
  id: ManualId;
  titulo: string;
  rol: string;
  descripcion: string;
  archivo: string;
};

const MANUALES: Manual[] = [
  {
    id: 'cliente',
    titulo: 'Manual del cliente',
    rol: 'Cliente',
    descripcion:
      'Crea tu cuenta, explora el menú, arma el carrito, paga tu pedido y administra tu perfil.',
    archivo: '/manuales/manual-cliente.pdf',
  },
  {
    id: 'administrador',
    titulo: 'Manual del administrador',
    rol: 'Administrador',
    descripcion:
      'Panel de inicio, menú, inventario, ventas, reportes, usuarios y copias de seguridad.',
    archivo: '/manuales/manual-administrador.pdf',
  },
  {
    id: 'cajero',
    titulo: 'Manual del cajero',
    rol: 'Cajero',
    descripcion:
      'Recibe pedidos, verifica comprobantes, cobra en caja y realiza el cierre de inventario.',
    archivo: '/manuales/manual-cajero.pdf',
  },
  {
    id: 'mesero',
    titulo: 'Manual del mesero',
    rol: 'Mesero',
    descripcion:
      'Atiende mesas, toma pedidos, usa el código QR y sirve los pedidos a tiempo.',
    archivo: '/manuales/manual-mesero.pdf',
  },
  {
    id: 'cocinero',
    titulo: 'Manual del cocinero',
    rol: 'Cocinero',
    descripcion:
      'Gestiona la vista de cocina, marca la preparación y controla los insumos.',
    archivo: '/manuales/manual-cocinero.pdf',
  },
];

type Props = {
  /** Manuales que se muestran. Si se omite, se muestran todos. */
  visibles?: ManualId[];
  titulo?: string;
  descripcion?: string;
};

export default function ManualesDescarga({
  visibles,
  titulo = 'Manuales de usuario',
  descripcion = 'Descarga la guía de tu rol en formato PDF y consúltala cuando la necesites.',
}: Props) {
  const lista = visibles
    ? MANUALES.filter((manual) => visibles.includes(manual.id))
    : MANUALES;

  return (
    <section className="manuales-descarga" aria-labelledby="manuales-descarga-titulo">
      <div className="manuales-descarga-cabecera">
        <span className="manuales-descarga-icono" aria-hidden="true">
          <BookOpen size={22} />
        </span>
        <div>
          <h2 id="manuales-descarga-titulo">{titulo}</h2>
          <p>{descripcion}</p>
        </div>
      </div>

      <div className="manuales-descarga-grid">
        {lista.map((manual) => (
          <article className="manual-card" key={manual.id}>
            <div className="manual-card-superior">
              <span className="manual-card-icono" aria-hidden="true">
                <BookOpen size={20} />
              </span>
              <span className="manual-card-rol">{manual.rol}</span>
            </div>
            <h3>{manual.titulo}</h3>
            <p>{manual.descripcion}</p>
            <a
              className="manual-card-boton"
              href={manual.archivo}
              download={`manual-${manual.id}.pdf`}
            >
              <Download size={16} aria-hidden="true" />
              Descargar PDF
            </a>
          </article>
        ))}
      </div>

      <p className="manuales-descarga-nota">
        Los manuales están en formato PDF. Si no puedes descargarlos, escríbenos a{' '}
        <a href="mailto:burguersoft@gmail.com">burguersoft@gmail.com</a>.
      </p>
    </section>
  );
}
