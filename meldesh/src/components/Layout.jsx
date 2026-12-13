import { Link, NavLink, Outlet } from 'react-router-dom';
import { UserRound } from 'lucide-react';
import { LANGS, LANG_NAMES, useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import BrandMark from './BrandMark';

export function LangSwitch({ dark = true }) {
  const { lang, setLang } = useI18n();
  return (
    <div className={`flex rounded-full p-0.5 text-[13px] font-semibold ${dark ? 'bg-white/10' : 'bg-white border border-line'}`}>
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={l === lang}
          lang={l}
          className={`min-h-8 rounded-full px-2.5 ${
            l === lang
              ? (dark ? 'bg-white text-pine' : 'bg-pine text-white')
              : (dark ? 'text-white/75 hover:text-white' : 'text-muted hover:text-ink')
          }`}
        >
          {LANG_NAMES[l]}
        </button>
      ))}
    </div>
  );
}

export default function Layout() {
  const { t, to } = useI18n();
  const { me } = useAuth();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 bg-pine text-white">
        <div className="wrap flex h-16 items-center gap-3">
          <Link to={to('/')} className="mr-auto flex items-center gap-2.5 text-white no-underline">
            <BrandMark />
            <span className="flex flex-col leading-none">
              <span className="font-display text-[21px] font-semibold tracking-tight">{t('brand')}</span>
              <span className="mt-1 text-[12px] text-white/65">{t('foundation')}</span>
            </span>
          </Link>
          <LangSwitch />
          {me !== undefined && (
            <NavLink
              to={me ? to('/cabinet') : to('/login')}
              className="flex min-h-10 items-center gap-1.5 rounded-full bg-saffron px-3 text-sm font-semibold text-pine no-underline hover:bg-[#DDA035]"
            >
              <UserRound className="size-4" aria-hidden />
              <span className="max-sm:sr-only">{me ? t('nav.cabinet') : t('nav.login')}</span>
            </NavLink>
          )}
        </div>
        <div className="oimo" aria-hidden />
      </header>

      <main id="main" className="flex-1 pb-16">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-white py-6 text-sm text-muted">
        <div className="wrap flex flex-wrap items-center justify-between gap-2">
          <span>{t('footer.org')}</span>
          <a href="https://karavan-ihlas.com" className="text-felt-ink">{t('footer.site')}</a>
        </div>
      </footer>
    </div>
  );
}
