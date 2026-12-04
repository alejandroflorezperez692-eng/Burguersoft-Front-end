import { useEffect, useRef, useState, type FormEvent } from 'react';



import { CheckCircle2, Eye, EyeOff, XCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import apiClient from '../api/client';
import { useToast } from '../components/Toast';
import { useAuth } from '../hooks/useAuth';
import AdminLoading from '../components/AdminLoading';



import { mensajeError } from '../utils/errores';



import iconoBloqueo from '../assets/img/bloquear.png';
import { KeyRound as KeyRoundIcon } from 'lucide-react';

export default function RestablecerContrasena() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { logout } = useAuth();
  const correo = sessionStorage.getItem('correo_recuperacion') ?? '';
  const codigo = sessionStorage.getItem('codigo_verificado') ?? '';
  const cambioCompletado = useRef(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show1, setShow1] = useState(false);
  const [show2, setShow2] = useState(false);

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!cambioCompletado.current && (!correo || !codigo)) {
      navigate('/recuperar-contrasena', { replace: true });
    }
  }, [correo, codigo, navigate]);

  const reqs = [
    { id: 'longitud', texto: 'Mínimo 8 caracteres', ok: password.length >= 8 },
    { id: 'mayuscula', texto: 'Al menos una mayúscula', ok: /[A-Z]/.test(password) },
    { id: 'numero', texto: 'Al menos un número', ok: /\d/.test(password) },
    { id: 'especial', texto: 'Al menos un símbolo (@, #, $, etc.)', ok: /[^A-Za-z0-9\s]/.test(password) },
  ];
  const cumplidos = reqs.filter((r) => r.ok).length;
  const claseBarra = cumplidos === 4 ? 'verde' : cumplidos >= 2 ? 'amarillo' : 'rojo';
  const coinciden = confirm.length > 0 && password === confirm;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (cumplidos < 4) {
      showToast('Por favor, cumple con todos los requisitos de seguridad.', true);
      return;
    }
    if (password !== confirm) {
      showToast('Las contraseñas no coinciden.', true);
      return;
    }
    setLoading(true);
    const inicio = Date.now();
    try {
      await apiClient.post('/restablecer-contrasena', {
        email: correo,
        correo,
        codigo,
        password,
        password_confirmation: confirm,
      });
      cambioCompletado.current = true;
      sessionStorage.removeItem('correo_recuperacion');
      sessionStorage.removeItem('codigo_verificado');

      const resto = 1200 - (Date.now() - inicio);
      if (resto > 0) await new Promise((r) => setTimeout(r, resto));

      sessionStorage.setItem('aviso_login', 'password_ok');
      logout();
      navigate('/login', { replace: true, state: { toast: 'password_ok' } });
    } catch (err) {
      showToast(mensajeError(err, 'No se pudo cambiar la contraseña'), true);
      setLoading(false);
    }
  };

  return (
    <AuthLayout regresarA="/recuperar-contrasena">
      {loading && (
        <AdminLoading texto="Cambiando contraseña" subtexto="Guardando tu nueva contraseña" />
      )}
      <div className="header-bar">NUEVA CONTRASEÑA</div>
      <div className="card card-restablecer">
        <div className="icono-card">
          <img src={iconoBloqueo} alt="Candado" />
        </div>
        <p className="descripcion">Ingresa y confirma tu nueva contraseña.</p>
        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="password" className="auth-campo-label">NUEVA CONTRASEÑA<span className="required-marker">*</span></label>
          <div className="campo-password">
            <input
              type={show1 ? 'text' : 'password'}
              id="password"
              className="input"
              placeholder="Mínimo 8 caracteres"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              maxLength={64}
              pattern="^(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$"
              title="Mínimo 8 caracteres, una mayúscula, un número y un símbolo"
            />
            <button
              type="button"
              className="boton-mostrar-password"
              data-tooltip={show1 ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              onClick={() => setShow1((v) => !v)}
              aria-label={show1 ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              title={show1 ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {show1 ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          <div className={`barra-contrasena ${claseBarra}`} role="progressbar" aria-valuemin={0} aria-valuemax={4} aria-valuenow={cumplidos}>
            <span className="barra-contrasena-fill" style={{ width: `${(cumplidos / 4) * 100}%` }} />
          </div>
          <ul className="requisitos">
            {reqs.map((r) => (
              <li key={r.id} className={`requisito${r.ok ? ' cumple' : ''}`}>
                <span aria-hidden="true" style={{ color: r.ok ? '#1e8e3e' : '#c8382a' }}>
                  {r.ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                </span>
                {r.texto}
              </li>
            ))}
          </ul>

          <label htmlFor="confirmar-password" className="auth-campo-label" style={{ marginTop: 18 }}>CONFIRMAR CONTRASEÑA<span className="required-marker">*</span></label>
          <div className="campo-password">
            <input
              type={show2 ? 'text' : 'password'}
              id="confirmar-password"
              className="input"
              placeholder="Repite tu contraseña"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              minLength={8}
              maxLength={64}
              pattern="^(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$"
              title="Mínimo 8 caracteres, una mayúscula, un número y un símbolo"
              style={confirm ? { borderColor: coinciden ? '#1e8e3e' : '#c8382a' } : undefined}
            />
            <button
              type="button"
              className="boton-mostrar-password"
              data-tooltip={show2 ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              onClick={() => setShow2((v) => !v)}
              aria-label={show2 ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              title={show2 ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {show2 ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {confirm && (
            <p className="descripcion" style={{ color: coinciden ? '#1e8e3e' : '#c8382a', fontWeight: 700, marginBottom: 12 }}>
              {coinciden ? <CheckCircle2 size={16} aria-hidden="true" /> : <XCircle size={16} aria-hidden="true" />}
              {' '}{coinciden ? 'Las contraseñas coinciden' : 'Las contraseñas no coinciden'}
            </p>
          )}


          <button type="submit" className="btn-primario" disabled={loading}><KeyRoundIcon size={16} className="btn-ico" aria-hidden="true" />
            {loading ? 'GUARDANDO…' : 'Cambiar contraseña'}
          </button>
        </form>
      </div>
    </AuthLayout>
  );
}