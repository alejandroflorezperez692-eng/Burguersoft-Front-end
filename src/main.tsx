import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './index.css';
import App from './App.tsx';
import './styles/responsive.css';
import './styles/claro-fixes.css';
import './styles/X-centradas.css';
import './styles/oscuro-fixes.css';
import './styles/enlaces-hover.css';
import ProveedorModalLegal from './components/ProveedorModalLegal.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { CartProvider } from './context/CartContext.tsx';
import './styles/formularios.css';

document.addEventListener(
  'click',
  (e) => {
    const t = e.target as HTMLElement | null;
    if (
      t?.classList?.contains('modal-overlay') ||
      t?.classList?.contains('mn-modal-overlay') ||
      t?.classList?.contains('confirm-modal-overlay')
    ) {
      e.stopPropagation();
    }
  },
  true,
);

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <AuthProvider>
      <CartProvider>
        <ProveedorModalLegal>
          <App />
        </ProveedorModalLegal>
      </CartProvider>
    </AuthProvider>
  </BrowserRouter>,
);