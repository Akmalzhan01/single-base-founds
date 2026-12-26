import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, X } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/useLoad';
import { ErrorBox, Loading } from '../components/ui';
import { Coin } from '../components/Coin';
import { QuestionImage } from './Stage';

// Ар бир суроо: баланын жообу, туурабы-катабы жана туура жооп (Google Form'догудай)
export function AnswerList({ questions }) {
  const { t, tx } = useI18n();
  return (
    <ol className="grid gap-4 text-left">
      {questions.map((q, i) => {
        const right = Boolean(q.options.find((o) => o._id === q.chosen)?.correct);
        return (
          <li
            key={q._id}
            className={`panel overflow-hidden border-l-[6px] ${right ? 'border-l-felt' : 'border-l-berry'}`}
          >
            <div className="flex items-start gap-3 p-4 pb-0">
              <p className="min-w-0 flex-1 whitespace-pre-line font-extrabold leading-snug">
                <span className="text-muted tnum">{i + 1}. </span>{tx(q)}
              </p>
              <span
                className={`flex flex-none items-center gap-1 rounded-full px-2.5 py-1 text-[14px] font-black tnum ${
                  right ? 'bg-felt-tint text-felt-ink' : 'bg-berry-tint text-berry-dark'
                }`}
              >
                {right ? <Check className="size-4" strokeWidth={3} aria-hidden /> : <X className="size-4" strokeWidth={3} aria-hidden />}
                {right ? `+${q.points}` : 0}<Coin className="size-4" />
              </span>
            </div>
            <div className="px-4"><QuestionImage src={q.image} /></div>
            <ul className="grid gap-2 p-4">
              {q.options.map((o) => {
                const mine = o._id === q.chosen;
                const tone = o.correct
                  ? 'border-felt bg-felt-tint'
                  : mine ? 'border-berry/50 bg-berry-tint' : 'border-line bg-white';
                return (
                  <li key={o._id} className={`flex items-center gap-3 rounded-2xl border-2 px-3 py-2.5 font-bold ${tone}`}>
                    {/* Тегерек — бала тандаган жооп толтурулган */}
                    <span
                      className={`grid size-6 flex-none place-items-center rounded-full border-[2.5px] ${
                        mine ? (o.correct ? 'border-felt' : 'border-berry') : 'border-[#A9C3D1]'
                      }`}
                      aria-hidden
                    >
                      {mine && <span className={`size-3 rounded-full ${o.correct ? 'bg-felt' : 'bg-berry'}`} />}
                    </span>
                    <span className="min-w-0 flex-1 whitespace-pre-line">
                      {tx(o)}
                      {(o.correct || mine) && (
                        <span className={`block text-[13px] font-extrabold ${o.correct ? 'text-felt-ink' : 'text-berry-dark'}`}>
                          {[mine && t('review.yours'), o.correct && t('review.correct')].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </span>
                    {o.correct && <Check className="size-5 flex-none text-felt" strokeWidth={3} aria-hidden />}
                    {mine && !o.correct && <X className="size-5 flex-none text-berry" strokeWidth={3} aria-hidden />}
                  </li>
                );
              })}
            </ul>
            {!q.chosen && <p className="-mt-2 px-4 pb-4 text-sm font-bold text-muted">{t('review.noAnswer')}</p>}
          </li>
        );
      })}
    </ol>
  );
}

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
  // Барак түз ачылганда: бала таанылды, бирок жооптор али келе элек
  if (!data) return <Loading />;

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
      <div className="mt-6"><AnswerList questions={data.questions} /></div>
    </div>
  );
}
