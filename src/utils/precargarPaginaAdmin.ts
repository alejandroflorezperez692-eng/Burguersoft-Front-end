const cargadores: Record<string, () => Promise<unknown>> = {
  '/inicio': () => import('../pages/Inicio'),
  '/menu': () => import('../pages/admin/MenuAdmin'),
  '/promociones': () => import('../pages/admin/PromocionesAdmin'),
  '/pedidos-en-vivo': () => import('../pages/staff/PedidosTurno'),
  '/ventas': () => import('../pages/admin/VentasAdmin'),
  '/compras': () => import('../pages/admin/ComprasAdmin'),
  '/materia-prima': () => import('../pages/admin/MateriaPrimaAdmin'),
  '/inventario': () => import('../pages/admin/InventarioAdmin'),
  '/cierre-inventario': () => import('../pages/admin/CierreInventarioAdmin'),
  '/gestion-proveedores': () => import('../pages/admin/ProveedoresAdmin'),
  '/reportes': () => import('../pages/admin/ReportesTablas'),
  '/reportes/ventas': () => import('../pages/admin/ReportesTablas'),
  '/reportes/productos': () => import('../pages/admin/ReportesTablas'),
  '/reportes/compras': () => import('../pages/admin/ReportesTablas'),
  '/reportes/clientes': () => import('../pages/admin/ReportesTablas'),
  '/copias-de-seguridad': () => import('../pages/admin/BackupsAdmin'),
  '/usuarios': () => import('../pages/admin/UsuariosAdmin'),
  '/configuracion': () => import('../pages/admin/ConfiguracionAdmin'),
  '/ayuda-admin': () => import('../pages/admin/AyudaAdmin'),
};

export function precargarPaginaAdmin(ruta: string): Promise<void> {
  const cargar = cargadores[ruta];
  if (!cargar) return Promise.resolve();

  return cargar().then(() => undefined).catch((error: unknown) => {
    console.error(`[precargarPaginaAdmin] No se pudo precargar ${ruta}:`, error);
  });
}
