import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { Field, FormError, PasswordInput, Spinner } from '../components/ui';
import BirthDatePicker from '../components/BirthDatePicker';
import Camel from '../components/Camel';

// Кирген соң кайтуучу дарек — сайттын ичинде гана
const safeNext = (v) => (v && v.startsWith('/') && !v.startsWith('//') ? v : null);

function useAfterAuth() {
  const [params] = useSearchParams();
  const { to } = useI18n();
  const navigate = useNavigate();
  const next = safeNext(params.get('next'));
  return {
    next,
    go: () => navigate(next || to('/cabinet'), { replace: true }),
  };
}

function AuthShell({ title, lead, children }) {
  return (
    <div className="wrap max-w-md pt-8">
      <Camel className="rise mb-2 w-20" walking={false} />
      <h1 className="rise text-[2.3rem]">{title}</h1>
      {lead && <p className="rise rise-2 mt-2 font-bold text-muted">{lead}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
}

export function Login() {
  const { t, to, errText } = useI18n();
  const { me, setMe } = useAuth();
  const { next, go } = useAfterAuth();
  const [form, setForm] = useState({ phone: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { if (me) go(); }, [me]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api('/auth/login', { method: 'POST', body: form });
      setMe(r.data);
    } catch (err) {
      setError(errText(err));
      setBusy(false);
    }
  };

  return (
    <AuthShell title={t('auth.loginTitle')}>
      <form onSubmit={submit} className="grid gap-4">
        <Field label={t('auth.phone')}>
          <input
            className="input tnum" type="tel" inputMode="tel" autoComplete="tel" required placeholder="0555 123 456"
            value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </Field>
        <Field label={t('auth.password')}>
          <PasswordInput
            autoComplete="current-password" required showLabel={t('auth.show')} hideLabel={t('auth.hide')}
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </Field>
        <FormError text={error} />
        <button type="submit" className="btn btn-primary mt-1" disabled={busy}>{busy && <Spinner />}{t('auth.login')}</button>
      </form>
      <p className="mt-6 text-center font-bold">
        {t('auth.noAccount')}{' '}
        <Link to={`${to('/register')}${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-black text-sky-dark">{t('auth.signup')}</Link>
      </p>
      <p className="mt-4 text-center text-sm text-muted">{t('auth.forgot')}</p>
    </AuthShell>
  );
}

export function Register() {
  const { t, to, errText } = useI18n();
  const { me, setMe } = useAuth();
  const { next, go } = useAfterAuth();
  const [form, setForm] = useState({ firstName: '', lastName: '', birthDate: '', phone: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { if (me) go(); }, [me]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api('/auth/register', { method: 'POST', body: form });
      setMe(r.data);
    } catch (err) {
      setError(errText(err));
      setBusy(false);
    }
  };

  return (
    <AuthShell title={t('auth.signupTitle')} lead={t('auth.signupLead')}>
      <form onSubmit={submit} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('auth.firstName')}>
            <input className="input" autoComplete="given-name" required maxLength={60} value={form.firstName} onChange={set('firstName')} />
          </Field>
          <Field label={t('auth.lastName')}>
            <input className="input" autoComplete="family-name" required maxLength={60} value={form.lastName} onChange={set('lastName')} />
          </Field>
        </div>
        <BirthDatePicker label={t('auth.birthDate')} value={form.birthDate} onChange={(v) => setForm({ ...form, birthDate: v })} />
        <Field label={t('auth.phone')} hint={t('auth.phoneHint')}>
          <input
            className="input tnum" type="tel" inputMode="tel" autoComplete="tel" required placeholder="0555 123 456"
            value={form.phone} onChange={set('phone')}
          />
        </Field>
        <Field label={t('auth.password')} hint={t('auth.passwordHint')}>
          <PasswordInput
            autoComplete="new-password" required minLength={6} showLabel={t('auth.show')} hideLabel={t('auth.hide')}
            value={form.password} onChange={set('password')}
          />
        </Field>
        <FormError text={error} />
        <button type="submit" className="btn btn-primary mt-1" disabled={busy}>{busy && <Spinner />}{t('auth.signup')}</button>
      </form>
      <p className="mt-6 text-center font-bold">
        {t('auth.haveAccount')}{' '}
        <Link to={`${to('/login')}${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-black text-sky-dark">{t('auth.login')}</Link>
      </p>
    </AuthShell>
  );
}
