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

const LANG_TABS = [['ky', 'Кыргызча'], ['uz', 'Өзбекче']];

// Эки тилдүү талаа: кыргызча милдеттүү, өзбекчеси бош болсо кыргызчасы көрсөтүлөт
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

// Суроолордун саны тилдер боюнча: «50 суроо», эки тилде болсо — «50 кыргызча, 48 өзбекче суроо»
export const questionsLabel = ({ ky = 0, uz = 0 } = {}) => (ky && uz ? `${ky} кыргызча, ${uz} өзбекче суроо` : `${ky || uz} суроо`);

export const errMsg = (err) => (err?.message === 'network' ? 'Интернет байланышы жок' : err?.message || 'Ката');

// Сүрөт: файл жүктөө (Cloudinary) же шилтеме коюу, алдын ала көрүү жана алып салуу
export function ImageInput({ label, value, onChange, compact = false }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setErr('Файл 5 МБдан чоң болбосун'); return; }
    setBusy(true);
    setErr('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/meldesh/admin/upload', { method: 'POST', body: fd, credentials: 'same-origin' });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.data?.url) throw new Error(json?.message || 'Сүрөт жүктөлгөн жок');
      onChange(json.data.url);
    } catch (error) {
      setErr(error.message === 'Failed to fetch' ? 'Интернет байланышы жок' : error.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="field">
      {label && <span className="text-sm font-medium text-muted">{label}</span>}
      {value && (
        <div className="relative w-fit">
          <img src={value} alt="" className={`${compact ? 'max-h-40' : 'max-h-56'} rounded-xl border border-line bg-white object-contain`} />
          <button
            type="button" onClick={() => onChange('')} aria-label="Сүрөттү алып салуу"
            className="absolute -top-2 -right-2 grid size-8 place-items-center rounded-full bg-danger text-lg font-bold leading-none text-white shadow"
          >
            ×
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <label className={`btn btn-sm btn-ghost ${busy ? 'pointer-events-none opacity-60' : ''}`}>
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={pick} disabled={busy} />
          {busy ? 'Жүктөлүүдө…' : value ? 'Башка сүрөт' : 'Сүрөт жүктөө'}
        </label>
        <input
          className="input input-sm min-w-0 flex-1" type="url" placeholder="же шилтеме: https://…"
          value={value || ''} onChange={(e) => onChange(e.target.value.trim())}
        />
      </div>
      {err && <span className="text-sm text-danger" role="alert">{err}</span>}
    </div>
  );
}

// Жаш боюнча чыпка: мелдештин жаш чеги болсо — ошол аралык, болбосо 3–25
export function AgeFilter({ value, onChange, min, max }) {
  const from = min || 3;
  const to = Math.max(from, max || 25);
  return (
    <select className="input input-sm w-auto" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Жашы">
      <option value="">Бардык жаштар</option>
      {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((a) => <option key={a} value={a}>{a} жаш</option>)}
    </select>
  );
}
