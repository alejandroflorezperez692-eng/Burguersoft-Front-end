import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';

import { ConAsistenteCliente } from './components/AsistenteCliente';
import { ACCESO } from './utils/roles';
import { ToastProvider } from './components/Toast';
import TooltipsGlobales from './components/TooltipsGlobales';
import ScrollToTop from './components/ScrollToTop';
import ScrollAlInicio from './components/ScrollAlInicio';
import AvisoComprobanteDevuelto from './components/AvisoComprobanteDevuelto';
import AdminLoading from './components/AdminLoading';
import Accesibilidad from './components/Accesibilidad';
import AccionesTablasGlobales from './components/AccionesTablasGlobales';
import CargaGlobal from './components/CargaGlobal';
import { cargaFinalizada, cargaIniciada } from './utils/cargaGlobal';

/* Las páginas se cargan "por partes": cada una se descarga solo cuando
   el usuario entra a su ruta. Así la primera visita no baja todo el
   panel de administración, las gráficas ni los generadores de Excel/PDF. */
const AdminLayout = lazy(() => import('./layouts/AdminLayout'));
const Contactanos = lazy(() => import('./pages/Contactanos'));
const MenuPublico = lazy(() => import('./pages/MenuPublico'));
const Login = lazy(() => import('./pages/Login'));
const SocialCallback = lazy(() => import('./pages/SocialCallback'));
const Registro = lazy(() => import('./pages/Registro'));
const PoliticaLegal = lazy(() => import('./pages/PoliticaLegal'));
const TerminosCondiciones = lazy(() => import('./pages/TerminosCondiciones'));
const PoliticaPrivacidad = lazy(() => import('./pages/PoliticaPrivacidad'));
const RecuperarContrasena = lazy(() => import('./pages/RecuperarContrasena'));
const VerificarCodigo = lazy(() => import('./pages/VerificarCodigo'));
const RestablecerContrasena = lazy(() => import('./pages/RestablecerContrasena'));
const Inicio = lazy(() => import('./pages/Inicio'));
const Home = lazy(() => import('./pages/Home'));
const Nosotros = lazy(() => import('./pages/Nosotros'));
const MisCompras = lazy(() => import('./pages/MisCompras'));
const ProveedoresAdmin = lazy(() => import('./pages/admin/ProveedoresAdmin'));
const UsuariosAdmin = lazy(() => import('./pages/admin/UsuariosAdmin'));
const MenuAdmin = lazy(() => import('./pages/admin/MenuAdmin'));
const MateriaPrimaAdmin = lazy(() => import('./pages/admin/MateriaPrimaAdmin'));
const ComprasAdmin = lazy(() => import('./pages/admin/ComprasAdmin'));
const PromocionesAdmin = lazy(() => import('./pages/admin/PromocionesAdmin'));
const VentasAdmin = lazy(() => import('./pages/admin/VentasAdmin'));
const PedidosTurno = lazy(() => import('./pages/staff/PedidosTurno'));
const ReportesTablas = lazy(() => import('./pages/admin/ReportesTablas'));
const BackupsAdmin = lazy(() => import('./pages/admin/BackupsAdmin'));
const ConfiguracionAdmin = lazy(() => import('./pages/admin/ConfiguracionAdmin'));
const AyudaAdmin = lazy(() => import('./pages/admin/AyudaAdmin'));
const Checkout = lazy(() => import('./pages/Checkout'));
const CierreInventarioAdmin = lazy(() => import('./pages/admin/CierreInventarioAdmin'));
const Ayuda = lazy(() => import('./pages/admin/Ayuda'));
const AyudaCliente = lazy(() => import('./pages/AyudaCliente'));
const InventarioAdmin = lazy(() => import('./pages/admin/InventarioAdmin'));
const Creditos = lazy(() => import('./pages/Creditos'));


/* Mientras se descarga el código de la página se cuenta como "carga en curso":
   así el cargador global se mantiene hasta que la página esté lista y no aparece uno segundo. */
function FallbackCarga() {
  useEffect(() => {
    const token = cargaIniciada();
    return () => cargaFinalizada(token);
  }, []);
  return <AdminLoading texto="Cargando" subtexto="Un momento, por favor" />;
}

/* Precarga en segundo plano las páginas más usadas para que al navegar no haya espera. */
function precargarPaginas() {
  const cargar = () => {
    void import('./pages/Home');
    void import('./pages/MenuPublico');
    void import('./pages/Nosotros');
    void import('./pages/Contactanos');
    void import('./pages/Login');
    void import('./layouts/AdminLayout');
    void import('./pages/Inicio');
  };
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback;
  if (ric) ric(cargar);
  else window.setTimeout(cargar, 1500);
}

export default function App() {
  useEffect(() => {
    precargarPaginas();
  }, []);

  return (
    <ToastProvider>
      <TooltipsGlobales />
      <AvisoComprobanteDevuelto />
      <AccionesTablasGlobales />
      <CargaGlobal />
      <Suspense fallback={<FallbackCarga />}>
        <Routes>
          {/* Páginas públicas: se pueden ver con o sin sesión. */}
          <Route element={<ProtectedRoute allowGuest />}>
            <Route element={<ConAsistenteCliente />}>
              <Route path="/" element={<Home />} />
              <Route path="/nosotros" element={<Nosotros />} />
              <Route path="/menu-publico" element={<MenuPublico />} />
              <Route path="/contactanos" element={<Contactanos />} />
              <Route path="/terminos-y-condiciones" element={<Navigate to="/politica-legal" replace />} />
            </Route>
          </Route>

          <Route path="/login" element={<Login />} />
          <Route path="/social-callback" element={<SocialCallback />} />
          <Route path="/registro" element={<Registro />} />
          <Route path="/politica-legal" element={<PoliticaLegal />} />
          <Route path="/terminos" element={<TerminosCondiciones />} />
          <Route path="/privacidad" element={<PoliticaPrivacidad />} />
          <Route path="/creditos" element={<Creditos />} />
          <Route path="/recuperar-contrasena" element={<RecuperarContrasena />} />
          <Route path="/verificar-codigo" element={<VerificarCodigo />} />
          <Route path="/restablecer-contrasena" element={<RestablecerContrasena />} />
          <Route path="/ayuda" element={<Ayuda />} />

          {/* Solo clientes con sesión: sus compras, checkout y ayuda. */}
          <Route element={<ProtectedRoute roles={['cliente']} redirect="/inicio" />}>
            <Route element={<ConAsistenteCliente />}>
              <Route path="/mis-compras" element={<MisCompras />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/ayuda-cliente" element={<AyudaCliente />} />
            </Route>
          </Route>

          {/* Panel interno: admin, cajero, cocinero y mesero comparten el mismo layout */}
          <Route element={<ProtectedRoute roles={ACCESO.personal} redirect="/" />}>
            <Route element={<AdminLayout />}>
              {/* Todo el personal */}
              <Route path="/inicio" element={<Inicio />} />
              <Route path="/pedidos-en-vivo" element={<PedidosTurno />} />
              <Route path="/configuracion" element={<ConfiguracionAdmin />} />
              <Route path="/ayuda-admin" element={<AyudaAdmin />} />

              {/* Menú y promociones: todo el personal */}
              <Route element={<ProtectedRoute roles={ACCESO.menu} />}>
                <Route path="/menu" element={<MenuAdmin />} />
                <Route path="/promociones" element={<PromocionesAdmin />} />
              </Route>

              {/* Ventas: admin + cajero + mesero */}
              <Route element={<ProtectedRoute roles={ACCESO.ventas} />}>
                <Route path="/ventas" element={<VentasAdmin />} />
              </Route>

              {/* Inventario y compras: admin + cajero + cocinero */}
              <Route element={<ProtectedRoute roles={ACCESO.inventario} />}>
                <Route path="/materia-prima" element={<MateriaPrimaAdmin />} />
                <Route path="/inventario" element={<InventarioAdmin />} />
                <Route path="/compras" element={<ComprasAdmin />} />
                <Route path="/cierre-inventario" element={<CierreInventarioAdmin />} />
                <Route path="/gestion-proveedores" element={<ProveedoresAdmin />} />
              </Route>

              {/* Solo admin */}
              <Route element={<ProtectedRoute roles={ACCESO.soloAdmin} />}>
                <Route path="/copias-de-seguridad" element={<BackupsAdmin />} />
                <Route path="/backups" element={<Navigate to="/copias-de-seguridad" replace />} />
                <Route path="/usuarios" element={<UsuariosAdmin />} />
                <Route path="/reportes" element={<Navigate to="/reportes/ventas" replace />} />
                <Route path="/reportes/:tipo" element={<ReportesTablas />} />
                <Route path="/manual-programador" element={<Navigate to="/ayuda-admin" replace />} />
              </Route>
            </Route>
          </Route>

          {/* Ruta anterior: se conserva para no romper enlaces o favoritos viejos */}
          <Route path="/mis-pedidos" element={<Navigate to="/mis-compras" replace />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <ScrollAlInicio />
      <ScrollToTop />
      <Accesibilidad />
    </ToastProvider>
  );
}