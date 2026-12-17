import { useState } from 'react';
import { Eye, EyeOff, LoaderCircle } from 'lucide-react';
import Camel from './Camel';

// Жүктөлүүдө: кумдун үстүндө басып бараткан төө жана секирген чекиттер
export function Loading({ label }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 py-16 text-muted" role="status" aria-label={label || '…'}>
      <div className="loader-walk"><Camel className="w-20" /></div>
      <span className="loader-dots" aria-hidden><i /><i /><i /></span>
      {label && <span className="font-bold">{label}</span>}
    </div>
  );
}

export function ErrorBox({ text, onRetry, retryLabel }) {
  return (
    <div className="rounded-2xl border-2 border-[#F2C3CA] bg-danger-tint p-4 text-danger" role="alert">
      <p>{text}</p>
      {onRetry && (
        <button type="button" className="btn btn-sm btn-danger mt-3" onClick={onRetry}>{retryLabel}</button>
      )}
    </div>
  );
}

export function FormError({ text }) {
  if (!text) return null;
  return <p className="rounded-xl bg-danger-tint px-3 py-2 text-sm text-danger" role="alert">{text}</p>;
}

export function Field({ label, hint, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small className="text-sm text-muted">{hint}</small>}
    </label>
  );
}

export function PasswordInput({ showLabel = 'Show', hideLabel = 'Hide', className = 'input', onShowChange, ...props }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={show ? 'text' : 'password'} className={`${className} pr-12`} />
      <button
        type="button"
        onClick={() => { setShow(!show); onShowChange?.(!show); }}
        className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted hover:text-ink"
        aria-label={show ? hideLabel : showLabel}
      >
        {show ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
      </button>
    </div>
  );
}

export function Spinner() {
  return <LoaderCircle className="size-4 animate-spin" aria-hidden />;
}

// Түс белгиси: tone — live | open | soon | done | danger
const TONES = {
  live: 'bg-sun text-pine',
  open: 'bg-felt-tint text-felt-ink',
  soon: 'bg-sky-tint text-sky-dark',
  done: 'bg-[#EAF0F3] text-muted',
  danger: 'bg-danger-tint text-danger',
};
export function Pill({ tone = 'soon', children }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[14px] font-extrabold ${TONES[tone]}`}>
      {tone === 'live' && <span className="size-2 animate-pulse rounded-full bg-berry motion-reduce:animate-none" aria-hidden />}
      {children}
    </span>
  );
}

export function Modal({ open, onClose, title, children, labelledBy = 'modal-title' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-pine/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="rise safe-bottom w-full max-w-md rounded-t-[28px] bg-white p-6 shadow-xl sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        {title && <h2 id={labelledBy} className="mb-3 text-xl">{title}</h2>}
        {children}
      </div>
    </div>
  );
}
