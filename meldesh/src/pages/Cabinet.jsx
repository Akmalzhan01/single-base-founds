import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Award, Cake, ChevronDown, Crown, Download, Flag, Gift, ListChecks, LogOut, Medal, Phone, Settings, Trophy } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/useLoad';
import { fmtPhone, fmtShort } from '../lib/format';
import { Coin } from '../components/Coin';
import { ErrorBox, Field, FormError, Loading, PasswordInput, Spinner } from '../components/ui';
import StageRoute from '../components/StageRoute';
import BirthDatePicker from '../components/BirthDatePicker';
import { OverallCard } from './Contest';
import { CountdownChip } from '../components/Countdown';
import { useCountUp } from '../components/Celebrate';
import { DiplomaThumb } from '../components/Diploma';

const AVATAR = ['bg-sky', 'bg-felt', 'bg-berry', 'bg-sun'];

function Profile({ open, onToggle }) {
  const { t, errText } = useI18n();
  const { me, setMe } = useAuth();
  const [form, setForm] = useState({ firstName: me.firstName, lastName: me.lastName, birthDate: me.birthDate || '', currentPassword: '', newPassword: '' });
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
    <section id="profile" className="panel scroll-mt-24 overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex min-h-16 w-full items-center gap-3 px-5 text-left font-display text-[1.3rem] font-black"
      >
        <span className="grid size-10 place-items-center rounded-2xl bg-sky-tint text-sky-dark"><Settings className="size-5" aria-hidden /></span>
        <span className="flex-1">{t('cabinet.profile')}</span>
        <ChevronDown className={`size-6 text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <form onSubmit={submit} className="grid gap-4 border-t-2 border-line p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('auth.firstName')}><input className="input" required maxLength={60} value={form.firstName} onChange={set('firstName')} /></Field>
            <Field label={t('auth.lastName')}><input className="input" required maxLength={60} value={form.lastName} onChange={set('lastName')} /></Field>
          </div>
          <BirthDatePicker label={t('auth.birthDate')} value={form.birthDate} onChange={(v) => setForm({ ...form, birthDate: v })} />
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
            {msg.ok && <span className="text-sm font-bold text-felt-ink" role="status">{msg.ok}</span>}
          </div>
        </form>
      )}
    </section>
  );
}

// Тыйындар: жалпы саны, эрежеси жана тарыхы
function Coins({ c }) {
  const { t, lang } = useI18n();
  const { setMe } = useAuth();
  const [all, setAll] = useState(false);
  const n = useCountUp(c.balance, 1000);
  useEffect(() => { setMe((m) => (m ? { ...m, coins: c.balance } : m)); }, [c.balance, setMe]);
  const list = all ? c.history : c.history.slice(0, 5);
  return (
    <section id="coins" className="rise rise-2 panel mt-5 scroll-mt-24 overflow-hidden border-sun">
      <div className="flex items-center gap-4 bg-sun-tint px-5 py-4">
        <Coin className="coin-flip size-14 flex-none" />
        <div className="min-w-0 flex-1">
          <h2 className="text-[1.25rem] leading-tight">{t('coins.title')}</h2>
          <p className="font-display text-[2.3rem] font-black leading-none text-pine tnum">{n}</p>
        </div>
      </div>
      <p className="border-y-2 border-line bg-wool px-5 py-3 text-[14.5px] font-bold text-muted">
        {t('coins.rules')}
      </p>
      {c.history.length ? (
        <>
          <h3 className="px-5 pt-4 text-[1.05rem]">{t('coins.history')}</h3>
          <ul className="divide-y-2 divide-line px-5">
            {list.map((x) => (
              <li key={x._id} className="flex items-center gap-3 py-3">
                <span className={`grid size-10 flex-none place-items-center rounded-2xl ${x.kind === 'admin' ? 'bg-berry-tint text-berry' : 'bg-felt-tint text-felt'}`}>
                  {x.kind === 'admin' ? <Gift className="size-5" aria-hidden /> : <Medal className="size-5" aria-hidden />}
                </span>
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="block truncate font-extrabold">{x.kind === 'admin' ? x.note || t('coins.gift') : x.contest || '—'}</span>
                  <span className="block text-[13.5px] font-bold text-muted">
                    {x.kind === 'stage' && x.stage ? `${x.stage}, ` : ''}{fmtShort(x.at, lang)}
                  </span>
                </span>
                <span className={`font-display text-[1.2rem] font-black tnum ${x.amount < 0 ? 'text-berry-dark' : 'text-felt-ink'}`}>
                  {x.amount > 0 ? '+' : ''}{x.amount}
                </span>
              </li>
            ))}
          </ul>
          {!all && c.history.length > 5 && (
            <div className="px-5 pb-4"><button type="button" className="btn btn-sm btn-ghost w-full" onClick={() => setAll(true)}>{t('coins.more')}</button></div>
          )}
        </>
      ) : <p className="px-5 py-4 font-bold text-muted">{t('coins.empty')}</p>}
    </section>
  );
}

// Бүткөн этаптардын дипломдору: ар бир этап жабылганда жаңысы кошулат
function Diplomas({ contests }) {
  const { t, to, lang } = useI18n();
  const { me } = useAuth();
  const items = contests.flatMap((c) => (c.certificates === false ? [] : c.stages
    .filter((s) => s.phase === 'ended' && s.my?.state === 'done')
    .map((s) => ({ s, c }))))
    .sort((a, b) => new Date(b.s.endsAt) - new Date(a.s.endsAt));
  if (!items.length) return null;
  const name = `${me.firstName} ${me.lastName}`;
  return (
    <section id="diplomas" className="mt-8 scroll-mt-20">
      <h2 className="flex items-center gap-2 text-[1.8rem]"><Award className="size-7 flex-none text-saffron-dark" aria-hidden />{t('cabinet.diplomas')}</h2>
      <p className="mt-1 mb-4 font-bold text-muted">{t('cabinet.diplomasLead')}</p>
      <ul className="grid gap-4 sm:grid-cols-2">
        {items.map(({ s, c }) => {
          const href = `/api/meldesh/stages/${s._id}/certificate?lang=${lang}`;
          const winner = s.my.rank >= 1 && s.my.rank <= 3;
          return (
            <li key={s._id} className="panel p-3">
              <a href={href} download className="diploma-link block" aria-label={t(winner ? 'cert.diploma' : 'cert.certificate')}>
                <DiplomaThumb rank={s.my.rank} name={name} />
              </a>
              <p className="mt-3 truncate text-[14px] font-extrabold text-muted">{c.title}</p>
              <h3 className="text-[1.15rem] leading-snug">{t('stage.n', { n: s.order })}: {s.title}</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={href} download className={`btn btn-sm ${winner ? 'btn-sun' : 'btn-primary'}`}>
                  <Download className="size-4" aria-hidden />{t('cabinet.download')}
                </a>
                <Link to={to(`/stage/${s._id}/review`)} className="btn btn-sm btn-ghost"><ListChecks className="size-4 text-sky" aria-hidden />{t('result.review')}</Link>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Stat({ icon: Icon, value, label, tone }) {
  const n = useCountUp(typeof value === 'number' ? value : 0, 900);
  return (
    <div className="flex flex-col items-center gap-1 rounded-[20px] bg-white/90 px-2 py-3 text-center">
      <Icon className={`size-6 ${tone}`} aria-hidden />
      <span className="font-display text-[1.6rem] font-black leading-none tnum">{typeof value === 'number' ? n : value}</span>
      <span className="text-[12.5px] font-extrabold leading-tight text-muted">{label}</span>
    </div>
  );
}

export default function Cabinet() {
  const { t, to, lang, errText } = useI18n();
  const { me, logout } = useAuth();
  const { hash } = useLocation();
  const { data, error, loading, reload } = useLoad(
    () => (me ? api('/cabinet', { lang }).then((r) => r.data) : Promise.resolve(null)),
    [lang, me?._id]
  );
  const [profileOpen, setProfileOpen] = useState(() => hash === '#profile');
  const profileRef = useRef(false);
  useEffect(() => {
    if (me && !me.birthDate && !profileRef.current) { profileRef.current = true; setProfileOpen(true); }
  }, [me]);
  useEffect(() => {
    if (['#profile', '#coins', '#diplomas'].includes(hash)) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }, [hash, data]);

  if (me === undefined) return <Loading />;
  if (!me) return <Navigate to={`${to('/login')}?next=${encodeURIComponent(to('/cabinet'))}`} replace />;

  const contests = data?.contests || [];
  const doneStages = contests.reduce((n, c) => n + c.stages.filter((s) => s.my?.state === 'done').length, 0);
  const ranks = contests.flatMap((c) => c.stages.map((s) => s.my?.rank).filter(Boolean));
  const best = ranks.length ? Math.min(...ranks) : null;
  const initials = `${me.firstName[0] || ''}${me.lastName[0] || ''}`.toUpperCase();
  const avatar = AVATAR[(me.firstName.charCodeAt(0) || 0) % AVATAR.length];

  return (
    <div className="wrap pt-6">
      {/* Баланын картасы */}
      <section className="rise relative overflow-hidden rounded-[28px] bg-gradient-to-br from-sky to-[#5DB4EE] p-5 text-white shadow-[0_6px_0_var(--color-sky-dark)]">
        <div className="pointer-events-none absolute -top-10 -right-8 size-40 rounded-full bg-white/15" aria-hidden />
        <div className="pointer-events-none absolute -bottom-14 left-24 size-32 rounded-full bg-white/10" aria-hidden />
        <div className="relative flex items-center gap-4">
          <span className={`avatar-hi grid size-[4.5rem] flex-none place-items-center rounded-full border-4 border-white text-[1.7rem] font-black ${avatar}`} aria-hidden>
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-extrabold text-white/85">{t('cabinet.hello', { name: me.firstName })}</p>
            <h1 className="truncate text-[1.75rem] leading-tight text-white">{me.firstName} {me.lastName}</h1>
            <div className="mt-1.5 flex flex-wrap gap-1.5 text-[14px] font-extrabold">
              {me.age !== null && me.age !== undefined && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5"><Cake className="size-4" aria-hidden />{t('age.n', { n: me.age })}</span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 tnum"><Phone className="size-3.5" aria-hidden />{fmtPhone(me.phone)}</span>
            </div>
          </div>
        </div>
        <div className="relative mt-5 grid grid-cols-3 gap-2 text-ink">
          <Stat icon={Flag} value={contests.length} label={t('cabinet.statContests')} tone="text-berry" />
          <Stat icon={Medal} value={doneStages} label={t('cabinet.statStages')} tone="text-felt" />
          <Stat icon={Crown} value={best ?? '—'} label={t('cabinet.statBest')} tone="text-saffron-dark" />
        </div>
      </section>

      {data?.coins && <Coins c={data.coins} />}

      <Diplomas contests={contests} />

      {!me.birthDate && (
        <button
          type="button"
          onClick={() => { setProfileOpen(true); document.getElementById('profile')?.scrollIntoView({ behavior: 'smooth' }); }}
          className="mt-4 flex w-full items-center gap-3 rounded-[20px] border-2 border-sun bg-sun-tint p-4 text-left font-extrabold text-pine"
        >
          <Cake className="size-7 flex-none text-saffron-dark" aria-hidden />{t('cabinet.needBirthDate')}
        </button>
      )}

      <section className="mt-8">
        <h2 className="mb-4 text-[1.8rem]">{t('cabinet.myContests')}</h2>
        {loading && !data && <Loading />}
        {error && <ErrorBox text={errText(error)} onRetry={reload} retryLabel={t('common.retry')} />}
        {data && !contests.length && (
          <div className="panel grid justify-items-center gap-3 p-7 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-sun-tint"><Trophy className="size-8 text-saffron-dark" aria-hidden /></span>
            <p className="font-bold text-muted">{t('cabinet.none')}</p>
            <Link to={to('/contests')} className="btn btn-primary">{t('cabinet.browse')}</Link>
          </div>
        )}
        <div className="grid gap-5">
          {contests.map((c) => (
            <article key={c._id} className="panel overflow-hidden">
              <header className="flex items-center gap-3 border-b-2 border-line bg-wool px-5 py-4">
                {c.image
                  ? <img src={c.image} alt="" className="size-12 flex-none rounded-2xl object-cover" />
                  : <span className="grid size-12 flex-none place-items-center rounded-2xl bg-felt-tint"><Flag className="size-6 text-felt" aria-hidden /></span>}
                <Link to={to(`/c/${c._id}`)} className="min-w-0 flex-1 font-display text-[1.25rem] font-black leading-snug text-ink no-underline hover:text-felt-ink">
                  {c.title}
                </Link>
                <Link to={to(`/c/${c._id}/rating`)} className="btn btn-sm btn-ghost flex-none" aria-label={t('contest.rating')}>
                  <Trophy className="size-4 text-saffron-dark" aria-hidden /><span className="max-sm:hidden">{t('contest.rating')}</span>
                </Link>
              </header>
              <div className="p-5" style={{ '--map-bg': '#fff' }}>
                {c.stages.length > 0 && <div className="mb-4"><CountdownChip times={c.stages} onChange={() => reload({ silent: true })} /></div>}
                {c.overall && <div className="mb-4"><OverallCard c={c} /></div>}
                {c.stages.length
                  ? <StageRoute stages={c.stages} groupByAge={c.groupByAge} certificates={c.certificates} contest={c} />
                  : <p className="text-muted">{t('contest.noStages')}</p>}
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="mt-8 grid gap-3">
        <Profile open={profileOpen} onToggle={() => setProfileOpen((v) => !v)} />
        <button type="button" onClick={logout} className="btn btn-ghost w-full text-berry-dark">
          <LogOut className="size-5" aria-hidden />{t('nav.logout')}
        </button>
      </div>
    </div>
  );
}
