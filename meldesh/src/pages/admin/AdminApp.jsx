import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LayoutDashboard, LogOut, Menu, Palette, ShieldCheck, Trophy, UserRound, Users, X } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { Loading } from '../../components/ui';
import BrandMark from '../../components/BrandMark';
import AdminLogin from './AdminLogin';
import Dashboard from './Dashboard';
import Contests from './Contests';
import ContestEdit from './ContestEdit';
import StageEdit from './StageEdit';
import Participants from './Participants';
import ParticipantDetail from './ParticipantDetail';
import AttemptDetail from './AttemptDetail';
import Admins from './Admins';
import AdminProfile from './AdminProfile';
import { ZukkoIssueEdit, ZukkoIssues, ZukkoWorks } from './AdminZukko';

const Ctx = createContext(null);
export const useAdmin = () => useContext(Ctx);

const NAV = [
  { to: '/admin', end: true, label: 'Башкы бет', icon: LayoutDashboard },
  { to: '/admin/contests', label: 'Мелдештер', icon: Trophy },
  { to: '/admin/participants', label: 'Катышуучулар', icon: Users },
  { to: '/admin/zukko', label: 'Зукко', icon: Palette },
  { to: '/admin/admins', label: 'Админдер', icon: ShieldCheck, owner: true },
  { to: '/admin/profile', label: 'Профиль', icon: UserRound },
];

function Shell({ children }) {
  const { admin, logout } = useAdmin();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);

  const nav = (
    <nav className="grid gap-1">
      {NAV.filter((n) => !n.owner || admin.role === 'owner').map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.end}
          className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium no-underline ${
            isActive ? 'bg-white text-pine' : 'text-white/80 hover:bg-white/10 hover:text-white'
          }`}
        >
          <n.icon className="size-5" aria-hidden />{n.label}
        </NavLink>
      ))}
    </nav>
  );

  const footer = (
    <div className="mt-auto border-t border-white/15 pt-4 text-sm">
      <p className="font-medium text-white">{admin.name}</p>
      <p className="text-white/60">{admin.login}{admin.role === 'owner' ? ', башкы админ' : ''}</p>
      <button type="button" onClick={logout} className="mt-3 flex items-center gap-2 text-white/80 hover:text-white">
        <LogOut className="size-4" aria-hidden />Чыгуу
      </button>
    </div>
  );

  const brand = (
    <div className="flex items-center gap-2.5">
      <BrandMark className="size-8" />
      <div className="leading-tight">
        <p className="font-display text-lg font-semibold text-white">Мелдеш</p>
        <p className="text-xs text-white/60">Админ панель</p>
      </div>
    </div>
  );

  return (
    <div className="admin min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-8 bg-pine p-5 lg:flex">
        {brand}
        {nav}
        {footer}
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-pine px-4 lg:hidden">
        {brand}
        <button type="button" onClick={() => setOpen(true)} className="grid size-10 place-items-center text-white" aria-label="Меню">
          <Menu className="size-6" aria-hidden />
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 bg-pine/60 lg:hidden" onClick={() => setOpen(false)}>
          <div className="flex h-full w-72 flex-col gap-8 bg-pine p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              {brand}
              <button type="button" onClick={() => setOpen(false)} className="text-white" aria-label="Жабуу"><X className="size-6" aria-hidden /></button>
            </div>
            {nav}
            {footer}
          </div>
        </div>
      )}

      <main className="min-w-0 px-4 py-6 lg:px-10 lg:py-8">{children}</main>
    </div>
  );
}

export default function AdminApp() {
  const [admin, setAdmin] = useState(undefined);

  useEffect(() => {
    document.documentElement.lang = 'ky';
    document.title = 'Мелдеш — админ панель';
    adminApi('/me').then((r) => setAdmin(r.data)).catch(() => setAdmin(null));
  }, []);

  const logout = useCallback(async () => {
    await adminApi('/logout', { method: 'POST' }).catch(() => {});
    setAdmin(null);
  }, []);

  if (admin === undefined) return <Loading />;
  if (!admin) return <AdminLogin onLogin={setAdmin} />;

  return (
    <Ctx.Provider value={{ admin, setAdmin, logout }}>
      <Shell>
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="contests" element={<Contests />} />
          <Route path="contests/new" element={<ContestEdit />} />
          <Route path="contests/:id" element={<ContestEdit />} />
          <Route path="contests/:contestId/stages/new" element={<StageEdit />} />
          <Route path="stages/:id" element={<StageEdit />} />
          <Route path="participants" element={<Participants />} />
          <Route path="participants/:id" element={<ParticipantDetail />} />
          <Route path="attempts/:id" element={<AttemptDetail />} />
          <Route path="zukko" element={<ZukkoIssues />} />
          <Route path="zukko/new" element={<ZukkoIssueEdit />} />
          <Route path="zukko/works" element={<ZukkoWorks />} />
          <Route path="zukko/:id" element={<ZukkoIssueEdit />} />
          <Route path="admins" element={admin.role === 'owner' ? <Admins /> : <Navigate to="/admin" replace />} />
          <Route path="profile" element={<AdminProfile />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </Shell>
    </Ctx.Provider>
  );
}
