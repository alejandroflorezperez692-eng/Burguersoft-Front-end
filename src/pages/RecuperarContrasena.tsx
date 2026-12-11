import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { isAxiosError } from 'axios';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { UserPlus as UserPlusIcon } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import apiClient from '../api/client';
import { useToast } from '../components/Toast';
import { mensajeError } from '../utils/errores';
import iconoBloqueo from '../assets/img/bloquear.png';
import AdminLoading from '../components/AdminLoading';
import { Send as SendIcon } from 'lucide-react';
import { esEmail } from '../utils/validacion';
import MensajeError from '../components/MensajeError';

function segundosRestantesBloqueo(): number {
  const hasta = Number(sessionStorage.getItem('bloqueo_correo_hasta') ?? '0');
  if (!hasta) return 0;
  return Math.max(0, Math.ceil((hasta - Date.now()) / 1000));
}

export default function RecuperarContrasena() {
  const [correo, setCorreo] = useState(() => sessionStorage.getItem('correo_recuperacion') ?? '');
  const [loading, setLoading] = useState(false);
  const [intentado, setIntentado] = useState(false);
  const errorCorreo = !correo.trim()
    ? 'El correo electrónico es obligatorio.'
    : !esEmail(correo.trim().toLowerCase())
      ? 'Escribe un correo electrónico válido (ej: nombre@dominio.com).'
      : '';
  const [bloqueo, setBloqueo] = useState(() => segundosRestantesBloqueo());
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const castigado = searchParams.get('castigo') === '1';

  useEffect(() => {
    setBloqueo(segundosRestantesBloqueo());
  }, [castigado]);

  useEffect(() => {
    if (bloqueo <= 0) return;
    const t = setInterval(() => {
      const rest = segundosRestantesBloqueo();
      setBloqueo(rest);
      if (rest <= 0) {
        sessionStorage.removeItem('bloqueo_correo_hasta');
        clearInterval(t);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [bloqueo]);

  const bloqueado = bloqueo > 0;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (bloqueado) return;
    const emailLimpio = correo.trim().toLowerCase();
    setIntentado(true);
    if (errorCorreo) {
      showToast(errorCorreo, true);
      return;
    }
    setLoading(true);
    try {
      await apiClient.post('/recuperar-contrasena', { email: emailLimpio, correo: emailLimpio });
      sessionStorage.setItem('correo_recuperacion', emailLimpio);
      navigate('/verificar-codigo');
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 429) {
        const data = err.response.data as { segundos?: number } | undefined;
        const seg = data?.segundos ?? 60;
        sessionStorage.setItem('bloqueo_correo_hasta', String(Date.now() + seg * 1000));
        setBloqueo(seg);
      }
      showToast(mensajeError(err, 'No se pudo enviar el código'), true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {createPortal(
        bloqueado && (
          <div className="error-bloqueo" role="alert" style={{ position: 'fixed', top: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 2147483647, maxWidth: 520, width: 'calc(100% - 24px)', textAlign: 'center', margin: 0 }}>
            {castigado ? (
              <>
                Pusiste 3 veces el código mal. Espera <span>{bloqueo}</span> segundo(s) para pedir otro.
              </>
            ) : (
              <>Debes esperar <span>{bloqueo}</span> segundo(s) antes de intentarlo de nuevo.</>
            )}
          </div>
        ),
        document.body
      )}
      <AuthLayout regresarA="/login">
        {loading && (
          <AdminLoading texto="Enviando código" subtexto="Revisando tu correo electrónico" />
        )}

        <div className="header-bar header-bar-recuperacion">¿TIENES PROBLEMAS?</div>
        <div className="card card-recuperacion">
          <form onSubmit={handleSubmit} noValidate>
            <div className="icono-card">
              <img src={iconoBloqueo} alt="Imagen Bloqueo" />
            </div>
            <p className="descripcion descripcion-recuperacion">
              Ingresa tu correo electrónico registrado para recibir el código de recuperación.
            </p>

            <div className="campo">
              <label htmlFor="rec-email">
                Correo electrónico<span className="required-marker">*</span>
              </label>
              <input
                id="rec-email"
                type="email"
                className={`input${intentado && errorCorreo ? ' campo-error' : ''}`}
                data-campo-invalido={intentado && errorCorreo ? 'true' : undefined}
                aria-invalid={intentado && !!errorCorreo}
                placeholder="Correo electrónico (obligatorio)"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                maxLength={150}
                required
                disabled={bloqueado}
              />
              {intentado && errorCorreo && <MensajeError>{errorCorreo}</MensajeError>}
            </div>

            <button type="submit" className="btn-primario" disabled={loading || bloqueado}><SendIcon size={16} className="btn-ico" aria-hidden="true" />
              {bloqueado ? `ESPERA ${bloqueo}s` : loading ? 'ENVIANDO…' : 'Enviar código de recuperación'}
            </button>

            <p className="descripcion-recuperacion">¿No puedes cambiar la contraseña?</p>
            <div className="separador-contenedor">
              <div className="linea" />
              <span className="circulo">Entonces...</span>
              <div className="linea" />
            </div>
            <Link to="/registro" className="btn-secundario">
              <UserPlusIcon size={16} className="btn-ico" aria-hidden="true" />Crear cuenta nueva
            </Link>
          </form>
        </div>
      </AuthLayout>
    </>
  );
}