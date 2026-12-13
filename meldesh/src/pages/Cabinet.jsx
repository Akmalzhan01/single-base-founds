import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { LogOut, Trophy } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/useLoad';
import { fmtPhone } from '../lib/format';
import { ErrorBox, Field, FormError, Loading, PasswordInput, Spinner } from '../components/ui';
import StageRoute from '../components/StageRoute';
import GradePicker from '../components/GradePicker';
import Camel from '../components/Camel';
import { OverallCard } from './Contest';

function Profile() {
  const { t, errText } = useI18n();
  const { me, setMe } = useAuth();
  const [form, setForm] = useState({ firstName: me.firstName, lastName: me.lastName, grade: me.grade, currentPassword: '', newPassword: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ ok: '', err: '' });
  useEffect(() => { setMsg({ ok: '', err: '' }); }, [form]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api('/auth/me', { method: 'PUT', body: form });
      setMe(r.data);
      setForm((f) => ({ ...f, currentPassword: '', newPassword: '' }));
      setTimeout(() => setMsg({ ok: t('cabinet.saved'), err: '' }));
    } catch (err) {
      setMsg({ ok: '', err: errText(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="panel grid gap-4 p-5">
      <h2 className="text-[1.5rem]">{t('cabinet.profile')}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('auth.firstName')}><input className="input" required maxLength={60} value={form.firstName} onChange={set('firstName')} /></Field>
        <Field label={t('auth.lastName')}><input className="input" required maxLength={60} value={form.lastName} onChange={set('lastName')} /></Field>
      </div>
      <GradePicker label={t('auth.grade')} value={form.grade} onChange={(g) => setForm({ ...form, grade: g })} name="profile-grade" />
      <h3 className="mt-2 text-lg">{t('cabinet.changePassword')}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('cabinet.currentPassword')}>
          <PasswordInput autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} showLabel={t('auth.show')} hideLabel={t('auth.hide')} />
        </Field>
        <Field label={t('cabinet.newPassword')} hint={t('auth.passwordHint')}>
          <PasswordInput autoComplete="new-password" minLength={6} value={form.newPassword} onChange={set('newPassword')} showLabel={t('auth.show')} hideLabel={t('auth.hide')} />
        </Field>
      </div>
      <FormError text={msg.err} />
      <div className="flex items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy && <Spinner />}{t('cabinet.save')}</button>
        {msg.ok && <span className="text-sm font-medium text-felt-ink" role="status">{msg.ok}</span>}
      </div>
    </form>
  );
}

export default function Cabinet() {
  const { t, to, lang, errText } = useI18n();
  const { me, logout } = useAuth();
  const { data, error, loading, reload } = useLoad(
    () => (me ? api('/cabinet', { lang }).then((r) => r.data) : Promise.resolve(null)),
    [lang, me?._id]
  );

  if (me === undefined) return <Loading />;
  if (!me) return <Navigate to={`${to('/login')}?next=${encodeURIComponent(to('/cabinet'))}`} replace />;

  return (
    <div className="wrap pt-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Camel className="rise mb-1 w-20" />
          <h1 className="rise text-[2.3rem]">{t('cabinet.hello', { name: me.firstName })}</h1>
          <p className="mt-1 font-bold text-muted">{me.firstName} {me.lastName}{me.grade ? `, ${t('cabinet.gradeLine', { g: me.grade })}` : ''}</p>
          <p className="whitespace-nowrap text-muted tnum">{fmtPhone(me.phone)}</p>
        </div>
        <button type="button" onClick={logout} className="btn btn-sm btn-ghost mt-20 flex-none">
          <LogOut className="size-4" aria-hidden />{t('nav.logout')}
        </button>
      </div>

      <section className="mt-8">
        <h2 className="mb-4 text-[1.9rem]">{t('cabinet.myContests')}</h2>
        {loading && !data && <Loading />}
        {error && <ErrorBox text={errText(error)} onRetry={reload} retryLabel={t('common.retry')} />}
        {data && !data.contests.length && (
          <div className="panel p-6">
            <p className="text-muted">{t('cabinet.none')}</p>
            <Link to={to('/')} className="btn btn-primary mt-4">{t('cabinet.browse')}</Link>
          </div>
        )}
        <div className="grid gap-5">
          {data?.contests.map((c) => (
            <div key={c._id} className="panel p-5">
              <div className="mb-5 flex items-start justify-between gap-3">
                <Link to={to(`/c/${c._id}`)} className="font-display text-[1.35rem] font-black leading-snug text-ink no-underline hover:text-felt-ink">{c.title}</Link>
                <Link to={to(`/c/${c._id}/rating`)} className="btn btn-sm btn-ghost flex-none" aria-label={t('contest.rating')}>
                  <Trophy className="size-4 text-saffron-dark" aria-hidden /><span className="max-sm:hidden">{t('contest.rating')}</span>
                </Link>
              </div>
              {c.overall && <div className="mb-4"><OverallCard c={c} /></div>}
              {c.stages.length
                ? <StageRoute stages={c.stages} groupByGrade={c.groupByGrade} certificates={c.certificates} />
                : <p className="text-muted">{t('contest.noStages')}</p>}
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10"><Profile /></section>
    </div>
  );
}
