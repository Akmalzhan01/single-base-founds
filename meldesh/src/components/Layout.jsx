import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Crown, House, Palette, Trophy, UserRound } from 'lucide-react';
import { LANGS, LANG_NAMES, useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { CoinChip } from './Coin';
import BrandMark from './BrandMark';

export function LangSwitch({ dark = false }) {
  const { lang, setLang } = useI18n();
  return (
    <div className={`flex rounded-full p-1 text-[14px] font-extrabold ${dark ? 'bg-white/10' : 'bg-sky-tint'}`}>
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={l === lang}
          lang={l}
          className={`min-h-9 rounded-full px-2.5 transition-colors ${
            l === lang
              ? (dark ? 'bg-white text-pine' : 'bg-sky text-white shadow-[0_2px_0_var(--color-sky-dark)]')
              : (dark ? 'text-white/75 hover:text-white' : 'text-sky-dark hover:text-ink')
          }`}
        >
          {LANG_NAMES[l]}
        </button>
      ))}
    </div>
  );
}

export function Brand() {
  const { t, to } = useI18n();
  return (
    <Link to={to('/')} className="mr-auto flex items-center gap-2.5 text-ink no-underline">
      <BrandMark className="size-12" />
      <span className="flex flex-col leading-none">
        <span className="font-display text-[23px] font-black tracking-tight">{t('brand')}</span>
        <span className="mt-1 text-[12px] font-bold text-muted">{t('foundation')}</span>
      </span>
    </Link>
  );
}

// Негизги бөлүмдөр — телефондо пастки менюда, компьютерде башкы тилкеде
function useSections() {
  const { t, to } = useI18n();
  const { me } = useAuth();
  const { pathname } = useLocation();
  const meTo = me ? to('/cabinet') : to('/login');
  return [
    { to: to('/'), label: t('nav.home'), icon: House, end: true },
    { to: to('/contests'), label: t('nav.contests'), icon: Trophy, also: /\/c\/[^/]+$/ },
    { to: to('/zukko'), label: t('nav.zukko'), icon: Palette },
    { to: to('/rating'), label: t('nav.rating'), icon: Crown, also: /\/c\/[^/]+\/rating$/ },
    { to: meTo, label: me ? t('nav.cabinet') : t('nav.login'), icon: UserRound, also: /\/(cabinet|login|register)$/ },
  ].map((s) => ({ ...s, extra: Boolean(s.also && s.also.test(pathname)) }));
}

function BottomNav() {
  const items = useSections();
  return (
    <nav
      aria-label="menu"
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {items.map((it) => (
          <li key={it.label}>
            <NavLink
              to={it.to}
              end={it.end}
              className={({ isActive }) => `group flex min-h-[64px] flex-col items-center justify-center gap-0.5 text-[12.5px] font-extrabold no-underline ${
                isActive || it.extra ? 'text-sky-dark' : 'text-muted'
              }`}
            >
              {({ isActive }) => (
                <>
                  <span key={String(isActive || it.extra)} className={`grid h-8 w-14 place-items-center rounded-full transition-colors duration-200 ${
                    isActive || it.extra ? 'nav-pop bg-sky-tint' : 'group-active:bg-wool'
                  }`}>
                    <it.icon className={`size-[22px] transition-transform duration-200 ${isActive || it.extra ? 'scale-110' : ''}`} strokeWidth={isActive || it.extra ? 2.5 : 2} aria-hidden />
                  </span>
                  <span className="leading-tight">{it.label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function TopNav() {
  const items = useSections();
  return (
    <nav aria-label="menu" className="max-md:hidden">
      <ul className="flex items-center gap-1">
        {items.map((it) => (
          <li key={it.label}>
            <NavLink
              to={it.to}
              end={it.end}
              className={({ isActive }) => `flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[15px] font-extrabold no-underline transition-colors ${
                isActive || it.extra ? 'bg-sky-tint text-sky-dark' : 'text-muted hover:text-ink'
              }`}
            >
              <it.icon className="size-[18px]" aria-hidden />{it.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function Layout() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b-2 border-line bg-white/95 backdrop-blur">
        <div className="wrap-wide flex h-[68px] items-center gap-3">
          <Brand />
          <TopNav />
          <CoinChip />
          <LangSwitch />
        </div>
      </header>

      <main id="main" className="flex-1 pb-16">
        <Outlet />
      </main>

      <footer className="bg-pine pb-[calc(64px+env(safe-area-inset-bottom))] text-sm text-white/80 md:pb-0">
        <div className="oimo" aria-hidden />
        <div className="wrap flex flex-wrap items-center justify-between gap-2 py-6">
          <span>{t('footer.org')}</span>
          <a href="https://karavan-ihlas.com" className="font-bold text-sun">{t('footer.site')}</a>
        </div>
      </footer>
      <BottomNav />
    </div>
  );
}
