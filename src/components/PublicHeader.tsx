import { useEffect, useRef, useState, startTransition } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import logo from '../assets/img/icono1-oscuro.png';
import iconoPersona from '../assets/img/icono-persona.png';
import { useAuth } from '../hooks/useAuth';
import { useCart } from '../hooks/useCart';
import PerfilModal from './PerfilModal';
import CartPanel from './CartPanel';
import AdminLoading from './AdminLoading';
import Breadcrumb from './Breadcrumb';
import { normalizarRol } from '../utils/roles';
import ConfirmarSalida from './ConfirmarSalida';
import { LogOut as LogOutIcon } from 'lucide-react';

export default function PublicHeader() {
  const { isAuthenticated, user, logout } = useAuth();
  const { count, toggle } = useCart();
  const navigate = useNavigate();
  const ayudaPath = isAuthenticated && normalizarRol(user?.role) === 'cliente'
    ? '/ayuda-cliente'
    : '/ayuda';
  const enlaces = [
    { to: '/', label: 'Inicio', end: true },
    { to: '/nosotros', label: 'Nosotros', end: false },
    { to: '/menu-publico', label: 'Menú', end: false },
    { to: '/contactanos', label: 'Contáctanos', end: false },
    { to: ayudaPath, label: 'Ayuda', end: false },
  ];
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [confirmarSalida, setConfirmarSalida] = useState(false);
  const [perfilOpen, setPerfilOpen] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuAbierto(false);
      }
    };
    document.addEventListener('click', onClickOutside);
    return () => document.removeEventListener('click', onClickOutside);
  }, []);

  const handleSalir = () => {
    setMenuAbierto(false);
    setSaliendo(true);
    setTimeout(() => {
      // Igual que en el panel: limpiar sesión y navegar en la misma transición
      // para no renderizar un estado intermedio a mitad del cierre.
      startTransition(() => {
        logout();
        navigate('/', { replace: true, state: { toast: 'logout_ok' } });
        setSaliendo(false);
      });
    }, 500);
  };

  if (saliendo) {
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#fff' }}>
        <AdminLoading texto="Cerrando sesión" subtexto="Hasta pronto" />
      </div>
    );
  }

  return (
    <>
      <header>
        <div className="header-left">
          <img src={logo} alt="El Oriente" className="logo" />
          <hr />
          <span className="nom-local">EL ORIENTE</span>
        </div>

        <nav className="header-center">
          {enlaces.map((enlace) => (
            <NavLink
              key={enlace.to}
              to={enlace.to}
              end={enlace.end}
              className={({ isActive }) => (isActive ? 'activo' : undefined)}
            >
              {enlace.label}
            </NavLink>
          ))}
        </nav>

        <div className="header-right">
          {isAuthenticated ? (
            <>
              <button
                className="btn-icono"
                id="toggleCart"
                title="Carrito"
                data-tooltip="Carrito"
                onClick={toggle}
                type="button"
              >
                <div className="icono-circulo">
                  <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                  </svg>
                  <span className="badge-carrito" id="badge-carrito">{count}</span>
                </div>
              </button>

              <div className="perfil-dropdown" ref={dropdownRef}>
                <button
                  type="button"
                  className="btn-perfil"
                  id="btnPerfilDropdown"
                  data-tooltip="Cuenta"
                  aria-haspopup="menu"
                  aria-expanded={menuAbierto}
                  onClick={(e) => { e.stopPropagation(); setMenuAbierto((v) => !v); }}
                >
                  <span className="icono-circulo-perfil">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  </span>
                  <span className="perfil-info">
                    <span className="perfil-nombre">{user?.name ?? 'Usuario'}</span>
                    <span className="perfil-rol">{user?.role ?? 'Cliente'}</span>
                  </span>
                </button>

                <div className={`dropdown-menu${menuAbierto ? ' abierto' : ''}`} id="perfilDropdownMenu">
                  <button type="button" data-tooltip="Editar perfil" onClick={() => { setMenuAbierto(false); setPerfilOpen(true); }}>
                    <span className="dd-icon" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                    </span>
                    Editar perfil
                  </button>
                  <button type="button" data-tooltip="Mis compras" onClick={() => { setMenuAbierto(false); navigate('/mis-compras'); }}>
                    <span className="dd-icon" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                        <line x1="3" y1="6" x2="21" y2="6" />
                        <path d="M16 10a4 4 0 0 1-8 0" />
                      </svg>
                    </span>
                    Mis compras
                  </button>
                  <button type="button" className="cerrar-sesion" data-tooltip="Cerrar sesión" onClick={() => { setMenuAbierto(false); setConfirmarSalida(true); }}><LogOutIcon size={16} className="btn-ico" aria-hidden="true" />
                    <span style={{ width: 18, height: 18, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>↪</span>

                    Cerrar sesión
                  </button>
                </div>
              </div>
            </>
          ) : (
            <Link to="/login" className="link-sesion" data-tooltip="Iniciar sesión">
              <button
                type="button"
                className="btn-sesion"
                aria-label="Iniciar sesión"
                data-tooltip="Iniciar sesión"
              >
                <img src={iconoPersona} alt="" />
              </button>
            </Link>
          )}
        </div>
      </header>

      <Breadcrumb variante="publica" />

      {isAuthenticated && (
        <>
          <CartPanel />
          <PerfilModal isOpen={perfilOpen} onClose={() => setPerfilOpen(false)} />
          {confirmarSalida && (
            <ConfirmarSalida
              onCancelar={() => setConfirmarSalida(false)}
              onConfirmar={() => { setConfirmarSalida(false); handleSalir(); }}
            />
          )}
        </>
      )}
    </>
  );
}