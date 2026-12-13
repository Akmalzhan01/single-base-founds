import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/useLoad';
import { fmtClock } from '../lib/format';
import { ErrorBox, Loading } from '../components/ui';
import NotFound from './NotFound';

function Row({ r, youLabel }) {
  const podium = r.rank <= 3;
  return (
    <li className={`grid grid-cols-[2.5rem_1fr_auto] items-center gap-3 px-4 py-3 ${r.me ? 'bg-felt-tint' : ''}`}>
      <span
        className={`grid size-9 place-items-center rounded-full text-[15px] font-bold tnum ${
          podium ? 'bg-saffron text-pine' : 'text-muted'
        }`}
      >
        {r.rank}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium">{r.name}</span>
        {r.me && <span className="text-xs font-semibold text-felt-ink">{youLabel}</span>}
      </span>
      <span className="text-right tnum">
        <span className="block font-semibold">{r.score}<span className="font-normal text-muted">/{r.maxScore}</span></span>
        <span className="block text-xs text-muted">{fmtClock(r.durationMs)}</span>
      </span>
    </li>
  );
}

export default function Rating() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get('stage') || 'overall';
  const { t, to, lang, errText } = useI18n();
  const { me } = useAuth();

  const contest = useLoad(() => api(`/contests/${id}`, { lang }).then((r) => r.data), [id, lang]);
  const ranking = useLoad(
    () => api(`/contests/${id}/ranking?stage=${tab}`).then((r) => r.data),
    [id, tab, me?._id]
  );

  if (contest.error?.status === 404) return <NotFound />;
  if (!contest.data) return contest.error
    ? <div className="wrap py-10"><ErrorBox text={errText(contest.error)} onRetry={contest.reload} retryLabel={t('common.retry')} /></div>
    : <Loading />;

  const c = contest.data;
  const tabs = [{ id: 'overall', label: t('rating.overall') }, ...c.stages.map((s) => ({ id: s._id, label: t('stage.n', { n: s.order }) }))];
  const data = ranking.data;
  const meVisible = data?.rows.some((r) => r.me);

  return (
    <div className="wrap pt-6">
      <Link to={to(`/c/${id}`)} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted no-underline hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />{c.title}
      </Link>
      <h1 className="mt-2 text-[2.1rem]">{t('contest.rating')}</h1>

      {tabs.length > 1 && (
        <div className="-mx-4 mt-4 overflow-x-auto px-4" role="tablist">
          <div className="flex w-max gap-2">
            {tabs.map((x) => (
              <button
                key={x.id}
                type="button"
                role="tab"
                aria-selected={tab === x.id}
                onClick={() => setParams(x.id === 'overall' ? {} : { stage: x.id }, { replace: true })}
                className={`min-h-10 rounded-full px-4 text-sm font-semibold ${
                  tab === x.id ? 'bg-pine text-white' : 'border border-line bg-white text-muted hover:text-ink'
                }`}
              >
                {x.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {data?.me && (
        <p className="mt-5 rounded-2xl bg-felt-tint px-4 py-3 font-medium text-felt-ink">
          {t('rating.yourPlace', { rank: data.me.rank, total: data.total })}
        </p>
      )}

      <div className="panel mt-4 overflow-hidden">
        {ranking.loading && !data && <Loading />}
        {ranking.error && <div className="p-4"><ErrorBox text={errText(ranking.error)} onRetry={ranking.reload} retryLabel={t('common.retry')} /></div>}
        {data && !data.rows.length && <p className="p-6 text-muted">{t('rating.empty')}</p>}
        {data && data.rows.length > 0 && (
          <ol className="divide-y divide-line">
            {data.rows.map((r) => <Row key={`${r.rank}-${r.name}`} r={r} youLabel={t('rating.you')} />)}
          </ol>
        )}
      </div>
      {data && !meVisible && data.me && (
        <ol className="panel mt-3 overflow-hidden"><Row r={data.me} youLabel={t('rating.you')} /></ol>
      )}
      {data && data.total > data.rows.length && (
        <p className="mt-3 text-center text-sm text-muted">{t('rating.limited', { n: data.rows.length })}</p>
      )}
    </div>
  );
}
