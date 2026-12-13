const LOCALES = { ru: 'ru-RU', en: 'en-GB' };

// Браузерлердин көбүндө кыргызча (ky) күн форматы жок — ошондуктан кол менен: "13-декабрь, 10:00"
const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const pad = (n) => String(n).padStart(2, '0');
const kyDate = (x, { year, time }) => {
  let s = `${x.getDate()}-${KY_MONTHS[x.getMonth()]}`;
  if (year) s = `${x.getFullYear()}-ж. ${s}`;
  if (time) s += `, ${pad(x.getHours())}:${pad(x.getMinutes())}`;
  return s;
};

const make = (opts, kyOpts) => (d, lang = 'ky') => {
  if (!d) return '';
  const x = new Date(d);
  if (!LOCALES[lang]) return kyDate(x, kyOpts);
  return new Intl.DateTimeFormat(LOCALES[lang], opts).format(x);
};

export const fmtDateTime = make({ day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }, { time: true });
export const fmtDate = make({ day: 'numeric', month: 'long', year: 'numeric' }, { year: true });
export const fmtShort = make({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }, { time: true });

// 754000 → "12:34"; саат болсо "1:02:34"
export const fmtClock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};

export const fmtPhone = (digits = '') => {
  const d = String(digits);
  if (d.length === 12 && d.startsWith('996')) return `+996 ${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9)}`;
  return d ? `+${d}` : '';
};

// datetime-local input үчүн жергиликтүү убакыт
export const toLocalInput = (d) => {
  if (!d) return '';
  const x = new Date(d);
  const p = (n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}`;
};
