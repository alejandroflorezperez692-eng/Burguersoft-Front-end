import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import apiClient from '../api/client';
import { useEscape } from '../hooks/useEscape';
import { mensajeError } from '../utils/errores';
import { comprimirImagen } from '../utils/comprimirImagen';
import AdminLoading from './AdminLoading';
import Boton from './Boton';
import { Upload as UploadIcon } from 'lucide-react';
import '../styles/comprobante-modal.css';

export interface ComprobanteVenta {
  venta_id: number;
  tiene_comprobante?: boolean;
  comprobante_estado?: string | null;
  comprobante_motivo?: string | null;
  comprobante_datos?: Record<string, unknown> | null;
  comprobante_valor?: number | null;
  comprobante_coincide?: boolean | null;
  comprobante_subido_en?: string | null;
}

interface ComprobanteModalProps {
  ventaId: number;
  numero?: number;
  onClose: () => void;
  onSubido: (venta?: ComprobanteVenta) => void;
}

export default function ComprobanteModal({
  ventaId,
  numero,
  onClose,
  onSubido,
}: ComprobanteModalProps) {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEscape([[!enviando, onClose]]);

  useEffect(() => {
    if (!archivo) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(archivo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [archivo]);

  const elegir = async (file: File | null) => {
    setError(null);
    if (!file) {
      setArchivo(null);
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('El comprobante debe ser una imagen JPG, PNG o WEBP.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('El comprobante no puede superar los 8 MB.');
      return;
    }
    const comprimido = await comprimirImagen(file);
    setArchivo(comprimido);
  };

  const enviar = async (archivoAEnviar: File | null = archivo) => {
    if (!archivoAEnviar) {
      setError('Debes adjuntar la imagen del comprobante de pago.');
      return;
    }
    if (enviando) return;

    setEnviando(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('comprobante', archivoAEnviar);

      const { data } = await apiClient.post<{ venta?: ComprobanteVenta }>(
        `/ventas/${ventaId}/comprobante`,
        form,
        {
          headers: { 'Content-Type': undefined },
          timeout: 260000,
        },
      );

      onSubido(data?.venta);
      onClose();
    } catch (e: unknown) {
      setError(mensajeError(e, 'No se pudo subir el comprobante de pago'));
    } finally {
      setEnviando(false);
    }
  };

  return createPortal(
    <>
      {enviando && (
        <AdminLoading
          texto="Verificando comprobante"
          subtexto="La IA está revisando tu pago"
        />
      )}
      <div
        className="comprobante-modal-overlay"
        onClick={() => !enviando && onClose()}
      >
        <div
          className="comprobante-modal-box"
          role="dialog"
          aria-modal="true"
          aria-labelledby="comprobante-modal-titulo"
          onClick={(e) => e.stopPropagation()}
        >
          <h3 id="comprobante-modal-titulo">
            Subir comprobante de pago{numero ? ` · Pedido #${numero}` : ''}
          </h3>
          <p>
            Selecciona una imagen clara y luego pulsa «Subir comprobante». La IA verificará que sea
            un comprobante de pago real; si no lo es, no se aceptará.
          </p>

          <input
            id={`comprobante-${ventaId}`}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            style={{ display: 'none' }}
            onChange={(e) => {
              const input = e.target;
              const file = input.files?.[0] ?? null;
              void elegir(file);
              input.value = '';
            }}
          />

          {preview ? (
            <div className="comprobante-modal-preview">
              <img src={preview} alt="Vista previa del comprobante" />
              <div>
                <strong>{archivo?.name}</strong>
                <span>{((archivo?.size ?? 0) / 1024 / 1024).toFixed(2)} MB</span>
                <label htmlFor={`comprobante-${ventaId}`} className="comprobante-modal-cambiar">
                  Elegir otra imagen
                </label>
              </div>
            </div>
          ) : (
            <label htmlFor={`comprobante-${ventaId}`} className="comprobante-modal-adjuntar">
              <span>Adjuntar imagen del comprobante</span>
              <small>JPG, PNG o WEBP · máximo 8 MB</small>
            </label>
          )}

          {error && <div className="comprobante-modal-error">{error}</div>}

          <div className="comprobante-modal-actions">
            <Boton
              variante="cancelar"
              type="button"
              className="comprobante-modal-btn cancelar"
              onClick={onClose}
              disabled={enviando}
            >
              Cancelar
            </Boton>
            <button
              type="button"
              className="comprobante-modal-btn subir"
              onClick={() => void enviar(archivo)}
              disabled={enviando || !archivo}
            >
              <UploadIcon size={16} className="btn-ico" aria-hidden="true" />
              {enviando ? 'Verificando con IA…' : error ? 'Reintentar' : 'Subir comprobante'}
            </button>
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}
