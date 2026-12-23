import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { DICT } from './dict';

// Тил даректен аныкталат: / — кыргызча, /uz/... — өзбекче (кирилл)
export const LANGS = ['ky', 'uz'];
export const LANG_NAMES = { ky: 'Кыр', uz: 'Ўзб' };

export const splitLang = (pathname) => {
  const m = pathname.match(/^\/(uz)(?=\/|$)/);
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

  // Ички шилтеме: to('/cabinet') → '/uz/cabinet'
  const to = useCallback((path) => (lang === 'ky' ? path : `/${lang}${path === '/' ? '' : path}`), [lang]);

  // Сервердин коду «wrong_issue:4» болушу мүмкүн — «:» дан кийинкиси {n} ордуна коюлат
  const errText = useCallback((err) => {
    const [code, arg] = String(err?.message ?? '').split(':');
    const key = `err.${code}`;
    const s = DICT[lang][key] || DICT.ky[key];
    if (s) return arg === undefined ? s : s.split('{n}').join(arg);
    return err?.message || DICT[lang]['err.server'];
  }, [lang]);

  const setLang = useCallback((next) => {
    const path = next === 'ky' ? rest : `/${next}${rest === '/' ? '' : rest}`;
    navigate(path + search, { replace: true });
  }, [rest, search, navigate]);

  // Суроо/жооптун тексти: { text (кыргызча), textUz } — тандалган тилде, бош болсо экинчиси (ар бир суроо бир тилде гана жазылат)
  const tx = useCallback((o) => (lang === 'uz' ? o?.textUz || o?.text : o?.text || o?.textUz) || '', [lang]);

  const value = useMemo(() => ({ lang, t, tx, to, errText, setLang, rest }), [lang, t, tx, to, errText, setLang, rest]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
