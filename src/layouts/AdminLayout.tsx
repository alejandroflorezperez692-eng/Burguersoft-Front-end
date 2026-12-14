import { useState, useEffect, useRef, startTransition } from 'react';
import { NavLink, Link, Outlet, useNavigate, useLocation } from 'react-router-dom';
import logoClaro from '../assets/img/icono1.png';
import logoOscuro from '../assets/img/icono1-oscuro.png';
import inventarioIcono from '../assets/img/inventario.svg';
import cierreInventarioIcono from '../assets/img/cierre-inventario.svg';
import proveedoresIcono from '../assets/img/proveedores.svg';
import casa from '../assets/img/casa.png';
import cena from '../assets/img/cena.png';
import insignia from '../assets/img/insignia.png';
import iconoReportes from '../assets/img/icono-reportes.png';
import hierbas from '../assets/img/tratamiento-a-base-de-hierbas.png';
import buy from '../assets/img/buy.png';
import promocion from '../assets/img/promocion.png';
import engranaje from '../assets/img/engranaje.png';
import equipo from '../assets/img/equipo.png';
import cerrarSesion from '../assets/img/cerrar-sesion.png';
import usuarioPerfil from '../assets/img/usuario-perfil.png';
import { useAuth } from '../hooks/useAuth';
import apiClient from '../api/client';
import { ACCESO, normalizarRol } from '../utils/roles';
import { precargarPaginaAdmin } from '../utils/precargarPaginaAdmin';
import '../styles/admin.css';
import '../styles/nu-admin.css';
import '../styles/sidebar-sub.css';
import '../styles/dark-fixes.css';
import '../styles/claro-fixes.css';
import { forzarCarga } from '../utils/cargaGlobal';
import AdminFooter from '../components/AdminFooter';
import AsistenteIA from '../components/AsistenteIA';
import NotificacionesBoton from '../components/NotificacionesBoton';
import ConfirmarSalida from '../components/ConfirmarSalida';
import Breadcrumb from '../components/Breadcrumb';
import pedidosIcono from '../assets/img/pedidos.svg';

const todosLosItems = [
  { to: '/inicio', label: 'Inicio', icono: casa, roles: ACCESO.personal },
  { to: '/menu', label: 'Menú', icono: cena, roles: ACCESO.menu },
  { to: '/promociones', label: 'Promociones', icono: promocion, roles: ACCESO.menu },
  { to: '/pedidos-en-vivo', label: 'Pedidos', icono: pedidosIcono, roles: ACCESO.pedidos },
  { to: '/ventas', label: 'Ventas', icono: insignia, roles: ACCESO.ventas },
  { to: '/compras', label: 'Compras', icono: buy, roles: ACCESO.inventario },
  { to: '/materia-prima', label: 'Materia prima', icono: hierbas, roles: ACCESO.inventario },
  { to: '/inventario', label: 'Inventario', icono: inventarioIcono, roles: ACCESO.inventario },
  { to: '/cierre-inventario', label: 'Cierre de inventario', icono: cierreInventarioIcono, roles: ACCESO.inventario },
  { to: '/gestion-proveedores', label: 'Proveedores', icono: proveedoresIcono, roles: ACCESO.inventario },
  { to: '/reportes', label: 'Reportes', icono: iconoReportes, roles: ACCESO.soloAdmin },
  { to: '/copias-de-seguridad', label: 'Copias de seguridad', icono: engranaje, roles: ACCESO.soloAdmin },
  { to: '/usuarios', label: 'Usuarios', icono: equipo, roles: ACCESO.soloAdmin },
];

const SUBMENU_REPORTES = [
  { to: '/reportes/ventas', label: 'Ventas' },
  { to: '/reportes/productos', label: 'Productos' },
  { to: '/reportes/compras', label: 'Compras' },
  { to: '/reportes/clientes', label: 'Clientes' },
];

const estiloItemMenu: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  width: '100%',
  padding: '10px 14px',
  background: 'transparent',
  border: 'none',
  borderRadius: 8,
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: 14,
  fontWeight: 600,
  textAlign: 'left',
  color: 'var(--text-900, #1a1a1a)',
};

function precargarDestinoAdmin(ruta: string): void {
  precargarPaginaAdmin(ruta);
  if (ruta !== '/ventas') return;

  void Promise.all([
    apiClient.get('/ventas', { params: { per_page: 500 } }),
    apiClient.get('/productos'),
    apiClient.get('/promociones'),
  ]).catch((error: unknown) => {
    console.error('[AdminLayout] No se pudo precargar ventas:', error);
  });
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [confirmarSalida, setConfirmarSalida] = useState(false);
  const [colapsado, setColapsado] = useState(
    () => localStorage.getItem('sidebarCollapsed') === '1'
  );
  const [reportesAbierto, setReportesAbierto] = useState(() => location.pathname.startsWith('/reportes'));
  // Con el menú contraído, Reportes abre un panel flotante junto al icono.
  const [flotante, setFlotante] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!flotante) return;
    const cerrar = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent) {
        if (e.key === 'Escape') setFlotante(null);
        return;
      }
      if (!(e.target as HTMLElement).closest('.sidebar-flotante, .sidebar-reportes-btn')) setFlotante(null);
    };
    document.addEventListener('mousedown', cerrar);
    document.addEventListener('keydown', cerrar);
    return () => {
      document.removeEventListener('mousedown', cerrar);
      document.removeEventListener('keydown', cerrar);
    };
  }, [flotante]);

  useEffect(() => {
    if (!colapsado) setFlotante(null);
  }, [colapsado]);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const cerrarMenu = () => setMenuOpen(false);
  const rol = normalizarRol(user?.role);
  const esPersonal = rol !== '' && ACCESO.personal.includes(rol);
  const navItems = todosLosItems.filter((item) => rol !== '' && item.roles.includes(rol));

  const toggleColapsado = () => {
    setColapsado((v) => {
      localStorage.setItem('sidebarCollapsed', v ? '0' : '1');
      return !v;
    });
  };

  useEffect(() => {
    if (sessionStorage.getItem('token') === 'demo-token-sin-backend') return;
    apiClient.get('/me').catch((err) => {
      console.error('[AdminLayout] Error validando sesión:', err.message);
    });
    }, []);

  const handleSalir = () => {
  forzarCarga('Cerrando sesión', 'Hasta pronto');
  setTimeout(() => {
    // logout() y navigate() deben confirmarse en el mismo render.
    // React Router 7 hace la navegación en una transición de baja prioridad;
    // si se limpia la sesión antes, ProtectedRoute alcanza a pintar
    // "Acceso denegado" por un instante. Al agrupar ambos en startTransition
    // se evita ese estado intermedio.
    startTransition(() => {
      logout();
      navigate('/', { replace: true, state: { toast: 'logout_ok' } });
    });
  }, 300);
};

const irAMiPerfil = () => {
  setUserMenuOpen(false);
  navigate('/configuracion', { state: { reset: Date.now() } });
};
const salirDesdeMenuUsuario = () => {
  setUserMenuOpen(false);
  setConfirmarSalida(true);
};

  useEffect(() => {
    setMenuOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (menuOpen) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!userMenuOpen) return;
    const onClickFuera = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', onClickFuera);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('mousedown', onClickFuera);
      document.removeEventListener('keydown', onEscape);
    };
  }, [userMenuOpen]);

  return (
    <div className={`admin-body${colapsado ? ' sidebar-collapsed' : ''}`}>
      <aside className={`sidebar${menuOpen ? ' open' : ''}`}>
        <div className="sidebar-header">
          <img src={logoClaro} alt="Logotipo" className="logo logo-claro" />
          <img src={logoOscuro} alt="Logotipo" className="logo logo-oscuro" />
          <hr className="sidebar-divider" />
          <span className="nom-local" data-no-fuente>El Oriente</span>
        </div>

        <button
          type="button"
          className="sidebar-collapse-btn"
          onClick={toggleColapsado}
          title={colapsado ? 'Expandir menú' : 'Contraer menú'}
          aria-label={colapsado ? 'Expandir menú' : 'Contraer menú'}
          aria-expanded={!colapsado}
        >
          <span className={`hamburger-icon${colapsado ? '' : ' open'}`}>
            <span /><span /><span />
          </span>
        </button>

        <div className="sidebar-footer">
          {navItems.map((item) =>
            item.to === '/reportes' ? (
              <div className="sidebar-item" key={item.to}>
                <a
                  href="#reportes"
                  title={item.label}
                  className={`sidebar-reportes-btn${location.pathname.startsWith('/reportes') ? ' active' : ''}`}
                  aria-expanded={colapsado ? flotante !== null : reportesAbierto}
                  onClick={(e) => {
                    e.preventDefault();
                    if (colapsado) {
                      const r = e.currentTarget.getBoundingClientRect();
                      setFlotante((f) => (f ? null : { top: r.top, left: r.right + 8 }));
                    } else {
                      setReportesAbierto((v) => !v);
                    }
                  }}
                >
                  <img src={item.icono} alt="" className="icono-sidebar" />
                  <span className="sidebar-label">{item.label}</span>
                  {!colapsado && <span style={{ marginLeft: 'auto', fontSize: 11 }}>{reportesAbierto ? '▲' : '▼'}</span>}
                </a>
                {colapsado && flotante && (
                  <div className="sidebar-flotante" role="menu" style={{ top: flotante.top, left: flotante.left }}>
                    {SUBMENU_REPORTES.map((s) => (
                      <NavLink key={s.to} to={s.to} role="menuitem"
                        onClick={() => { setFlotante(null); cerrarMenu(); }}
                        onPointerEnter={() => precargarDestinoAdmin(s.to)}
                        onFocus={() => precargarDestinoAdmin(s.to)}
                        className={({ isActive }) => (isActive ? 'active' : undefined)}>
                        {s.label}
                      </NavLink>
                    ))}
                  </div>
                )}
                {reportesAbierto && !colapsado && (
                  <div className="sidebar-sub">
                    {SUBMENU_REPORTES.map((s) => (
                      <NavLink key={s.to} to={s.to} onClick={cerrarMenu}
                        onPointerEnter={() => precargarDestinoAdmin(s.to)}
                        onFocus={() => precargarDestinoAdmin(s.to)}
                        className={({ isActive }) => (isActive ? 'active' : undefined)}>
                        <span className="sidebar-label">{s.label}</span>
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="sidebar-item" key={item.to}>
                <NavLink
                  to={item.to}
                  title={item.label}
                  onClick={cerrarMenu}
                  onPointerEnter={() => precargarDestinoAdmin(item.to)}
                  onFocus={() => precargarDestinoAdmin(item.to)}
                  className={({ isActive }) => (isActive ? 'active' : undefined)}
                >
                  <img src={item.icono} alt="" className="icono-sidebar" />
                  <span className="sidebar-label">{item.label}</span>
                </NavLink>
              </div>
            ),
          )}
        </div>
      </aside>
      <div className={`sidebar-backdrop${menuOpen ? ' show' : ''}`} onClick={cerrarMenu} />

      <nav className="header-nav">
        <button type="button" className="topbar-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Abrir menú">☰</button>

        <div className="header-actions">
          {esPersonal && <NotificacionesBoton />}
          {esPersonal && (
            <Link
              to="/ayuda-admin"
              className="boton-web-ayuda"
              aria-label="Ayuda"
              title="Ayuda"
              data-tooltip="Botón web de ayuda"
            >
              ?
            </Link>
          )}
          {esPersonal && <span className="header-sep" aria-hidden="true" />}

          <div ref={userMenuRef} style={{ position: 'relative' }}>
            <button
              type="button"
              className="header-user"
              onClick={() => setUserMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={userMenuOpen}
              title="Cuenta"
              data-tooltip="Abrir menú de cuenta"
              style={{ cursor: 'pointer', font: 'inherit', textAlign: 'left' }}
            >
              <img src={usuarioPerfil} alt="" className="header-avatar" />
              <span className="header-user-info">
                <span className="header-user-name">{user?.name ?? user?.email ?? 'Administrador'}</span>
                <span className="header-user-role">{user?.role ?? 'Administrador'}</span>
              </span>
            </button>

            {userMenuOpen && (
              <div
                role="menu"
                className="menu-usuario"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 8px)',
                  right: 0,
                  minWidth: 190,
                  padding: 6,
                  background: 'var(--surface, #fff)',
                  border: '1px solid var(--border, #eee)',
                  borderRadius: 12,
                  boxShadow: '0 10px 30px rgba(0,0,0,0.25)',
                  zIndex: 500,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                <button
                  type="button"
                  role="menuitem"
                  className="menu-usuario-item"
                  data-tooltip="Ver mi perfil"
                  style={estiloItemMenu}
                  onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--surface-3, #f3ece4)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  onClick={irAMiPerfil}
                >
                  <img src={usuarioPerfil} alt="" style={{ width: 18, height: 18, objectFit: 'contain' }} />
                  Mi perfil
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="menu-usuario-item menu-usuario-salir"
                  data-tooltip="Cerrar sesión"
                  style={{ ...estiloItemMenu, color: 'var(--danger, #d32f2f)' }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(211, 47, 47, 0.1)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  onClick={salirDesdeMenuUsuario}
                >
                  <img
                    src={cerrarSesion}
                    alt=""
                    style={{
                      width: 18,
                      height: 18,
                      objectFit: 'contain',
                      filter: 'brightness(0) saturate(100%) invert(22%) sepia(90%) saturate(3500%) hue-rotate(350deg)',
                    }}
                  />
                  Cerrar sesión
                </button>
              </div>
            )}
          </div>
        </div>
      </nav>

      {menuOpen && <div className="sidebar-overlay" onClick={() => setMenuOpen(false)} aria-hidden="true" />}

      <div className="main-content">
        <Breadcrumb esAdministrador={rol === 'admin'} />
        <Outlet />
        <AdminFooter />
      </div>

      {confirmarSalida && (
        <ConfirmarSalida
        mensaje="¿Cerrar sesión? Tendrás que iniciar sesión de nuevo para volver al panel."
        onCancelar={() => setConfirmarSalida(false)}
        onConfirmar={() => { setConfirmarSalida(false); handleSalir(); }}
        />
      )}

      {esPersonal && <AsistenteIA />}
    </div>
  );
}