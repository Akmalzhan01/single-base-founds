import { Link, NavLink, Outlet } from 'react-router-dom';
import { UserRound } from 'lucide-react';
import { LANGS, LANG_NAMES, useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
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
      <BrandMark className="size-10" />
      <span className="flex flex-col leading-none">
        <span className="font-display text-[23px] font-black tracking-tight">{t('brand')}</span>
        <span className="mt-1 text-[12px] font-bold text-muted">{t('foundation')}</span>
      </span>
    </Link>
  );
}

export default function Layout() {
  const { t, to } = useI18n();
  const { me } = useAuth();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b-2 border-line bg-white/95 backdrop-blur">
        <div className="wrap flex h-[68px] items-center gap-2">
          <Brand />
          <LangSwitch />
          {me !== undefined && (
            <NavLink
              to={me ? to('/cabinet') : to('/login')}
              className="btn btn-sm btn-sun ml-1 px-3"
              aria-label={me ? t('nav.cabinet') : t('nav.login')}
            >
              <UserRound className="size-5" aria-hidden />
              <span className="max-sm:sr-only">{me ? t('nav.cabinet') : t('nav.login')}</span>
            </NavLink>
          )}
        </div>
      </header>

      <main id="main" className="flex-1 pb-16">
        <Outlet />
      </main>

      <footer className="bg-pine text-sm text-white/80">
        <div className="oimo" aria-hidden />
        <div className="wrap flex flex-wrap items-center justify-between gap-2 py-6">
          <span>{t('footer.org')}</span>
          <a href="https://karavan-ihlas.com" className="font-bold text-sun">{t('footer.site')}</a>
        </div>
      </footer>
    </div>
  );
}
