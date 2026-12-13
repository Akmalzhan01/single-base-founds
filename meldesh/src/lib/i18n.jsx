import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { DICT } from './dict';

// Тил даректен аныкталат: / — кыргызча, /ru/... — орусча, /en/... — англисче (визитка сайттагыдай)
export const LANGS = ['ky', 'ru', 'en'];
export const LANG_NAMES = { ky: 'Кыр', ru: 'Рус', en: 'Eng' };

export const splitLang = (pathname) => {
  const m = pathname.match(/^\/(ru|en)(?=\/|$)/);
  return { lang: m ? m[1] : 'ky', rest: (m ? pathname.slice(m[0].length) : pathname) || '/' };
};

const Ctx = createContext(null);

export function LangProvider({ children }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { lang, rest } = splitLang(pathname);

  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem('meldesh_lang', lang);
  }, [lang]);

  const t = useCallback((key, vars) => {
    let s = DICT[lang][key] ?? DICT.ky[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
    return s;
  }, [lang]);

  // Ички шилтеме: to('/cabinet') → '/ru/cabinet'
  const to = useCallback((path) => (lang === 'ky' ? path : `/${lang}${path === '/' ? '' : path}`), [lang]);

  const errText = useCallback((err) => {
    const key = `err.${err?.message}`;
    return DICT[lang][key] || DICT.ky[key] || err?.message || DICT[lang]['err.server'];
  }, [lang]);

  const setLang = useCallback((next) => {
    const path = next === 'ky' ? rest : `/${next}${rest === '/' ? '' : rest}`;
    navigate(path + search, { replace: true });
  }, [rest, search, navigate]);

  const value = useMemo(() => ({ lang, t, to, errText, setLang, rest }), [lang, t, to, errText, setLang, rest]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
