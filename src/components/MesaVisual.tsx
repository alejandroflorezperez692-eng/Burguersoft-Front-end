import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Trash2 } from 'lucide-react';
import '../styles/mesas-visual.css';

export interface MesaData {
  numero: number;
  estado: 'Libre' | 'Ocupada' | 'Por cobrar';
  total?: number;
  pedidos?: { id: number; estado: string; valor_total: number; items: { nombre: string; cantidad: number }[] }[];
  mesero?: { nombre: string; apellido: string } | null;
}

interface Props {
  mesa: MesaData;
  seleccionada: boolean;
  onSelect: () => void;
  money: (n: number) => string;
  /** Solo el administrador lo recibe: muestra el botón para eliminar la mesa. */
  onDelete?: () => void;
}

/** Mesa vista desde arriba (con sillas) y tarjeta de información al pasar el mouse. */
export default function MesaVisual({ mesa, seleccionada, onSelect, money, onDelete }: Props) {
  const [pos, setPos] = useState<{ x: number; y: number; abajo: boolean } | null>(null);
  const clase = mesa.estado.toLowerCase().replace(' ', '-');

  const mostrar = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const x = Math.min(Math.max(r.left + r.width / 2, 130), window.innerWidth - 130);
    const abajo = r.top < 230;
    setPos({ x, y: abajo ? r.bottom + 10 : r.top - 10, abajo });
  };

  // Une los productos de todos los pedidos abiertos de la mesa
  const productos = new Map<string, number>();
  mesa.pedidos?.forEach((p) => p.items?.forEach((i) => productos.set(i.nombre, (productos.get(i.nombre) ?? 0) + i.cantidad)));
  const lista = Array.from(productos.entries());

  return (
    <div className="mv-wrap">
      <button
        type="button"
        className={`mv mv-${clase}${seleccionada ? ' sel' : ''}`}
        onClick={onSelect}
        onMouseEnter={(e) => mostrar(e.currentTarget)}
        onMouseLeave={() => setPos(null)}
        onFocus={(e) => mostrar(e.currentTarget)}
        onBlur={() => setPos(null)}
        aria-pressed={seleccionada}
        aria-label={`Mesa ${mesa.numero}, ${mesa.estado}`}
      >
        <svg viewBox="0 0 120 96" className="mv-svg" aria-hidden="true">
          <defs>
            <linearGradient id={`mvm${mesa.numero}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#e0a566" /><stop offset="1" stopColor="#b87a3d" />
            </linearGradient>
          </defs>
          <ellipse cx="60" cy="89" rx="48" ry="4" fill="rgba(0,0,0,.16)" />
          {/* sillas */}
          <g className="mv-silla">
            <rect x="8" y="38" width="6" height="34" rx="3" /><rect x="8" y="64" width="22" height="6" rx="3" />
            <rect x="10" y="70" width="4" height="17" rx="1.5" /><rect x="26" y="70" width="4" height="17" rx="1.5" />
            <rect x="106" y="38" width="6" height="34" rx="3" /><rect x="90" y="64" width="22" height="6" rx="3" />
            <rect x="106" y="70" width="4" height="17" rx="1.5" /><rect x="90" y="70" width="4" height="17" rx="1.5" />
          </g>
          {/* mesa de madera */}
          <rect x="32" y="52" width="5" height="35" rx="1.5" fill="#7a4a1c" />
          <rect x="83" y="52" width="5" height="35" rx="1.5" fill="#7a4a1c" />
          <rect x="36" y="74" width="47" height="3" rx="1.5" fill="#8a5624" />
          <rect x="18" y="43" width="84" height="10" rx="5" fill={`url(#mvm${mesa.numero})`} />
          <rect x="22" y="45" width="76" height="1.6" rx=".8" fill="rgba(255,255,255,.45)" />
          <path d="M28 49.5h22M58 49.5h14M78 49.5h16" stroke="rgba(90,50,10,.35)" strokeWidth=".9" strokeLinecap="round" />
          {/* cartel con número */}
          <rect x="46" y="12" width="28" height="31" rx="5" className="mv-cartel" />
          <rect x="48" y="21" width="24" height="20" rx="3" fill="#fff" />
          <text x="60" y="37" textAnchor="middle" className="mv-num">{mesa.numero}</text>
          <circle cx="60" cy="16.5" r="2" fill="#fff" />
          {/* pedido en la mesa */}
          {mesa.estado !== 'Libre' && (
            <g>
              <ellipse cx="31" cy="43" rx="9" ry="2.4" fill="#fff" stroke="#ddd" strokeWidth=".6" />
              <path d="M26.5 41.5a4.5 4.5 0 0 1 9 0z" fill="#e0a14a" /><rect x="26.5" y="41.6" width="9" height="1.3" rx=".6" fill="#6b3b14" />
              {mesa.estado === 'Ocupada' ? (
                <>
                  <ellipse cx="89" cy="43" rx="9" ry="2.4" fill="#fff" stroke="#ddd" strokeWidth=".6" />
                  <path d="M84.5 41.5a4.5 4.5 0 0 1 9 0z" fill="#e0a14a" /><rect x="84.5" y="41.6" width="9" height="1.3" rx=".6" fill="#6b3b14" />
                </>
              ) : (
                <g className="mv-cuenta">
                  <rect x="83" y="27" width="13" height="16" rx="1.5" fill="#fff" stroke="#ddd" strokeWidth=".6" />
                  <path d="M86 31h7M86 34h7M86 37h4" stroke="#d64b3a" strokeWidth="1" strokeLinecap="round" />
                </g>
              )}
            </g>
          )}
        </svg>
      </button>

      {onDelete && (
        <button
          type="button"
          className="mv-del"
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          aria-label={`Eliminar mesa ${mesa.numero}`}
          data-tooltip={`Eliminar mesa ${mesa.numero}`}
        >
          <Trash2 size={13} aria-hidden="true" />
        </button>
      )}

      {pos && createPortal(
        <div className={`mv-tip mv-tip-${clase}${pos.abajo ? ' abajo' : ''}`} style={{ left: pos.x, top: pos.y }} role="tooltip">
          <div className="mv-tip-cab">
            <strong>Mesa {mesa.numero}</strong>
            <span className="mv-tip-estado"><i />{mesa.estado}</span>
          </div>
          <div className="mv-tip-fila"><span>Mesero</span><b>{mesa.mesero ? `${mesa.mesero.nombre} ${mesa.mesero.apellido}` : 'Sin asignar'}</b></div>
          {mesa.estado === 'Libre' ? (
            <p className="mv-tip-vacia">Disponible · sin pedidos abiertos</p>
          ) : (
            <>
              <div className="mv-tip-fila"><span>Pedidos</span><b>{mesa.pedidos?.length ?? 0}</b></div>
              {lista.length > 0 && (
                <ul>
                  {lista.slice(0, 4).map(([n, c]) => <li key={n}><b>{c}×</b> {n}</li>)}
                  {lista.length > 4 && <li className="mas">+{lista.length - 4} más…</li>}
                </ul>
              )}
              <div className="mv-tip-total"><span>Cuenta actual</span><b>{money(Number(mesa.total) || 0)}</b></div>
            </>
          )}
          <small className="mv-tip-pie">Clic para {seleccionada ? 'mantener' : 'elegir'} esta mesa</small>
        </div>,
        document.body,
      )}
    </div>
  );
}