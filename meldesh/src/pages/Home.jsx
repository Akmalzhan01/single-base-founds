import { Link } from 'react-router-dom';
import { Cake, CalendarDays, Flag, Gift, PencilLine, UserPlus, Users } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useLoad } from '../lib/useLoad';
import { ageRange, contestTone } from '../lib/contest';
import { fmtShort } from '../lib/format';
import { CountdownChip } from '../components/Countdown';
import { ErrorBox, Loading, Pill } from '../components/ui';
import Scene from '../components/Scene';

const STEPS = [
  { key: 'home.how1', icon: UserPlus, bg: 'bg-sky-tint', fg: 'text-sky-dark' },
  { key: 'home.how2', icon: PencilLine, bg: 'bg-sun-tint', fg: 'text-saffron-dark' },
  { key: 'home.how3', icon: Gift, bg: 'bg-felt-tint', fg: 'text-felt-ink' },
];

const EDGE = { live: 'border-sun shadow-[0_6px_0_var(--color-sun-dark)]', open: 'shadow-[0_6px_0_var(--color-line)]', soon: 'shadow-[0_6px_0_var(--color-line)]', done: 'shadow-[0_6px_0_var(--color-line)] opacity-90' };

export function ContestCard({ c, i, onChange }) {
  const { t, to, lang } = useI18n();
  const st = contestTone(c);
  const ages = ageRange(c, t);
  return (
    <Link
      to={to(`/c/${c._id}`)}
      style={{ animationDelay: `${0.1 + i * 0.07}s` }}
      className={`rise panel group block overflow-hidden text-ink no-underline transition-transform duration-150 hover:-translate-y-1 active:translate-y-0.5 ${EDGE[st.tone]}`}
    >
      {c.image && <img src={c.image} alt="" className="aspect-[2/1] w-full object-cover" loading="lazy" />}
      <div className="p-5">
        <Pill tone={st.tone}>{t(st.key)}</Pill>
        <h3 className="mt-3 text-[1.55rem] group-hover:text-felt-ink">{c.title}</h3>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[15px] font-bold text-muted">
          {c.startsAt && (
            <li className="flex items-center gap-1.5 tnum"><CalendarDays className="size-4 text-sky" aria-hidden />{t('stage.window', { a: fmtShort(c.startsAt, lang), b: fmtShort(c.endsAt, lang) })}</li>
          )}
          {ages && <li className="flex items-center gap-1.5"><Cake className="size-4 text-saffron-dark" aria-hidden />{ages}</li>}
          <li className="flex items-center gap-1.5"><Flag className="size-4 text-berry" aria-hidden />{t('contest.stages', { n: c.stageCount })}</li>
          <li className="flex items-center gap-1.5"><Users className="size-4 text-felt" aria-hidden />{t('contest.participants', { n: c.participants })}</li>
        </ul>
        {c.times?.length > 0 && <div className="mt-3"><CountdownChip times={c.times} onChange={onChange} /></div>}
      </div>
    </Link>
  );
}

// Мелдештердин тизмеси: азыркылары жогоруда, бүткөндөрү өзүнчө
export function ContestList({ heading = true }) {
  const { t, lang, errText } = useI18n();
  const { data, error, loading, reload } = useLoad(() => api('/contests', { lang }).then((r) => r.data), [lang]);
  const active = (data || []).filter((c) => contestTone(c).tone !== 'done');
  const past = (data || []).filter((c) => contestTone(c).tone === 'done');
  return (
    <section className="wrap grid gap-5">
      {heading && <h2 className="text-[1.9rem]">{t('home.list')}</h2>}
      {loading && !data && <Loading />}
      {error && <ErrorBox text={errText(error)} onRetry={reload} retryLabel={t('common.retry')} />}
      {data && !data.length && <p className="panel p-6 text-muted">{t('home.empty')}</p>}
      {active.map((c, i) => <ContestCard key={c._id} c={c} i={i} onChange={() => reload({ silent: true })} />)}
      {past.length > 0 && <h2 className="mt-6 text-2xl">{t('home.past')}</h2>}
      {past.map((c, i) => <ContestCard key={c._id} c={c} i={active.length + i} />)}
    </section>
  );
}

export default function Home() {
  const { t } = useI18n();
  return (
    <>
      <Scene />
      <section className="wrap pt-8 pb-8">
        <h1 className="rise text-[2.5rem] sm:text-[3.2rem]">{t('home.title')}</h1>
        <p className="rise rise-2 mt-3 max-w-[34rem] text-[1.15rem] font-bold text-muted">{t('home.lead')}</p>
        <ol className="mt-6 grid gap-3 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.key} className={`rise rise-${i + 2} flex items-center gap-3 rounded-[20px] p-3 sm:flex-col sm:items-start sm:p-4 ${s.bg}`}>
              <span className={`relative grid size-12 flex-none place-items-center rounded-2xl bg-white ${s.fg}`}>
                <s.icon className="size-6" aria-hidden />
                <span className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-pine text-[13px] font-black text-white">{i + 1}</span>
              </span>
              <span className="font-extrabold leading-snug">{t(s.key)}</span>
            </li>
          ))}
        </ol>
      </section>
      <ContestList />
    </>
  );
}
