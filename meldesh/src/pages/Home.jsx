import { Link } from 'react-router-dom';
import { CalendarDays, Flag, Users } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useLoad } from '../lib/useLoad';
import { contestTone } from '../lib/contest';
import { fmtDate } from '../lib/format';
import { ErrorBox, Loading, Pill } from '../components/ui';

function ContestCard({ c }) {
  const { t, to, lang } = useI18n();
  const st = contestTone(c);
  return (
    <Link
      to={to(`/c/${c._id}`)}
      className={`panel group block overflow-hidden text-ink no-underline transition-colors hover:border-felt-ink ${st.tone === 'live' ? 'border-saffron ring-1 ring-saffron' : ''}`}
    >
      {c.image && <img src={c.image} alt="" className="aspect-[2/1] w-full object-cover" loading="lazy" />}
      <div className="p-5">
        <Pill tone={st.tone}>{t(st.key)}</Pill>
        <h2 className="mt-3 text-[1.45rem] leading-tight group-hover:text-felt-ink">{c.title}</h2>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          {c.startsAt && (
            <li className="flex items-center gap-1.5">
              <CalendarDays className="size-4" aria-hidden />
              {fmtDate(c.startsAt, lang)}
            </li>
          )}
          <li className="flex items-center gap-1.5"><Flag className="size-4" aria-hidden />{t('contest.stages', { n: c.stageCount })}</li>
          <li className="flex items-center gap-1.5"><Users className="size-4" aria-hidden />{t('contest.participants', { n: c.participants })}</li>
        </ul>
      </div>
    </Link>
  );
}

export default function Home() {
  const { t, lang, errText } = useI18n();
  const { data, error, loading, reload } = useLoad(() => api('/contests', { lang }).then((r) => r.data), [lang]);
  const active = (data || []).filter((c) => contestTone(c).tone !== 'done');
  const past = (data || []).filter((c) => contestTone(c).tone === 'done');

  return (
    <>
      <section className="wrap pt-10 pb-8">
        <h1 className="text-[2.4rem] leading-[1.08] sm:text-5xl">{t('home.title')}</h1>
        <p className="mt-4 max-w-[34rem] text-lg text-muted">{t('home.lead')}</p>
        <ol className="mt-7 grid gap-3">
          {['home.how1', 'home.how2', 'home.how3'].map((k, i) => (
            <li key={k} className="flex items-start gap-3">
              <span className="grid size-7 flex-none place-items-center rounded-full bg-felt-tint text-sm font-bold text-felt-ink">{i + 1}</span>
              <span className="pt-0.5">{t(k)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap grid gap-4">
        {loading && !data && <Loading />}
        {error && <ErrorBox text={errText(error)} onRetry={reload} retryLabel={t('common.retry')} />}
        {data && !data.length && <p className="panel p-6 text-muted">{t('home.empty')}</p>}
        {active.map((c) => <ContestCard key={c._id} c={c} />)}
        {past.length > 0 && <h2 className="mt-6 text-2xl">{t('home.past')}</h2>}
        {past.map((c) => <ContestCard key={c._id} c={c} />)}
      </section>
    </>
  );
}
