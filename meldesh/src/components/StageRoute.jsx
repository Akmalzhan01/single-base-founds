import { Link } from 'react-router-dom';
import { Check, Clock, ListChecks } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { fmtShort } from '../lib/format';

// Кербен жолу: этаптар — жол боюндагы бекеттер
function StageAction({ s }) {
  const { t, to } = useI18n();
  const my = s.my;
  if (!my) return null;
  if (my.state === 'available' || my.state === 'in_progress') {
    return (
      <Link to={to(`/stage/${s._id}`)} className="btn btn-saffron mt-3 w-full sm:w-auto">
        {t(`state.${my.state}`)}
      </Link>
    );
  }
  if (my.state === 'done') {
    return (
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-felt-tint px-3 py-2 text-sm font-semibold text-felt-ink tnum">
          <Check className="size-4" aria-hidden />
          {t('state.done', { score: my.score, max: my.maxScore, rank: my.rank })}
        </span>
        {s.phase === 'ended' && s.showAnswers && (
          <Link to={to(`/stage/${s._id}/review`)} className="btn btn-sm btn-ghost">{t('result.review')}</Link>
        )}
      </div>
    );
  }
  if (my.state === 'upcoming') return null;
  return <p className="mt-2 text-sm text-muted">{t(`state.${my.state}`)}</p>;
}

export default function StageRoute({ stages }) {
  const { t, lang } = useI18n();
  return (
    <ol className="route grid gap-7">
      {stages.map((s, i) => {
        const tone = s.my?.state === 'done' ? 'done' : s.phase === 'open' ? 'open' : 'idle';
        return (
          <li key={s._id} className="route-stop">
            <span className="route-node" data-tone={tone} aria-hidden>
              {tone === 'done' ? <Check className="size-5" strokeWidth={3} /> : s.order}
            </span>
            <div className={`min-w-0 ${tone === 'open' ? 'panel -mt-1 border-saffron p-4' : 'pt-1.5'}`}>
              <p className="text-sm font-semibold text-muted">{t('stage.n', { n: s.order })}</p>
              <h3 className="text-lg font-semibold leading-snug">{s.title}</h3>
              <p className="mt-1 text-sm text-ink tnum">
                {t('stage.window', { a: fmtShort(s.startsAt, lang), b: fmtShort(s.endsAt, lang) })}
              </p>
              <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                <li className="flex items-center gap-1.5"><ListChecks className="size-4" aria-hidden />{t('stage.questions', { n: s.questionCount })}</li>
                <li className="flex items-center gap-1.5"><Clock className="size-4" aria-hidden />{t('stage.minutes', { n: s.durationMinutes })}</li>
              </ul>
              {s.description && <p className="mt-2 whitespace-pre-line text-[15px] text-muted">{s.description}</p>}
              {s.advanceTop > 0 && i < stages.length - 1 && (
                <p className="mt-2 text-sm font-medium text-saffron-dark">{t('stage.advance', { n: s.advanceTop })}</p>
              )}
              <StageAction s={s} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
