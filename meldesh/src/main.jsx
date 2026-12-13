import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { useLayoutEffect } from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';

// Башка бетке өткөндө — эң өйдөгө
function ScrollTop() {
  const { pathname } = useLocation();
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}
import App from './App';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ScrollTop />
      <App />
    </BrowserRouter>
  </StrictMode>
);
