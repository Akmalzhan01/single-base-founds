// Браузерлерде кыргызча жана өзбекче (кирилл) ай аттары ишенимсиз — ошондуктан кол менен:
// ky: "13-декабрь, 10:00", "2026-ж. 13-декабрь";  uz: "13 декабрь, 10:00", "2026 йил 13 декабрь"
export const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const pad = (n) => String(n).padStart(2, '0');

const make = ({ year, time }) => (d, lang = 'ky') => {
  if (!d) return '';
  const x = new Date(d);
  const uz = lang === 'uz';
  let s = uz ? `${x.getDate()} ${MONTHS[x.getMonth()]}` : `${x.getDate()}-${MONTHS[x.getMonth()]}`;
  if (year) s = uz ? `${x.getFullYear()} йил ${s}` : `${x.getFullYear()}-ж. ${s}`;
  if (time) s += `, ${pad(x.getHours())}:${pad(x.getMinutes())}`;
  return s;
};

export const fmtDateTime = make({ time: true });
export const fmtDate = make({ year: true });
export const fmtShort = make({ time: true });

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

// Туулган күндөн (YYYY-MM-DD) бүгүнкү жашы
export function ageOf(birthDate, at = new Date()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate || '');
  if (!m) return null;
  let a = at.getFullYear() - Number(m[1]);
  const dm = at.getMonth() + 1 - Number(m[2]);
  if (dm < 0 || (dm === 0 && at.getDate() < Number(m[3]))) a -= 1;
  return a;
}
