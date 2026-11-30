import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import ContenidoPoliticaLegal from '../components/ContenidoPoliticaLegal';

export default function PoliticaLegal() {
  const navigate = useNavigate();
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
      return;
    }
    const destino = hash.slice(1);
    const temporizador = window.setTimeout(() => {
      document.getElementById(destino)?.scrollIntoView({ behavior: 'instant', block: 'start' });
    }, 120);
    return () => window.clearTimeout(temporizador);
  }, [hash]);

  const volver = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/login');
  };

  return (
    <AuthLayout regresarA="/login">
      <ContenidoPoliticaLegal
        onVolver={volver}
      />
    </AuthLayout>
  );
}
