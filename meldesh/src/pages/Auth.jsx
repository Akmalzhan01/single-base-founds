import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { Field, FormError, PasswordInput, Spinner } from '../components/ui';
import BirthDatePicker from '../components/BirthDatePicker';
import Mascot from '../components/Mascot';
import { gsap, reduced, shake } from '../lib/motion';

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

// Маскот форма менен "сүйлөшөт": кайсы талаада турганына, катага, ийгиликке жараша
const lookOf = (el) => Math.max(-1, Math.min(1, (el?.value || '').length / 12 - 0.9));
const wait = (ms) => new Promise((r) => { setTimeout(r, reduced() ? 0 : ms); });

function useBuddy(hiKey) {
  const { t } = useI18n();
  const [focus, setFocus] = useState(null);
  const [filled, setFilled] = useState(false);
  const [look, setLook] = useState(0);
  const [peek, setPeek] = useState(false);
  const [event, setEvent] = useState(null);
  const [beat, setBeat] = useState(0);
  const fire = (e) => { setEvent(e); setBeat((b) => b + 1); };
  const bind = (name) => ({
    onFocus: (e) => { setFocus(name); setLook(lookOf(e.target)); setFilled(Boolean(e.target.value)); },
    onBlur: () => setFocus((f) => (f === name ? null : f)),
    onInput: (e) => {
      setLook(lookOf(e.target));
      setFilled(Boolean(e.target.value));
      if (event === 'sad' || event === 'nod') setEvent(null);
    },
  });
  let mood = 'idle';
  let say = t(hiKey);
  if (event === 'happy') { mood = 'happy'; say = t('mascot.success'); }
  else if (event === 'sad') { mood = 'sad'; say = t('mascot.error'); }
  else if (event === 'think') { mood = 'think'; say = t('mascot.think'); }
  else if (focus === 'password') { mood = peek ? 'peek' : 'shy'; say = t(peek ? 'mascot.peek' : 'mascot.password'); }
  else if (focus === 'birth') { mood = 'look'; say = t('mascot.birth'); }
  else if (focus === 'phone') { mood = 'look'; say = t('mascot.phone'); }
  else if (focus) { mood = 'look'; say = t(filled ? 'mascot.name' : 'mascot.nameAsk'); }
  else if (event === 'nod') { mood = 'nod'; say = t('mascot.nice'); }
  return { mood, look, beat, say, bind, fire, setPeek, setFocus };
}

// Чоң маскот экрандан чыгып кетсе (телефондо сырсөзгө түшкөндө), бурчта кичинеси калат
function useOffscreen(ref) {
  const [off, setOff] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([e]) => setOff(!e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return off;
}

function AuthShell({ title, lead, buddy, children }) {
  const big = useRef(null);
  const off = useOffscreen(big);
  const mini = useRef(null);
  useEffect(() => {
    if (off && mini.current && !reduced()) {
      gsap.fromTo(mini.current, { y: 90, opacity: 0, rotation: 12 }, { y: 0, opacity: 1, rotation: 0, duration: 0.5, ease: 'back.out(1.8)' });
    }
  }, [off]);
  return (
    <div className="wrap max-w-md pt-4">
      <div ref={big}><Mascot className="rise w-32 sm:w-36" mood={buddy.mood} look={buddy.look} beat={buddy.beat} bubble={buddy.say} /></div>
      {off && (
        <div ref={mini} aria-hidden className="pointer-events-none fixed right-2 bottom-[calc(env(safe-area-inset-bottom)+5.2rem)] z-30 md:right-6 md:bottom-6">
          <Mascot className="w-24" side="left" lift="mb-12" mood={buddy.mood} look={buddy.look} beat={buddy.beat} bubble={buddy.say} />
        </div>
      )}
      <h1 className="rise mt-1 text-[2.3rem]">{title}</h1>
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
  const buddy = useBuddy('mascot.hiLogin');
  const formRef = useRef(null);

  useEffect(() => { if (me) go(); }, [me]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    buddy.setFocus(null);
    buddy.fire('think');
    try {
      const r = await api('/auth/login', { method: 'POST', body: form });
      buddy.fire('happy');
      await wait(1100);
      setMe(r.data);
    } catch (err) {
      setError(errText(err));
      setBusy(false);
      buddy.fire('sad');
      shake(formRef.current);
    }
  };

  return (
    <AuthShell title={t('auth.loginTitle')} buddy={buddy}>
      <form ref={formRef} onSubmit={submit} className="grid gap-4">
        <Field label={t('auth.phone')}>
          <input
            className="input tnum" type="tel" inputMode="tel" autoComplete="tel" required placeholder="0555 123 456"
            value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} {...buddy.bind('phone')}
          />
        </Field>
        <Field label={t('auth.password')}>
          <PasswordInput
            autoComplete="current-password" required showLabel={t('auth.show')} hideLabel={t('auth.hide')} onShowChange={buddy.setPeek}
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} {...buddy.bind('password')}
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
  const buddy = useBuddy('mascot.hiSignup');
  const formRef = useRef(null);

  useEffect(() => { if (me) go(); }, [me]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    buddy.setFocus(null);
    buddy.fire('think');
    try {
      const r = await api('/auth/register', { method: 'POST', body: form });
      buddy.fire('happy');
      await wait(1300);
      setMe(r.data);
    } catch (err) {
      setError(errText(err));
      setBusy(false);
      buddy.fire('sad');
      shake(formRef.current);
    }
  };

  return (
    <AuthShell title={t('auth.signupTitle')} lead={t('auth.signupLead')} buddy={buddy}>
      <form ref={formRef} onSubmit={submit} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('auth.firstName')}>
            <input className="input" autoComplete="given-name" required maxLength={60} value={form.firstName} onChange={set('firstName')} {...buddy.bind('firstName')} />
          </Field>
          <Field label={t('auth.lastName')}>
            <input className="input" autoComplete="family-name" required maxLength={60} value={form.lastName} onChange={set('lastName')} {...buddy.bind('lastName')} />
          </Field>
        </div>
        <div onFocus={() => buddy.setFocus('birth')} onBlur={() => buddy.setFocus(null)}>
          <BirthDatePicker
            label={t('auth.birthDate')} value={form.birthDate}
            onChange={(v) => { setForm({ ...form, birthDate: v }); if (v) { buddy.setFocus(null); buddy.fire('nod'); } }}
          />
        </div>
        <Field label={t('auth.phone')} hint={t('auth.phoneHint')}>
          <input
            className="input tnum" type="tel" inputMode="tel" autoComplete="tel" required placeholder="0555 123 456"
            value={form.phone} onChange={set('phone')} {...buddy.bind('phone')}
          />
        </Field>
        <Field label={t('auth.password')} hint={t('auth.passwordHint')}>
          <PasswordInput
            autoComplete="new-password" required minLength={6} showLabel={t('auth.show')} hideLabel={t('auth.hide')} onShowChange={buddy.setPeek}
            value={form.password} onChange={set('password')} {...buddy.bind('password')}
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
