import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export function PageHead({ title, back, backLabel, children }) {
  return (
    <div className="mb-6">
      {back && (
        <Link to={back} className="mb-2 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-muted no-underline hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden />{backLabel}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[1.9rem] leading-tight">{title}</h1>
        {children && <div className="flex flex-wrap gap-2">{children}</div>}
      </div>
    </div>
  );
}

const LANG_TABS = [['ky', 'Кыргызча'], ['ru', 'Орусча'], ['en', 'Англисче']];

// Үч тилдүү талаа: кыргызча милдеттүү, калгандары бош болсо кыргызчасы көрсөтүлөт
export function I18nField({ label, value, onChange, multiline, required }) {
  const [tab, setTab] = useState('ky');
  const Comp = multiline ? 'textarea' : 'input';
  return (
    <div className="field">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-muted">{label}</span>
        <div className="flex rounded-lg border border-line bg-white p-0.5 text-xs font-semibold">
          {LANG_TABS.map(([l, name]) => (
            <button
              key={l} type="button" onClick={() => setTab(l)} aria-pressed={tab === l}
              className={`rounded-md px-2 py-1 ${tab === l ? 'bg-pine text-white' : 'text-muted hover:text-ink'}`}
            >
              {name}{l !== 'ky' && value?.[l] ? ' ✓' : ''}
            </button>
          ))}
        </div>
      </div>
      <Comp
        className="input"
        rows={multiline ? 5 : undefined}
        required={required && tab === 'ky'}
        value={value?.[tab] || ''}
        placeholder={tab === 'ky' ? '' : `Бош болсо кыргызчасы көрсөтүлөт${value?.ky ? `: ${value.ky.slice(0, 60)}` : ''}`}
        onChange={(e) => onChange({ ...value, [tab]: e.target.value })}
      />
    </div>
  );
}

export function Toggle({ label, hint, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" className="mt-1 size-5 flex-none accent-[#007A38]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="font-medium">{label}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
    </label>
  );
}

export function Stat({ label, value, sub }) {
  return (
    <div className="panel p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold tnum">{value}</p>
      {sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}
    </div>
  );
}

export const PHASE = {
  upcoming: { label: 'Баштала элек', tone: 'soon' },
  open: { label: 'Жүрүп жатат', tone: 'live' },
  ended: { label: 'Аяктады', tone: 'done' },
};

export const STATUS = {
  draft: { label: 'Долбоор', tone: 'soon' },
  published: { label: 'Жарыяланган', tone: 'open' },
  archived: { label: 'Архивде', tone: 'done' },
};

export const errMsg = (err) => (err?.message === 'network' ? 'Интернет байланышы жок' : err?.message || 'Ката');
