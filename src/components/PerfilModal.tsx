import { startTransition, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from './Toast';
import apiClient from '../api/client';
import { normalizarRol } from '../utils/roles';
import { forzarCarga, soltarCarga } from '../utils/cargaGlobal';

import {
  formatearTelefono,
  maxLenDocumento,
  reglasPassword,
  tiposDoc,
  validarDatos,
  validarPassword,
} from '../utils/perfil';
import { mensajeError } from '../utils/errores';
import { limpiarDocumento } from '../utils/documentos';
import SelectOscuro from './SelectOscuro';
import usuarioPerfil from '../assets/img/usuario-perfil.png';
import Boton from './Boton';
import { CheckCircle2, KeyRound as KeyRoundIcon, Eye, EyeOff, XCircle } from 'lucide-react';


type Tab = 'datos' | 'pwd' | 'info';

export default function PerfilModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const esCliente = normalizarRol(user?.role) === 'cliente';
  const dirtyRef = useRef(false);
  const abiertoRef = useRef(false);
  const [tab, setTab] = useState<Tab>('datos');

  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [tdoc, setTdoc] = useState('');
  const [ndoc, setNdoc] = useState('');
  const [telefono, setTelefono] = useState('');
  const [correo] = useState(user?.email ?? '');

  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [mostrarActual, setMostrarActual] = useState(false);
  const [mostrarNueva, setMostrarNueva] = useState(false);
  const [mostrarConf, setMostrarConf] = useState(false);
  const [enviandoPwd, setEnviandoPwd] = useState(false);

  const marcarEditado = () => {
    dirtyRef.current = true;
  };

  useEffect(() => {
    if (!isOpen) {
      abiertoRef.current = false;
      return;
    }
    if (abiertoRef.current) return;
    abiertoRef.current = true;
    dirtyRef.current = false;
    setTab('datos');

    const partes = (user?.name ?? '').split(' ');
    setNombre(partes[0] ?? '');
    setApellido(partes.slice(1).join(' ') ?? '');

    apiClient.get('/me').then(({ data }) => {
      if (dirtyRef.current) return;

      const u = data?.usuario ?? data?.user ?? data;
      if (u) {
        if (u.nombre) setNombre(u.nombre);
        if (u.apellido) setApellido(u.apellido);
        if (u.Tdocumento) setTdoc(u.Tdocumento);
        if (u.Ndocumento) setNdoc(String(u.Ndocumento));
        if (u.telefono) setTelefono(String(u.telefono));
        if (u.correo && !correo) {/* */}
      }
    }).catch(() => {
      try {
        const raw = localStorage.getItem('perfil_extra');
        if (raw) {
          const j = JSON.parse(raw);
          if (j.Tdocumento) setTdoc(j.Tdocumento);
          if (j.Ndocumento) setNdoc(j.Ndocumento);
          if (j.telefono) setTelefono(j.telefono);
        }
      } catch { /* ignore */ }
    });
  }, [isOpen, user?.name, correo]);


  const maxLenDoc = maxLenDocumento(tdoc);

  const handleGuardarDatos = async (e: React.FormEvent) => {
    e.preventDefault();

    const err = validarDatos(
      { nombre, apellido, tdoc, ndoc, telefono },
      { validarNumeroDocumento: !esCliente },
    );
    if (err) { showToast(err, true); return; }
    const nombreCompleto = `${nombre.trim()} ${apellido.trim()}`.trim();
    try {
      await apiClient.put('/perfil', {
        nombre,
        apellido,
        Tdocumento: tdoc,
        ...(esCliente ? {} : { Ndocumento: ndoc }),
        telefono,
      });
      showToast('Datos actualizados correctamente.');

      updateUser({ name: nombreCompleto });
      localStorage.setItem(
        'perfil_extra',
        JSON.stringify({
          Tdocumento: tdoc,
          ...(esCliente ? {} : { Ndocumento: ndoc }),
          telefono,
        }),
      );
    } catch (err) {
      showToast(mensajeError(err, 'No se pudieron actualizar los datos. Intenta de nuevo.'), true);
    }
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actual) { showToast('La contraseña actual es obligatoria.', true); return; }
    const errPwd = validarPassword(nueva, actual);
    if (errPwd) { showToast(errPwd, true); return; }
    if (nueva !== confirmar) { showToast('Las contraseñas no coinciden.', true); return; }
    setEnviandoPwd(true);
    forzarCarga('Cambiando contraseña', 'Guardando tu nueva contraseña');
    try {
      await apiClient.post('/perfil/password', { actual, nueva, confirmar });
      await new Promise((r) => setTimeout(r, 400));
      // Sin recargar la página: se cierra la sesión y se navega al login en la misma transición.
      startTransition(() => {
        logout();
        navigate('/login', { replace: true, state: { toast: 'password_ok' } });
      });
    } catch (err) {
      const msg = mensajeError(err, 'No se pudo actualizar la contraseña');

      if (msg.toLowerCase().includes('actual') || msg.toLowerCase().includes('incorrecta')) {
        showToast('La contraseña actual es incorrecta.', true);
      } else {
        showToast(msg, true);
      }
      setEnviandoPwd(false);
      soltarCarga();
    }
  };


  const reglas = reglasPassword(nueva);
  const fuerza = Object.values(reglas).filter(Boolean).length;

  if (!isOpen) return null;

  return (
    <>
      <div className="mp-overlay mp-show" onClick={onClose} />
      <div className="mp-panel mp-show" role="dialog" aria-modal="true" aria-label="Mi perfil">
        <div className="mp-head">
          <div className="mp-head-left">
            <div className="mp-ava">
              <img
                src={usuarioPerfil}
                alt=""
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            </div>
            <div>
              <div className="mp-title">{[nombre, apellido].filter(Boolean).join(' ') || user?.name || 'Usuario'}</div>
              <div className="mp-sub">{correo}</div>
            </div>
          </div>
          <button className="mp-close" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>

        <div className="mp-body">

          <div className="mp-tabs-container">
            <button type="button" className={`mp-tab ${tab === 'datos' ? 'mp-tab-active' : ''}`} data-tooltip="Mis datos" onClick={() => { setTab('datos'); }}>
              <span className="mp-tab-icon" aria-hidden="true">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
                  <circle cx="8.5" cy="11" r="2" />
                  <path d="M5.5 16.5a3.5 3.5 0 0 1 6 0" />
                  <path d="M14 9.5h4M14 13h4" />
                </svg>
              </span><span className="mp-tab-label">Mis datos</span>
            </button>
            <button type="button" className={`mp-tab ${tab === 'pwd' ? 'mp-tab-active' : ''}`} data-tooltip="Contraseña" onClick={() => { setTab('pwd'); }}>
              <span className="mp-tab-icon" aria-hidden="true">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="8" cy="14" r="4.5" />
                  <path d="M11.5 10.5 20 3.5" />
                  <path d="M16 7.5l2.5 2.5M13.5 10l2 2" />
                </svg>
              </span><span className="mp-tab-label">Contraseña</span>
            </button>
            <button type="button" className={`mp-tab ${tab === 'info' ? 'mp-tab-active' : ''}`} data-tooltip="Cuenta" onClick={() => { setTab('info'); }}>
              <span className="mp-tab-icon" aria-hidden="true">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3Z" />
                  <path d="M9 12l2 2 4-4.5" />
                </svg>
              </span><span className="mp-tab-label">Cuenta</span>
            </button>
          </div>

          {tab === 'datos' && (
            <form onSubmit={handleGuardarDatos} noValidate>
              <div className="mp-grid">
                <div className="mp-field">
                  <label className="mp-label" htmlFor="mp-nombre">Nombre <span className="mp-req">*</span></label>
                  <input
                    id="mp-nombre"
                    type="text"
                    value={nombre}
                    onChange={(e) => {
                      marcarEditado();
                      const v = e.target.value.replace(/[^a-zA-ZÁÉÍÓÚÑáéíóúñ\s]/g, '');
                      setNombre(v.charAt(0).toUpperCase() + v.slice(1));
                    }}
                    placeholder="Tu nombre"
                    required
                    minLength={2}
                    maxLength={20}
                  />
                </div>
                <div className="mp-field">
                  <label className="mp-label" htmlFor="mp-apellido">Apellido <span className="mp-req">*</span></label>
                  <input
                    id="mp-apellido"
                    type="text"
                    value={apellido}
                    onChange={(e) => {
                      marcarEditado();
                      const v = e.target.value.replace(/[^a-zA-ZÁÉÍÓÚÑáéíóúñ\s]/g, '');
                      setApellido(v.charAt(0).toUpperCase() + v.slice(1));
                    }}
                    placeholder="Tu apellido"
                    required
                    minLength={2}
                    maxLength={20}
                  />
                </div>
                <div className="mp-field">
                  <label className="mp-label" htmlFor="mp-tdoc">Tipo de documento <span className="mp-req">*</span></label>
                  <div className="mp-select-wrap">
                    <SelectOscuro id="mp-tdoc" value={tdoc} onChange={(e) => { marcarEditado(); setTdoc(e.target.value); }} required>
                      <option value="">Seleccione...</option>
                      {tiposDoc.map((t) => <option key={t} value={t}>{t}</option>)}
                    </SelectOscuro>
                  </div>
                </div>
                <div className="mp-field">
                  <label className="mp-label" htmlFor="mp-ndoc">Número de documento <span className="mp-req">*</span></label>
                  <input
                    id="mp-ndoc"
                    type="text"
                    value={ndoc}
                    onChange={(e) => {
                      marcarEditado();
                      setNdoc(limpiarDocumento(tdoc, e.target.value));
                    }}
                    placeholder="Número de documento"
                    maxLength={maxLenDoc}
                    required={!esCliente}
                    disabled
                    readOnly
                  />
                  <span className="mp-hint">El número de documento no se puede cambiar.</span>
                </div>
                <div className="mp-field mp-full">
                  <label className="mp-label" htmlFor="mp-telefono">Teléfono <span className="mp-req">*</span></label>
                  <input id="mp-telefono" type="tel" value={telefono} onChange={(e) => {
                    marcarEditado();
                    let v = e.target.value.replace(/[^0-9]/g, '');
                    if (v.length > 0 && v[0] !== '3') v = '3' + v.slice(1);
                    if (v.length > 10) v = v.slice(0, 10);
                    setTelefono(v);
                  }} placeholder="3001234567" maxLength={10} minLength={10} pattern="3[0-9]{9}" title="10 dígitos, debe iniciar por 3" required />

                </div>
                <div className="mp-field mp-full">
                  <label className="mp-label" htmlFor="mp-correo">Correo electrónico</label>
                  <input id="mp-correo" type="email" value={correo} disabled />
                  <span className="mp-hint">El correo no se puede cambiar.</span>
                </div>
              </div>
              <div className="mp-actions">
                <Boton variante="cancelar" type="button" className="mp-btn-cancel" onClick={onClose}>Cancelar</Boton>
                <Boton variante="guardar" type="submit" className="mp-btn-save">Guardar cambios</Boton>
              </div>
            </form>
          )}

          {tab === 'pwd' && (
            <form onSubmit={handlePassword} noValidate>
              <div className="mp-grid">
                <div className="mp-field mp-full">
                  <label className="mp-label" htmlFor="mp-pw-actual">Contraseña actual <span className="mp-req">*</span></label>
                  <div className="mp-pw">
                    <input id="mp-pw-actual" type={mostrarActual ? 'text' : 'password'} value={actual} onChange={(e) => setActual(e.target.value)} placeholder="••••••••" required maxLength={64} />
                    <button type="button" className="mp-pw-toggle" data-tooltip={mostrarActual ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-label={mostrarActual ? 'Ocultar contraseña' : 'Mostrar contraseña'} title={mostrarActual ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setMostrarActual((v) => !v)}>{mostrarActual ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                  </div>
                </div>
                <div className="mp-field mp-full">
                  <label className="mp-label" htmlFor="mp-pw-nueva">Nueva contraseña <span className="mp-req">*</span></label>
                  <div className="mp-pw">
                    <input id="mp-pw-nueva" type={mostrarNueva ? 'text' : 'password'} value={nueva} onChange={(e) => setNueva(e.target.value)} placeholder="Mínimo 8 caracteres" required minLength={8} maxLength={64} pattern="^(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$" title="Mínimo 8 caracteres, una mayúscula, un número y un símbolo" />
                    <button type="button" className="mp-pw-toggle" data-tooltip={mostrarNueva ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-label={mostrarNueva ? 'Ocultar contraseña' : 'Mostrar contraseña'} title={mostrarNueva ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setMostrarNueva((v) => !v)}>{mostrarNueva ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                  </div>
                  <div className={`barra-contrasena ${fuerza <= 1 ? 'rojo' : fuerza === 2 ? 'amarillo' : 'verde'}`} style={{ marginTop: 10 }}>
                    <span className="barra-contrasena-fill" style={{ width: `${(fuerza / 4) * 100}%` }} />
                  </div>
                  <ul className="requisitos" style={{ marginTop: 10 }}>
                    <li className={`requisito${reglas.longitud ? ' cumple' : ''}`}><span aria-hidden="true" style={{ color: reglas.longitud ? '#1e8e3e' : '#c8382a' }}>{reglas.longitud ? <CheckCircle2 size={16} /> : <XCircle size={16} />}</span> Mínimo 8 caracteres</li>
                    <li className={`requisito${reglas.mayuscula ? ' cumple' : ''}`}><span aria-hidden="true" style={{ color: reglas.mayuscula ? '#1e8e3e' : '#c8382a' }}>{reglas.mayuscula ? <CheckCircle2 size={16} /> : <XCircle size={16} />}</span> Al menos una mayúscula</li>
                    <li className={`requisito${reglas.numero ? ' cumple' : ''}`}><span aria-hidden="true" style={{ color: reglas.numero ? '#1e8e3e' : '#c8382a' }}>{reglas.numero ? <CheckCircle2 size={16} /> : <XCircle size={16} />}</span> Al menos un número</li>
                    <li className={`requisito${reglas.especial ? ' cumple' : ''}`}><span aria-hidden="true" style={{ color: reglas.especial ? '#1e8e3e' : '#c8382a' }}>{reglas.especial ? <CheckCircle2 size={16} /> : <XCircle size={16} />}</span> Al menos un símbolo (@, #, $, etc.)</li>
                  </ul>
                </div>
                <div className="mp-field mp-full">
                  <label className="mp-label" htmlFor="mp-pw-confirmar">Confirmar nueva contraseña <span className="mp-req">*</span></label>
                  <div className="mp-pw">
                    <input id="mp-pw-confirmar" type={mostrarConf ? 'text' : 'password'} value={confirmar} onChange={(e) => setConfirmar(e.target.value)} placeholder="Repite la contraseña" required minLength={8} maxLength={64} pattern="^(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$" title="Mínimo 8 caracteres, una mayúscula, un número y un símbolo" />
                    <button type="button" className="mp-pw-toggle" data-tooltip={mostrarConf ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-label={mostrarConf ? 'Ocultar contraseña' : 'Mostrar contraseña'} title={mostrarConf ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setMostrarConf((v) => !v)}>{mostrarConf ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                  </div>
                  {confirmar && confirmar !== nueva && <p className="pwd-nomatch" style={{ fontSize: 12, marginTop: 5 }}>Las contraseñas no coinciden.</p>}
                  {confirmar && confirmar === nueva && nueva && <p className="pwd-match" style={{ fontSize: 12, marginTop: 5 }}>✓ Coinciden</p>}
                </div>
              </div>
              <div className="mp-actions">
                <button
                  type="button"
                  className="mp-btn-cancel"
                  onClick={() => {
                    setActual('');
                    setNueva('');
                    setConfirmar('');
                  }}
                >
                  Cancelar
                </button>
                <button type="submit" className="mp-btn-save" disabled={enviandoPwd}>
                  <KeyRoundIcon size={16} className="btn-ico" aria-hidden="true" />
                  {enviandoPwd ? 'Actualizando...' : 'Actualizar contraseña'}
                </button>
              </div>
            </form>
          )}

          {tab === 'info' && (
            <>
              <div className="mp-info-list">
                <div className="mp-info-row"><span className="mp-info-lbl">Correo</span><span>{correo || '—'}</span></div>
                <div className="mp-info-row"><span className="mp-info-lbl">Tipo de documento</span><span>{tdoc || '—'}</span></div>
                <div className="mp-info-row"><span className="mp-info-lbl">N.º documento</span><span>{ndoc || '—'}</span></div>
                <div className="mp-info-row"><span className="mp-info-lbl">Teléfono</span><span>{telefono ? formatearTelefono(telefono) : '—'}</span></div>
                <div className="mp-info-row"><span className="mp-info-lbl">Estado</span><span className="mp-badge-ok">✓ Activo</span></div>
              </div>
              <div className="mp-actions" style={{ marginTop: 16 }}>
                <Boton variante="volver" type="button" className="mp-btn-save" style={{ flex: 1 }} onClick={onClose}>Cerrar</Boton>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}