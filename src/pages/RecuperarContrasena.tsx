import { useEffect, useRef, useState, type FormEvent } from 'react';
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
import CaptchaLocal, { type CaptchaLocalRef } from '../components/CaptchaLocal';

function segundosRestantesBloqueo(): number {
  const hasta = Number(sessionStorage.getItem('bloqueo_correo_hasta') ?? '0');
  if (!hasta) return 0;
  return Math.max(0, Math.ceil((hasta - Date.now()) / 1000));
}

export default function RecuperarContrasena() {
  const [correo, setCorreo] = useState(() => sessionStorage.getItem('correo_recuperacion') ?? '');
  const [loading, setLoading] = useState(false);
  const captchaRef = useRef<CaptchaLocalRef>(null);
  const [captcha, setCaptcha] = useState({ id: '', respuesta: '' });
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
    if (!emailLimpio) {
      showToast('Por favor ingresa un correo válido.', true);
      return;
    }
    if (!captcha.respuesta) {
      showToast('Confirma que no eres un robot para continuar.', true);
      return;
    }
    setLoading(true);
    try {
      await apiClient.post('/recuperar-contrasena', { email: emailLimpio, correo: emailLimpio, captcha_id: captcha.id });
      sessionStorage.setItem('correo_recuperacion', emailLimpio);
      navigate('/verificar-codigo');
    } catch (err) {
      captchaRef.current?.recargar();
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
          <form onSubmit={handleSubmit}>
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
                className="input"
                placeholder="Correo electrónico (obligatorio)"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                maxLength={150}
                required
                disabled={bloqueado}
              />
            </div>

            <CaptchaLocal ref={captchaRef} onChange={(id, respuesta) => setCaptcha({ id, respuesta })} />

            <button type="submit" className="btn-primario" disabled={loading || bloqueado || !captcha.respuesta}><SendIcon size={16} className="btn-ico" aria-hidden="true" />
              {bloqueado ? `ESPERA ${bloqueo}s` : loading ? 'ENVIANDO…' : 'Enviar código de recuperación'}
            </button>

            <div className="rec-metodos" aria-labelledby="rec-metodos-titulo">
              <h3 id="rec-metodos-titulo">Métodos de recuperación</h3>

              <div className="rec-metodo rec-metodo-online">
                <div className="rec-metodo-cabecera">
                  <span className="rec-metodo-icono" aria-hidden="true">✉️</span>
                  <strong>En línea (necesitas internet)</strong>
                  <span className="rec-metodo-etiqueta">Método activo</span>
                </div>
                <p>
                  Te enviamos un <strong>código de 6 dígitos</strong> al correo
                  electrónico registrado en tu cuenta. El código vence en 30
                  minutos y admite máximo 3 intentos.
                </p>
                <ul>
                  <li>Correo electrónico registrado: método principal y disponible.</li>
                  <li>Correo alternativo o mensaje de texto (SMS): se habilitan desde soporte si no tienes acceso a tu correo principal.</li>
                  <li>Si el código no llega, revisa la carpeta de correo no deseado y espera el tiempo indicado para solicitar otro.</li>
                </ul>
              </div>

              <div className="rec-metodo rec-metodo-offline">
                <div className="rec-metodo-cabecera">
                  <span className="rec-metodo-icono" aria-hidden="true">🤝</span>
                  <strong>Sin conexión o sin acceso al correo</strong>
                  <span className="rec-metodo-etiqueta rec-metodo-etiqueta-offline">Alternativa</span>
                </div>
                <p>
                  Si no tienes internet o perdiste el acceso a tu correo,
                  comunícate con nosotros. Te verificaremos por un canal seguro.
                </p>
                <ul>
                  <li><strong>Preguntas de seguridad:</strong> validación de datos personales registrados (documento, teléfono y nombre).</li>
                  <li><strong>Código temporal:</strong> el equipo de soporte genera uno y te lo entrega por el canal acordado.</li>
                  <li><strong>Restablecimiento por administrador:</strong> el administrador puede asignarte una contraseña provisional desde el módulo Usuarios.</li>
                  <li><strong>Datos de soporte:</strong> WhatsApp, correo electrónico y el formulario de Contáctanos.</li>
                </ul>
                <div className="rec-metodo-enlaces">
                  <a
                    href="https://wa.link/h48kng"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp 311 538 7534
                  </a>
                  <a href="mailto:burguersoft@gmail.com">burguersoft@gmail.com</a>
                  <Link to="/contactanos">Ir a Contáctanos</Link>
                </div>
              </div>
            </div>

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