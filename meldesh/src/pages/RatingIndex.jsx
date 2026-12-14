import { Link, Navigate } from 'react-router-dom';
import { ChevronRight, Crown } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useLoad } from '../lib/useLoad';
import { contestTone } from '../lib/contest';
import { ErrorBox, Loading, Pill } from '../components/ui';

// Пастки менюдагы «Рейтинг»: мелдеш бирөө болсо — түз ошонун рейтингине, көп болсо — тандоо
export default function RatingIndex() {
  const { t, to, lang, errText } = useI18n();
  const { data, error, loading, reload } = useLoad(() => api('/contests', { lang }).then((r) => r.data), [lang]);

  if (data?.length === 1) return <Navigate to={to(`/c/${data[0]._id}/rating`)} replace />;
  return (
    <div className="wrap pt-8">
      <h1 className="rise flex items-center gap-2 text-[2.3rem]"><Crown className="size-9 text-sun" aria-hidden />{t('contest.rating')}</h1>
      <p className="mt-1 font-bold text-muted">{t('rating.pick')}</p>
      <div className="mt-5 grid gap-3">
        {loading && !data && <Loading />}
        {error && <ErrorBox text={errText(error)} onRetry={reload} retryLabel={t('common.retry')} />}
        {data && !data.length && <p className="panel p-6 text-muted">{t('home.empty')}</p>}
        {data && [...data].sort((x, y) => (contestTone(x).tone === 'done') - (contestTone(y).tone === 'done')).map((c) => {
          const st = contestTone(c);
          return (
            <Link key={c._id} to={to(`/c/${c._id}/rating`)} className="panel flex items-center gap-3 p-4 text-ink no-underline shadow-[0_5px_0_var(--color-line)] transition-transform active:translate-y-0.5">
              <span className="min-w-0 flex-1">
                <Pill tone={st.tone}>{t(st.key)}</Pill>
                <span className="mt-2 block font-display text-[1.25rem] font-black leading-snug">{c.title}</span>
              </span>
              <ChevronRight className="size-6 flex-none text-sky-dark" aria-hidden />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
