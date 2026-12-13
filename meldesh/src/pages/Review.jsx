import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, X } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/useLoad';
import { ErrorBox, Loading } from '../components/ui';
import { QuestionImage } from './Stage';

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
      <Link to={to(`/c/${data.contest._id}`)} className="inline-flex min-h-10 items-center gap-1.5 font-extrabold text-sky-dark no-underline hover:text-ink">
        <ArrowLeft className="size-5" aria-hidden />{data.contest.title}
      </Link>
      <h1 className="mt-2 text-[2.2rem]">{data.stage.title}</h1>
      <p className="mt-2 text-lg font-bold tnum">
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
                  className={`grid size-9 flex-none place-items-center rounded-full ${right ? 'bg-felt text-white' : 'bg-danger-tint text-danger'}`}
                  aria-label={right ? t('review.correct') : t('review.yours')}
                >
                  {right ? <Check className="size-4" strokeWidth={3} /> : <X className="size-4" strokeWidth={3} />}
                </span>
                <p className="whitespace-pre-line pt-0.5 font-extrabold"><span className="text-muted tnum">{i + 1}. </span>{q.text}</p>
              </div>
              <QuestionImage src={q.image} />
              <ul className="mt-4 grid gap-2">
                {q.options.map((o) => {
                  const mine = o._id === q.chosen;
                  return (
                    <li
                      key={o._id}
                      className={`rounded-2xl border-2 px-3 py-2 font-bold ${
                        o.correct ? 'border-felt bg-felt-tint' : mine ? 'border-[#F2C3CA] bg-danger-tint' : 'border-line'
                      }`}
                    >
                      <span className="whitespace-pre-line">{o.text}</span>
                      {(o.correct || mine) && (
                        <span className={`mt-0.5 block text-[13px] font-extrabold ${o.correct ? 'text-felt-ink' : 'text-danger'}`}>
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
