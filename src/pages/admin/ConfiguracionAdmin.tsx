import { startTransition, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../components/Toast';
import apiClient from '../../api/client';
import HistorialPage from '../../components/HistorialModal';
import { CheckCircle2, Eye, EyeOff, XCircle } from 'lucide-react';
import { normalizarRol } from '../../utils/roles';
import { mensajeError } from '../../utils/errores';
import AdminLoading from '../../components/AdminLoading';
import { forzarCarga, soltarCarga } from '../../utils/cargaGlobal';
import usuarioPerfil from '../../assets/img/usuario-perfil.png';
import Boton from '../../components/Boton';
import SelectBuscable from '../../components/SelectBuscable';
import {
  maxLenDocumento,
  reglasPassword,
  tiposDoc,
  validarDatos,
  validarPassword,
} from '../../utils/perfil';
import { KeyRound as KeyRoundIcon, Save as SaveIcon } from 'lucide-react';

type UsuarioMe = {
  nombre?: string;
  apellido?: string;
  Tdocumento?: string;
  Ndocumento?: string | number;
  telefono?: string | number;
  correo?: string;
  email?: string;
};

export default function ConfiguracionAdmin() {
  const { user, updateUser, logout } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [tdoc, setTdoc] = useState('');
  const [ndoc, setNdoc] = useState('');
  const [telefono, setTelefono] = useState('');
  const [telefonoEditado, setTelefonoEditado] = useState(false);
  const [correo, setCorreo] = useState(user?.email ?? '');
  const [cargando, setCargando] = useState(true);
  const [verHistorial, setVerHistorial] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [pestana, setPestana] = useState<'info' | 'seg'>('info');

  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [mostrarActual, setMostrarActual] = useState(false);
  const [mostrarNueva, setMostrarNueva] = useState(false);
  const [mostrarConf, setMostrarConf] = useState(false);
  const [actualizandoPwd, setActualizandoPwd] = useState(false);
  useEffect(() => {
    setVerHistorial(false);
  }, [location.key]);

  useEffect(() => {
  setVerHistorial(false);
}, [location.state]);
  useEffect(() => {
    let cancelado = false;
    const partes = (user?.name ?? '').split(' ');
    setNombre(partes[0] ?? '');
    setApellido(partes.slice(1).join(' ') ?? '');

    apiClient
      .get('/me')
      .then(({ data }) => {
        if (cancelado) return;
        const u: UsuarioMe = data?.usuario ?? data?.user ?? data;
        if (!u) return;
        if (u.nombre) setNombre(u.nombre);
        if (u.apellido) setApellido(u.apellido);
        if (u.Tdocumento) setTdoc(u.Tdocumento);
        if (u.Ndocumento) setNdoc(String(u.Ndocumento));
        if (u.telefono) setTelefono(String(u.telefono));
        const mail = u.correo ?? u.email;
        if (mail) setCorreo(mail);
      })
      .catch(() => {
        if (cancelado) return;
        try {
          const raw = localStorage.getItem('perfil_extra');
          if (raw) {
            const j = JSON.parse(raw);
            if (j.Tdocumento) setTdoc(j.Tdocumento);
            if (j.Ndocumento) setNdoc(String(j.Ndocumento));
            if (j.telefono) setTelefono(String(j.telefono));
          }
        } catch {
          
        }
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [user?.name]);

  const handleInfo = async (e: React.FormEvent) => {
    e.preventDefault();

    const err = validarDatos({ nombre, apellido, tdoc, ndoc, telefono });
    if (err) {
      showToast(err, true);
      return;
    }
    setGuardando(true);
    try {
      await apiClient.put('/perfil', { nombre, apellido, Tdocumento: tdoc, Ndocumento: ndoc, telefono });
      showToast('Datos actualizados correctamente.');
      const nombreCompleto = `${nombre.trim()} ${apellido.trim()}`.trim();
      updateUser({ name: nombreCompleto });
      localStorage.setItem('perfil_extra', JSON.stringify({ Tdocumento: tdoc, Ndocumento: ndoc, telefono }));
    } catch (error: unknown) {
      showToast(mensajeError(error, 'No se pudieron guardar los cambios'), true);
    } finally {
      setGuardando(false);
    }
  };

  const handlePass = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!actual) {
      showToast('La contraseña actual es obligatoria.', true);
      return;
    }
    const errPwd = validarPassword(nueva, actual);
    if (errPwd) {
      showToast(errPwd, true);
      return;
    }
    if (nueva !== confirmar) {
      showToast('Las contraseñas no coinciden.', true);
      return;
    }
    setActualizandoPwd(true);
    forzarCarga('Cambiando contraseña', 'Guardando tu nueva contraseña');
    try {
      await apiClient.post('/perfil/password', { actual, nueva, confirmar });
      await new Promise((r) => setTimeout(r, 400));
      // Sin recargar la página: se cierra la sesión y se navega al login en la misma transición.
      startTransition(() => {
        logout();
        navigate('/login', { replace: true, state: { toast: 'password_ok' } });
      });
    } catch (error: unknown) {
      const msg = mensajeError(error, 'No se pudo actualizar la contraseña');
      if (msg.toLowerCase().includes('actual') || msg.toLowerCase().includes('incorrecta')) {
        showToast('La contraseña actual es incorrecta.', true);
      } else {
        showToast(msg, true);
      }
      setActualizandoPwd(false);
      soltarCarga();
    }
  };

  const reglas = reglasPassword(nueva);
  const fuerza = Object.values(reglas).filter(Boolean).length;
  const claseBarra = fuerza <= 1 ? 'rojo' : fuerza === 2 ? 'amarillo' : 'verde';

  if (verHistorial) {
    return <HistorialPage onVolver={() => setVerHistorial(false)} />;
  }

  return (
    <div className="page-inner">
      {cargando && <AdminLoading compact texto="Cargando configuración" subtexto="Revisando tus datos" />}
      <div className="page-header">
        <div>
          <h1>Configuración de cuenta</h1>
          <p className="subtitulo">Gestiona tu perfil y contraseña</p>
        </div>
      </div>

      <div className="grid-perfil">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{
          background: 'var(--surface)', borderRadius: 'var(--r-lg)', border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-sm)', padding: 28, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
        }}>
          <div style={{
            width: 80, height: 80, borderRadius: '50%', overflow: 'hidden', flexShrink: 0,
            border: '3px solid var(--brand)',
          }}>
            <img
              src={usuarioPerfil}
              alt=""
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          </div>
          <h3 style={{ fontFamily: 'var(--font-sans)', fontSize: 17, fontWeight: 700, color: 'var(--text-900)', margin: 0 }}>
            {user?.name ?? 'Administrador'}
          </h3>
          <p style={{ fontSize: 13, color: 'var(--text-400)', margin: 0 }}>{correo || user?.email || ''}</p>
          <span className="badge badge-info cfg-role-badge">{user?.role ?? 'Administrador'}</span>
        </div>
        {normalizarRol(user?.role) === 'admin' && (
          <Boton variante="historial"
            type="button"
            className="btn-primary"
            style={{ alignSelf: 'center', padding: '8px 20px', fontSize: 13 }}
            onClick={() => setVerHistorial(true)}
          >Historial</Boton>
        )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div role="tablist" style={{ display: 'flex', border: '1px solid var(--brand)' }}>
          <button type="button" onClick={() => setPestana('info')} style={{ flex: 1, padding: '10px 16px', border: 0, background: 'transparent', cursor: 'pointer', fontWeight: 700, fontSize: 14, color: pestana === 'info' ? 'var(--brand)' : 'var(--text-500)', borderBottom: pestana === 'info' ? '3px solid var(--brand)' : '3px solid transparent' }}>Información personal</button>
          <button type="button" onClick={() => setPestana('seg')} style={{ flex: 1, padding: '10px 16px', border: 0, background: 'transparent', cursor: 'pointer', fontWeight: 700, fontSize: 14, color: pestana === 'seg' ? 'var(--brand)' : 'var(--text-500)', borderBottom: pestana === 'seg' ? '3px solid var(--brand)' : '3px solid transparent' }}>Seguridad</button>
          </div>
          <form onSubmit={handleInfo} className="cfg-card" noValidate style={{ display: pestana === 'info' ? undefined : 'none' }}>
            <h3 className="cfg-titulo">Información personal</h3>

            <div className="grid-2col">
              <div className="form-group"> 
                <label htmlFor="admin-nombre">Nombre <span className="cfg-req">*</span></label>
                <input 
                  id="admin-nombre" 
                  type="text"
                  value={nombre}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^a-zA-ZÁÉÍÓÚÑáéíóúñ\s]/g, '');
                    setNombre(v.charAt(0).toUpperCase() + v.slice(1));
                  }}
                  placeholder="Tu nombre"
                  maxLength={40}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="admin-apellido">Apellido <span className="cfg-req">*</span></label>
                <input
                  id="admin-apellido"
                  type="text"
                  value={apellido}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^a-zA-ZÁÉÍÓÚÑáéíóúñ\s]/g, '');
                    setApellido(v.charAt(0).toUpperCase() + v.slice(1));
                  }}
                  placeholder="Tu apellido"
                  maxLength={40}
                  required
                />
              </div>
            </div>

            <div className="grid-2col">
              <div className="form-group">
                <SelectBuscable
                  clase="cfg-select-documento"
                  value={tdoc}
                  onChange={(valor) => setTdoc(String(valor))}
                  opciones={tiposDoc.map((tipo) => ({ value: tipo, label: tipo }))}
                  placeholder="Seleccione..."
                  label="Tipo de documento"
                  requerido
                />
              </div>
              <div className="form-group">
                <label htmlFor="admin-ndoc">Número de documento</label>
                <input
                  id="admin-ndoc"
                  type="text"
                  value={ndoc}
                  placeholder="Número de documento"
                  maxLength={maxLenDocumento(tdoc)}
                  disabled
                  required
                />
                <span className="cfg-hint cfg-documento-hint">El número de documento no se puede cambiar.</span>
              </div>
            </div>

            <div className="grid-2col">
              <div className="form-group">
                <label htmlFor="admin-telefono">Teléfono <span className="cfg-req">*</span></label>
                <input
                  id="admin-telefono"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  className={telefonoEditado ? 'telefono-editado' : ''}
                  value={telefono}
                  onFocus={() => setTelefonoEditado(false)}
                  onChange={(e) => {
                    let v = e.target.value.replace(/[^0-9]/g, '');
                    if (v.length > 0 && v[0] !== '3') v = '3' + v.slice(1);
                    if (v.length > 10) v = v.slice(0, 10);
                    setTelefono(v);
                    setTelefonoEditado(true);
                  }}
                  placeholder="3001234567"
                  maxLength={10}
                  minLength={10}
                  disabled={cargando}
                  required
                 pattern="3[0-9]{9}"/>
              </div>
              <div className="form-group">
                <label htmlFor="admin-correo">Correo electrónico</label>
                <input id="admin-correo" type="email" value={correo} disabled readOnly />
                <span className="cfg-hint">El correo no se puede cambiar.</span>
              </div>
            </div>

            <div className="modal-actions">
              <Boton variante="volver" type="button" onClick={() => navigate('/inicio')}>Volver</Boton>
              <button className="btn-save" type="submit" disabled={guardando || cargando}><SaveIcon size={16} className="btn-ico" aria-hidden="true" />
                {guardando ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          </form>

          <form onSubmit={handlePass} className="cfg-card" noValidate style={{ display: pestana === 'seg' ? undefined : 'none' }}>
            <h3 className="cfg-titulo">Seguridad</h3>

            <div className="form-group">
              <label htmlFor="admin-pass-actual">Contraseña actual <span className="cfg-req">*</span></label>
              <div className="cfg-pw">
                <input
                  id="admin-pass-actual"
                  type={mostrarActual ? 'text' : 'password'}
                  value={actual}
                  onChange={(e) => setActual(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                  maxLength={64}
                />
                <button
                  type="button"
                  className="cfg-pw-toggle"
                  onClick={() => setMostrarActual((v) => !v)}
                  data-tooltip={mostrarActual ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  aria-label={mostrarActual ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  title={mostrarActual ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {mostrarActual ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="admin-pass-nueva">Nueva contraseña <span className="cfg-req">*</span></label>
              <div className="cfg-pw">
                <input
                  id="admin-pass-nueva"
                  type={mostrarNueva ? 'text' : 'password'}
                  value={nueva}
                  onChange={(e) => setNueva(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={64}
                  pattern="^(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$"
                  title="Mínimo 8 caracteres, una mayúscula, un número y un símbolo"
                />
                <button
                  type="button"
                  className="cfg-pw-toggle"
                  onClick={() => setMostrarNueva((v) => !v)}
                  data-tooltip={mostrarNueva ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  aria-label={mostrarNueva ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  title={mostrarNueva ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {mostrarNueva ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              <div className={`cfg-barra ${claseBarra}`} role="progressbar" aria-label="Fortaleza de la contraseña">
                <span className="cfg-barra-fill" style={{ width: `${(fuerza / 4) * 100}%` }} />
              </div>

              <ul className="requisitos">
                <li className={`requisito${reglas.longitud ? ' cumple' : ''}`}>
                  <span aria-hidden="true" style={{ color: reglas.longitud ? '#1e8e3e' : '#c8382a' }}>
                    {reglas.longitud ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  </span>
                  Mínimo 8 caracteres
                </li>
                <li className={`requisito${reglas.mayuscula ? ' cumple' : ''}`}>
                  <span aria-hidden="true" style={{ color: reglas.mayuscula ? '#1e8e3e' : '#c8382a' }}>
                    {reglas.mayuscula ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  </span>
                  Al menos una mayúscula
                </li>
                <li className={`requisito${reglas.numero ? ' cumple' : ''}`}>
                  <span aria-hidden="true" style={{ color: reglas.numero ? '#1e8e3e' : '#c8382a' }}>
                    {reglas.numero ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  </span>
                  Al menos un número
                </li>
                <li className={`requisito${reglas.especial ? ' cumple' : ''}`}>
                  <span aria-hidden="true" style={{ color: reglas.especial ? '#1e8e3e' : '#c8382a' }}>
                    {reglas.especial ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  </span>
                  Al menos un símbolo (@, #, $, etc.)
                </li>
              </ul>
            </div>

            <div className="form-group">
              <label htmlFor="admin-pass-confirmar">Confirmar nueva contraseña <span className="cfg-req">*</span></label>
              <div className="cfg-pw">
                <input
                  id="admin-pass-confirmar"
                  type={mostrarConf ? 'text' : 'password'}
                  value={confirmar}
                  onChange={(e) => setConfirmar(e.target.value)}
                  placeholder="Repite la contraseña"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={64}
                  pattern="^(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$"
                  title="Mínimo 8 caracteres, una mayúscula, un número y un símbolo"
                />
                <button
                  type="button"
                  className="cfg-pw-toggle"
                  onClick={() => setMostrarConf((v) => !v)}
                  data-tooltip={mostrarConf ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  aria-label={mostrarConf ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  title={mostrarConf ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {mostrarConf ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {confirmar && confirmar !== nueva && <p className="pwd-nomatch" style={{ fontSize: 12, marginTop: 5 }}>Las contraseñas no coinciden.</p>}
              {confirmar && confirmar === nueva && nueva && <p className="pwd-match" style={{ fontSize: 12, marginTop: 5 }}>✓ Coinciden</p>}
            </div>

            <div className="modal-actions">
              <Boton
                variante="cancelar"
                type="button"
                onClick={() => {
                  setActual('');
                  setNueva('');
                  setConfirmar('');
                }}
              >
                Cancelar
              </Boton>
              <button className="btn-save" type="submit" disabled={actualizandoPwd}><KeyRoundIcon size={16} className="btn-ico" aria-hidden="true" />
                {actualizandoPwd ? 'Actualizando...' : 'Actualizar contraseña'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}