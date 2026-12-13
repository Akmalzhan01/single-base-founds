import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, X } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/useLoad';
import { ErrorBox, Loading } from '../components/ui';

export default function Review() {
  const { id } = useParams();
  const { t, to, lang, errText } = useI18n();
  const { me } = useAuth();
  const { data, error, loading } = useLoad(
    () => (me ? api(`/stages/${id}/review`, { lang }).then((r) => r.data) : Promise.resolve(null)),
    [id, lang, me?._id]
  );

  if (me === undefined || (loading && !data)) return <Loading />;
  if (!me) return <Navigate to={`${to('/login')}?next=${encodeURIComponent(to(`/stage/${id}/review`))}`} replace />;
  if (error) return <div className="wrap py-10"><ErrorBox text={errText(error)} /></div>;

  const r = data.result;
  return (
    <div className="wrap pt-6">
      <Link to={to(`/c/${data.contest._id}`)} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted no-underline hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />{data.contest.title}
      </Link>
      <h1 className="mt-2 text-[2rem] leading-tight">{data.stage.title}</h1>
      <p className="mt-2 text-lg tnum">
        <strong className="text-felt-ink">{r.score}/{r.maxScore}</strong>{' '}
        <span className="text-muted">({t('result.correct')}: {r.correctCount}/{r.total})</span>
      </p>

      <ol className="mt-8 grid gap-5">
        {data.questions.map((q, i) => {
          const right = q.options.find((o) => o._id === q.chosen)?.correct;
          return (
            <li key={q._id} className="panel p-5">
              <div className="flex gap-3">
                <span
                  className={`grid size-8 flex-none place-items-center rounded-full ${right ? 'bg-felt-ink text-white' : 'bg-danger-tint text-danger'}`}
                  aria-label={right ? t('review.correct') : t('review.yours')}
                >
                  {right ? <Check className="size-4" strokeWidth={3} /> : <X className="size-4" strokeWidth={3} />}
                </span>
                <p className="whitespace-pre-line pt-0.5 font-medium"><span className="text-muted tnum">{i + 1}. </span>{q.text}</p>
              </div>
              <ul className="mt-4 grid gap-2">
                {q.options.map((o) => {
                  const mine = o._id === q.chosen;
                  return (
                    <li
                      key={o._id}
                      className={`rounded-xl border px-3 py-2 ${
                        o.correct ? 'border-felt-ink bg-felt-tint' : mine ? 'border-[#EBC4C0] bg-danger-tint' : 'border-line'
                      }`}
                    >
                      <span className="whitespace-pre-line">{o.text}</span>
                      {(o.correct || mine) && (
                        <span className={`mt-0.5 block text-xs font-semibold ${o.correct ? 'text-felt-ink' : 'text-danger'}`}>
                          {[mine && t('review.yours'), o.correct && t('review.correct')].filter(Boolean).join(', ')}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              {!q.chosen && <p className="mt-2 text-sm text-muted">{t('review.noAnswer')}</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
