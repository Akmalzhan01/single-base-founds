import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { LangProvider } from './lib/i18n';
import { AuthProvider } from './lib/auth';
import Layout from './components/Layout';
import { Loading } from './components/ui';
import Home from './pages/Home';
import Contest from './pages/Contest';
import Rating from './pages/Rating';
import { Login, Register } from './pages/Auth';
import Cabinet from './pages/Cabinet';
import Stage from './pages/Stage';
import Review from './pages/Review';
import NotFound from './pages/NotFound';

const AdminApp = lazy(() => import('./pages/admin/AdminApp'));

const PREFIXES = ['', '/ru', '/en'];

function Site() {
  return (
    <LangProvider>
      <AuthProvider>
        <Routes>
          {PREFIXES.map((p) => (
            <Route key={p || 'ky'} path={p || '/'} element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="c/:id" element={<Contest />} />
              <Route path="c/:id/rating" element={<Rating />} />
              <Route path="login" element={<Login />} />
              <Route path="register" element={<Register />} />
              <Route path="cabinet" element={<Cabinet />} />
              <Route path="stage/:id/review" element={<Review />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          ))}
          {/* Тест — өзүнчө толук экран, менюсуз */}
          {PREFIXES.map((p) => <Route key={`s${p}`} path={`${p}/stage/:id`} element={<Stage />} />)}
        </Routes>
      </AuthProvider>
    </LangProvider>
  );
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/admin/*"
        element={<Suspense fallback={<Loading />}><AdminApp /></Suspense>}
      />
      <Route path="*" element={<Site />} />
    </Routes>
  );
}
