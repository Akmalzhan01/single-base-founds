import { useEffect, useState } from 'react';
import { Cake } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { MONTHS, ageOf } from '../lib/format';

// Туулган күн: үч тандоо (күн / ай / жыл) — телефондо жазгандан оңой, баланын ата-энеси да тез толтурат.
// value / onChange — "YYYY-MM-DD" же ''
const NOW = new Date().getFullYear();
const YEARS = Array.from({ length: 80 }, (_, i) => NOW - 3 - i);
const pad = (n) => String(n).padStart(2, '0');
const split = (v) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '');
  return m ? { y: m[1], m: String(Number(m[2])), d: String(Number(m[3])) } : { y: '', m: '', d: '' };
};

export default function BirthDatePicker({ value, onChange, label }) {
  const { t } = useI18n();
  const [parts, setParts] = useState(() => split(value));
  useEffect(() => { if (value) setParts(split(value)); }, [value]);

  const days = parts.y && parts.m ? new Date(Number(parts.y), Number(parts.m), 0).getDate() : 31;
  const update = (patch) => {
    const p = { ...parts, ...patch };
    if (p.d && Number(p.d) > (p.y && p.m ? new Date(Number(p.y), Number(p.m), 0).getDate() : 31)) p.d = '';
    setParts(p);
    onChange(p.y && p.m && p.d ? `${p.y}-${pad(p.m)}-${pad(p.d)}` : '');
  };
  const age = ageOf(value);

  return (
    <fieldset className="field">
      <legend className="mb-1.5 text-[.95rem] font-extrabold">{label}</legend>
      <div className="grid grid-cols-2 min-[350px]:grid-cols-[5rem_1fr_5.9rem] gap-2">
        <select className="input tnum pr-1.5 pl-2.5" aria-label={t('auth.day')} required value={parts.d} onChange={(e) => update({ d: e.target.value })}>
          <option value="" disabled>{t('auth.day')}</option>
          {Array.from({ length: days }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select className="input pr-1.5 pl-2.5" aria-label={t('auth.month')} required value={parts.m} onChange={(e) => update({ m: e.target.value })}>
          <option value="" disabled>{t('auth.month')}</option>
          {MONTHS.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
        </select>
        <select className="input tnum pr-1.5 pl-2.5" aria-label={t('auth.year')} required value={parts.y} onChange={(e) => update({ y: e.target.value })}>
          <option value="" disabled>{t('auth.year')}</option>
          {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
      {age !== null && (
        <p className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-sun-tint px-3 py-1 text-[15px] font-extrabold text-saffron-dark" role="status">
          <Cake className="size-4" aria-hidden />{t('age.n', { n: age })}
        </p>
      )}
    </fieldset>
  );
}
