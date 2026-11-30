interface BreadcrumbItem {
  label: string;
  ruta?: string;
  esActual?: boolean;
}

interface BreadcrumbsProps {
  items?: BreadcrumbItem[];
  clase?: string;
  inicioLabel?: string;
  inicioRuta?: string;
}

/* Migas de pan desactivadas: no se muestran en ninguna página. */
export default function Breadcrumbs(_props: BreadcrumbsProps) {
  return null;
}