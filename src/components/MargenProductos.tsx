import { useEffect, useState } from 'react';
import apiClient from '../api/client';
import { ChevronsUpDown as ChevronsUpDownIcon } from 'lucide-react';

interface ProductoMargen {
  id: number;
  nombre: string;
  precio: number;
  costo: number;
  ganancia: number;
  margen: number | null;
  en_alerta: boolean;
  precio_sugerido: number | null;
}

interface Respuesta {
  margen_minimo: number;
  productos: ProductoMargen[];
}

const moneda = (n: number) => `$${Math.round(n).toLocaleString('es-CO')}`;

export default function MargenProductos() {
  const [datos, setDatos] = useState<Respuesta | null>(null);
  const [verTodos, setVerTodos] = useState(false);

  useEffect(() => {
    let vivo = true;
    apiClient
      .get<Respuesta>('/reportes/margen')
      .then(({ data }) => {
        if (vivo) setDatos(data);
      })
      .catch(() => {
    
      });
    return () => {
      vivo = false;
    };
  }, []);

  if (!datos) return null;

  const conCosto = datos.productos.filter((p) => p.margen !== null);
  const sinCosto = datos.productos.length - conCosto.length;
  const enAlerta = conCosto.filter((p) => p.en_alerta).length;
  const filas = verTodos ? conCosto : conCosto.slice(0, 8);

  return (
    <div
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--r-lg)',
        padding: 20,
        marginBottom: 24,
      }}
    >
      <h3 style={{ margin: 0, fontSize: 18 }}>Costo y margen por producto</h3>
      <p style={{ fontSize: 13, color: 'var(--text-400)', margin: '4px 0 14px' }}>
        Según la composición del producto y el último precio de compra de cada insumo. Margen mínimo: {datos.margen_minimo}%.
        {enAlerta > 0 && (
          <strong style={{ color: 'var(--danger)' }}>
            {' '}
            {enAlerta} {enAlerta === 1 ? 'producto está' : 'productos están'} por debajo.
          </strong>
        )}
      </p>

      {conCosto.length === 0 ? (
        <p style={{ color: 'var(--text-400)' }}>Aún no hay costos calculados para los productos.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--text-400)', fontSize: 12 }}>
                <th style={{ padding: '6px 8px' }}>Producto</th>
                <th style={{ padding: '6px 8px' }}>Precio</th>
                <th style={{ padding: '6px 8px' }}>Costo</th>
                <th style={{ padding: '6px 8px' }}>Ganancia</th>
                <th style={{ padding: '6px 8px' }}>Margen</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((p) => (
                <tr key={p.id} style={{ borderTop: '1px solid var(--border)' }}>
                  <td style={{ padding: '8px' }}>{p.nombre}</td>
                  <td style={{ padding: '8px' }}>{moneda(p.precio)}</td>
                  <td style={{ padding: '8px' }}>{moneda(p.costo)}</td>
                  <td style={{ padding: '8px' }}>{moneda(p.ganancia)}</td>
                  <td style={{ padding: '8px' }}>
                    <span
                      style={{
                        fontWeight: 700,
                        color: p.en_alerta ? 'var(--danger)' : '#1e8e4e',
                      }}
                    >
                      {p.margen}%
                    </span>
                    {p.en_alerta && p.precio_sugerido && (
                      <div style={{ fontSize: 11, color: 'var(--text-400)' }}>
                        Sugerido: {moneda(p.precio_sugerido)}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, fontSize: 13 }}>
        {conCosto.length > 8 ? (
          <button type="button" className="mn-btn-cancel" onClick={() => setVerTodos((v) => !v)}><ChevronsUpDownIcon size={16} className="btn-ico" aria-hidden="true" />
            {verTodos ? 'Ver menos' : `Ver todos (${conCosto.length})`}
          </button>
        ) : (
          <span />
        )}
        {sinCosto > 0 && (
          <span style={{ color: 'var(--text-400)' }}>
            {sinCosto} {sinCosto === 1 ? 'producto' : 'productos'} sin costo calculado
          </span>
        )}
      </div>
    </div>
  );
}