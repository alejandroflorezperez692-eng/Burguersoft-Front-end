import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn as LogInIcon } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import { useAuth } from '../hooks/useAuth';
import { forzarCarga, soltarCarga } from '../utils/cargaGlobal';
import { IconoToast, useToast } from '../components/Toast';
import '../styles/social-login.css';
import { rutaInicio } from '../utils/roles';
import { mensajeError } from '../utils/errores';
import CaptchaLocal, { type CaptchaLocalRef } from '../components/CaptchaLocal';
import { isAxiosError } from 'axios';
import { esEmail } from '../utils/validacion';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [captcha, setCaptcha] = useState({ id: '', respuesta: '' });
  const [intentos, setIntentos] = useState(0);
  const [segundosRestantes, setSegundosRestantes] = useState(0);
  const captchaRef = useRef<CaptchaLocalRef>(null);

  const { login, isAuthenticated, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const tipoToast = (location.state as { toast?: string } | null)?.toast ?? '';

  const MENSAJE_AVISO: Record<string, string> = {
    password_ok: 'Contraseña cambiada correctamente. Inicia sesión con tu nueva contraseña.',
    logout_ok: 'Has cerrado sesión correctamente.',
    sesion_expirada: 'Tu sesión expiró. Inicia sesión de nuevo.',
    registro_ok: 'Tu cuenta fue creada. Un administrador debe activarla antes de que puedas iniciar sesión.',
  };

  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    const guardado = sessionStorage.getItem('aviso_login') ?? '';
    const clave = tipoToast || guardado;

    if (!clave) return;

    if (guardado) sessionStorage.removeItem('aviso_login');
    setAviso(MENSAJE_AVISO[clave] ?? null);
    // El estado de navegación sobrevive a F5: se borra para que el aviso no vuelva a salir al recargar.
    if (tipoToast) window.history.replaceState({ ...window.history.state, usr: null }, '');

    const t = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(t);
  }, [tipoToast]);

  useEffect(() => {
    if (segundosRestantes <= 0) return;
    const t = setTimeout(() => setSegundosRestantes((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [segundosRestantes]);

  if (isAuthenticated) {
    return <Navigate to={rutaInicio(user?.role)} replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (segundosRestantes > 0) return;

    const faltaCorreo = !email.trim();
    const faltaPassword = !password.trim();

    if (faltaCorreo || faltaPassword) {
      if (faltaCorreo && faltaPassword) {
        showToast('Ingresa tu correo o documento y tu contraseña.', true);
      } else if (faltaCorreo) {
        showToast('El campo correo o documento es obligatorio.', true);
      } else {
        showToast('El campo contraseña es obligatorio.', true);
      }
      return;
    }

    const identificador = email.trim();

    if (identificador.includes('@')) {
      if (!esEmail(identificador)) {
        showToast('Escribe un correo electrónico válido.', true);
        return;
      }
    } else if (!/^[A-Za-z0-9-]{4,20}$/.test(identificador)) {
      showToast('El documento debe tener entre 4 y 20 caracteres (letras o números).', true);
      return;
    }

    if (password.length > 64) {
      showToast('La contraseña no puede superar los 64 caracteres.', true);
      return;
    }

    if (!captcha.respuesta) {
      showToast('Resuelve la operación de verificación.', true);
      return;
    }

    setLoading(true);
    forzarCarga('Iniciando sesión', 'Verificando tus credenciales');

    try {
      await login(identificador, password, captcha.id, captcha.respuesta);
      const stored = sessionStorage.getItem('user');
      const rol = stored ? JSON.parse(stored).role : null;
      navigate(rutaInicio(rol), { replace: true, state: { toast: 'login_ok' } });
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 429) {
        const desdeCuerpo = Number(err.response.data?.segundos);
        const desdeHeader = Number(err.response.headers['retry-after']);
        const segundos = desdeCuerpo > 0 ? desdeCuerpo : desdeHeader > 0 ? desdeHeader : 60;
        setIntentos(0);
        setSegundosRestantes(segundos);
        showToast(`Demasiados intentos fallidos. Espera ${segundos} segundos para volver a intentarlo.`, true);
      } else if (isAxiosError(err) && err.response?.status === 401 && err.response.data?.intentos) {
        const n = Number(err.response.data.intentos);
        const max = Number(err.response.data.max) || 5;
        setIntentos(n);
        showToast(`Credenciales inválidas. Intento ${n} de ${max}.`, true);
      } else {
        showToast(mensajeError(err, 'No se pudo iniciar sesión'), true);
      }
      captchaRef.current?.recargar();
      setLoading(false);
      soltarCarga();
    }
  };

  const handleGoogleLogin = () => {
    window.location.href = 'http://127.0.0.1:8000/api/auth/google';
  };

  return (
    <AuthLayout regresarA="/">
      {aviso && (
        <div
          role="status"
          style={{
            position: 'fixed',
            top: 20,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            background: '#1e3b1e',
            color: '#7ddc82',
            border: '2.5px solid #2e7d32',
            padding: '16px 26px',
            borderRadius: 10,
            fontSize: 14,
            fontWeight: 600,
            zIndex: 99999,
            maxWidth: '90%',
            textAlign: 'center',
            boxShadow: '0 8px 20px rgba(0,0,0,.25)',
          }}
        >
          <IconoToast tipo="exito" />
          <span>{aviso}</span>
        </div>
      )}

      <div className="header-bar">INICIAR SESIÓN</div>

      <div className="card">
        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="email" className="auth-campo-label">
            CORREO <span className="required-marker">*</span>
          </label>
          <input
            type="text"
            id="email"
            className="input"
            placeholder="Correo o número de documento"
            aria-label="Correo o número de documento"
            autoComplete="username"
            maxLength={150}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label htmlFor="password" className="auth-campo-label">
            CONTRASEÑA<span className="required-marker">*</span>
          </label>
          <div className="campo-password">
            <input
              type={mostrarPassword ? 'text' : 'password'}
              id="password"
              className="input"
              placeholder="Ingresa tu contraseña"
              aria-label="Contraseña"
              autoComplete="current-password"
              maxLength={64}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="boton-mostrar-password"
              data-tooltip={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              onClick={() => setMostrarPassword((visible) => !visible)}
              aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              title={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {mostrarPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {segundosRestantes > 0 ? (
            <p role="alert" style={{ color: '#e53935', fontSize: 13, fontWeight: 600, margin: '8px 0' }}>
              Cuenta bloqueada. Podrás intentarlo de nuevo en {Math.floor(segundosRestantes / 60)}:{String(segundosRestantes % 60).padStart(2, '0')}
            </p>
          ) : intentos > 0 ? (
            <p role="alert" style={{ color: '#e53935', fontSize: 13, fontWeight: 600, margin: '8px 0' }}>
              Intentos fallidos: {intentos} de 5
            </p>
          ) : null}

          <CaptchaLocal
            ref={captchaRef}
            action="login"
            onChange={(id, respuesta) => setCaptcha({ id, respuesta })}
          />

          <button type="submit" className="btn-primario" disabled={loading || !captcha.respuesta || segundosRestantes > 0}>
            <LogInIcon size={16} className="btn-ico" aria-hidden="true" />
            {segundosRestantes > 0 ? `ESPERA ${segundosRestantes}s` : loading ? 'INGRESANDO…' : 'INICIAR SESIÓN'}
          </button>

          <Link to="/recuperar-contrasena" className="link">
            ¿Recuperar tu contraseña?
          </Link>

          <div className="separador-contenedor">
            <div className="linea" />
            <span className="circulo">o continúa con</span>
            <div className="linea" />
          </div>

          <div className="botones-sociales">
            <button
              type="button"
              className="btn-social btn-social-google"
              onClick={handleGoogleLogin}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.52 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.47c-.28 1.5-1.13 2.77-2.4 3.62v3h3.88c2.27-2.09 3.57-5.17 3.57-8.81Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.96-1.07 7.95-2.92l-3.88-3c-1.08.72-2.46 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.11C3.25 21.3 7.28 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.27a7.2 7.2 0 0 1 0-4.54V6.62H1.27a12 12 0 0 0 0 10.76l4-3.11Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.77c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0 7.28 0 3.25 2.7 1.27 6.62l4 3.11C6.22 6.88 8.87 4.77 12 4.77Z"
                />
              </svg>
              <span>Continuar con Google</span>
            </button>
          </div>

          <div className="separador-contenedor">
            <div className="linea" />
            <span className="circulo">o</span>
            <div className="linea" />
          </div>

          <div className="enlace-externo">
            ¿No tienes una cuenta?
            <Link to="/registro">Crear cuenta</Link>
          </div>

          <p className="auth-aviso-legal">
            Al iniciar sesión o continuar con Google aceptas los{' '}
            <Link to="/politica-legal" target="_blank" rel="noopener noreferrer" className="auth-legal-link">Términos, Datos Personales y Condiciones de Uso</Link>.
          </p>
        </form>
      </div>
    </AuthLayout>
  );
}