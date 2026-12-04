import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../hooks/useCart';
import FacturaModal from './FacturaModal';
import { useToast } from './Toast';
import { useTasaImpuesto } from '../hooks/useTasaImpuesto';
import Boton from './Boton';
import { CreditCard as CreditCardIcon, Minus, Plus } from 'lucide-react';
import SelectBuscable from './SelectBuscable';
import AdminDatePicker from './AdminDatePicker';

const TIPOS_ENTREGA = ['Domicilio', 'Para recoger', 'En restaurante'] as const;
const CUANDO_OPCIONES = ['Lo antes posible', 'Programar para más tarde'] as const;
const ZONA_HORARIA = 'America/Bogota';

const HORARIOS: Record<number, { inicio: string; fin: string } | null> = {
  0: { inicio: '3:00 p.m.', fin: '10:00 p.m.' },
  1: { inicio: '3:30 p.m.', fin: '10:00 p.m.' },
  2: { inicio: '3:30 p.m.', fin: '10:00 p.m.' },
  3: { inicio: '3:30 p.m.', fin: '10:00 p.m.' },
  4: { inicio: '3:30 p.m.', fin: '10:00 p.m.' },
  5: { inicio: '3:30 p.m.', fin: '11:00 p.m.' },
  6: { inicio: '3:00 p.m.', fin: '10:00 p.m.' },
};

function partesAhoraColombia() {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: ZONA_HORARIA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());

  const valores: Record<string, string> = {};
  for (const { type, value } of partes) {
    if (type !== 'literal') valores[type] = value;
  }
  const hour = valores.hour === '24' ? '00' : valores.hour;

  return {
    year: Number(valores.year),
    month: Number(valores.month),
    day: Number(valores.day),
    hour: Number(hour),
    minute: Number(valores.minute),
  };
}

function ahoraEnColombia(): Date {
  const p = partesAhoraColombia();
  return new Date(p.year, p.month - 1, p.day, p.hour, p.minute);
}

function hoyColombiaStr(): string {
  const p = partesAhoraColombia();
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

function fechaMaximaStr(): string {
  const p = partesAhoraColombia();
  const fecha = new Date(p.year, p.month - 1, p.day + 7);
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
}

function obtenerRangoHorario(fechaStr: string): { min: string; max: string } | null {
  if (!fechaStr) return null;
  const fecha = new Date(`${fechaStr}T00:00:00`);
  const horario = HORARIOS[fecha.getDay()];
  if (!horario) return null;

  const ahora = ahoraEnColombia();
  const esHoy = fechaStr === hoyColombiaStr();
  if (!esHoy) return { min: horario.inicio, max: horario.fin };

  const minutosAhora = ahora.getHours() * 60 + ahora.getMinutes() + 20;
  const [hIni, mIni] = horario.inicio.split(':').map(Number);
  const minutosIni = hIni * 60 + mIni;
  const minutosMin = Math.max(minutosAhora, minutosIni);
  const min = `${String(Math.floor(minutosMin / 60)).padStart(2, '0')}:${String(minutosMin % 60).padStart(2, '0')}`;
  return { min, max: horario.fin };
}



export default function CartPanel() {
  const {
    items, total, isOpen, close, quitar, actualizarCantidad, vaciar,
    tipoEntrega, setTipoEntrega, cuando, setCuando,
    fechaProgramada: fechaSeleccionada, setFechaProgramada: setFechaSeleccionada,
    horaProgramada: horaSeleccionada, setHoraProgramada: setHoraSeleccionada,
  } = useCart();
  const navigate = useNavigate();
  const tasaImpuesto = useTasaImpuesto();

  const [showFactura, setShowFactura] = useState(false);
  const { showToast: showToastGlobal, confirmar } = useToast();
  const showToast = (msg: string, tipo: 'ok' | 'err' | 'aviso' = 'ok') => {
    showToastGlobal(msg, tipo === 'err', tipo === 'aviso');
  };
  const [confirmado, setConfirmado] = useState(() => localStorage.getItem('burguersoft_confirmado') === '1');
  const rangoHorario = obtenerRangoHorario(fechaSeleccionada);
  const hoyStr = hoyColombiaStr();

  const descuentos = 0;
  const subtotal = total / (1 + tasaImpuesto);
  const impuestos = total - subtotal;


  const cambiarConfirmado = (valor: boolean) => {
  setConfirmado(valor);
  localStorage.setItem('burguersoft_confirmado', valor ? '1' : '0');
};

  const handleVaciar = async () => {
    if (items.length === 0) { showToast('No hay productos en el carrito para vaciarlo.', 'aviso'); return; }
    if (!(await confirmar('¿Estás seguro de que deseas vaciar el carrito?'))) return;
    vaciar();
    showToast('Tu carrito ha sido vaciado.');
  };

  const handleIrAPagar = () => {
    if (items.length === 0) return;
    if (cuando === 'Programar para más tarde') {
      if (!fechaSeleccionada || !horaSeleccionada) {
        showToast('Selecciona la fecha y la hora para tu pedido programado.', 'err');
        return;
      }
      if (fechaSeleccionada < hoyStr || fechaSeleccionada > fechaMaximaStr()) {
        showToast('La fecha debe estar entre hoy y los próximos 7 días.', 'err');
        return;
      }
      if (rangoHorario && (horaSeleccionada < rangoHorario.min || horaSeleccionada > rangoHorario.max)) {
        showToast(`La hora debe estar entre ${rangoHorario.min} y ${rangoHorario.max}.`, 'err');
        return;
      }
    }
    close();
    navigate('/checkout');
  };

  return (
    <>
      <div className={`cart-panel ${isOpen ? 'active' : ''}`} id="cartPanel" style={{ visibility: isOpen ? 'visible' : 'hidden' }}>
        <div className="cart-header-title">
          <span>MI CARRITO</span>
          <button className="close-cart" onClick={close} aria-label="Cerrar carrito" />
        </div>

        <div className="cart-entrega-toggle">
          {TIPOS_ENTREGA.map((t) => (
          <button
            key={t}
            type="button"
            className={tipoEntrega === t ? 'active' : ''}
            onClick={() => setTipoEntrega(t)}
          >
            {t === 'En restaurante' ? 'En el local' : t}
          </button>
        ))}
        </div>

        <div className="cart-cuando-row">
          <span className="cart-cuando-label">Cuándo:</span>
          <SelectBuscable
            value={cuando}
            onChange={(valor) => setCuando(String(valor) as typeof cuando)}
            opciones={CUANDO_OPCIONES.map((c) => ({ value: c, label: c }))}
            placeholder="Cuándo"
            clase="cart-cuando-select"
          />
        </div>
        {cuando === 'Programar para más tarde' && (
          <div className="cart-fecha-row">
            <AdminDatePicker
              label="Fecha del pedido"
              value={fechaSeleccionada}
              min={hoyStr}
              max={fechaMaximaStr()}
              style={{ width: '100%' }}
              onChange={(fecha) => { setFechaSeleccionada(fecha); setHoraSeleccionada(''); }}
            />
            {fechaSeleccionada && rangoHorario && (
              <>
                <input
                  type="time"
                  aria-label="Hora del pedido"
                  value={horaSeleccionada}
                  min={rangoHorario.min}
                  max={rangoHorario.max}
                  onChange={(e) => setHoraSeleccionada(e.target.value)}
                />
                <p className="cart-hora-hint">Horario disponible ese día: {rangoHorario.min} – {rangoHorario.max}</p>
               
              </>
            )}
          </div>
        )}

        <div className="cart-items" id="cartItems">
          {items.length === 0 ? (
            <div className="empty-cart" id="emptyCart">
              <svg viewBox="0 0 24 24" width={80} height={80} style={{ stroke: '#ccc', fill: 'none', marginBottom: 15 }}>
                <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <path d="M16 10a4 4 0 01-8 0" />
              </svg>
              <p>Tu carrito está vacío</p>
            </div>
          ) : (
            <div className="cart-item-list">
                            {items.map((it) => (
                <div key={it.uid ?? String(it.id)} className="cart-item-row">
                  <div className="cart-item-top">
                    {it.imagen && <img src={it.imagen} alt={it.nombre} className="cart-item-img" />}
                    <div className="cart-item-info">
                      <div className="cart-item-name">{it.nombre}</div>
                      {it.descripcion && <div className="cart-item-desc">{it.descripcion}</div>}
                      {it.sin && it.sin.length > 0 && (
                        <div className="cart-item-desc">Sin: {it.sin.join(', ')}</div>
                      )}
                      {it.nota && <div className="cart-item-desc">Nota: {it.nota}</div>}
                    </div>
                    <div className="cart-item-price">${(it.precio * it.cantidad).toLocaleString('es-CO')}</div>
                  </div>
                  <div className="cart-item-actions">
                    <Boton variante="eliminar" type="button" className="link-action link-eliminar" onClick={() => quitar(it.uid ?? it.id)}>Eliminar</Boton>
                    <div className="cart-item-edit">
                      <span className="link-action link-editar">Editar</span>
                      <div className="qty-stepper">
                        <button type="button" aria-label={`Quitar una unidad de ${it.nombre}`} onClick={() => actualizarCantidad(it.uid ?? it.id, it.cantidad - 1)}><Minus size={14} aria-hidden="true" /></button>
                        <span>{it.cantidad}</span>
                        <button type="button" aria-label={`Agregar una unidad de ${it.nombre}`} onClick={() => actualizarCantidad(it.uid ?? it.id, it.cantidad + 1)}><Plus size={14} aria-hidden="true" /></button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              <Boton variante="eliminar" type="button" className="btn-vaciar-pill" onClick={handleVaciar}>Vaciar carrito</Boton>
            </div>
          )}
        </div>
        <div className="cart-footer">
          <div className="cart-breakdown">
            <div className="cart-breakdown-row"><span>Subtotal:</span><span>${subtotal.toLocaleString('es-CO', { maximumFractionDigits: 0 })}</span></div>
            <div className="cart-breakdown-row"><span>Descuentos:</span><span className="cart-descuento">-${descuentos.toLocaleString('es-CO')}</span></div>
            <div className="cart-breakdown-row"><span>Impuestos:</span><span>${impuestos.toLocaleString('es-CO', { maximumFractionDigits: 0 })}</span></div>
            <div className="cart-breakdown-row cart-breakdown-total"><span>Total a pagar:</span><span id="cartTotal">${total.toLocaleString('es-CO')}</span></div>
          </div>

          <label className="cart-confirm-row">
            <input type="checkbox" checked={confirmado} onChange={(e) => cambiarConfirmado(e.target.checked)} />
            <span>
              Confirmo que quiero hacer mi pedido: <strong>{tipoEntrega}</strong>
            </span>
          </label>

          <button
            className="btn-ir-pagar"
            disabled={items.length === 0 || !confirmado}
            onClick={handleIrAPagar}
          ><CreditCardIcon size={16} className="btn-ico" aria-hidden="true" />
            <span>Ir a pagar</span>
            <span>${total.toLocaleString('es-CO')}</span>
          </button>
        </div>
      </div>

      <FacturaModal isOpen={showFactura} onClose={() => setShowFactura(false)} />
    </>
  );
}
