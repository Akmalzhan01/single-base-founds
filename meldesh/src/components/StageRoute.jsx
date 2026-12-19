import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { canReview } from '../lib/contest';
import { Link } from 'react-router-dom';
import { Award, Check, Clock, Download, ListChecks, Lock } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { fmtShort } from '../lib/format';
import Camel from './Camel';

export function CertificateLink({ href, winner, overall }) {
  const { t } = useI18n();
  const label = overall ? (winner ? 'cert.overall' : 'cert.overallCert') : (winner ? 'cert.diploma' : 'cert.certificate');
  return (
    <a href={href} download className={`btn btn-sm ${winner ? 'btn-sun' : 'btn-ghost'}`}>
      {winner ? <Award className="size-4" aria-hidden /> : <Download className="size-4" aria-hidden />}
      {t(label)}
    </a>
  );
}

function StageAction({ s, certificates }) {
  const { t, to, lang } = useI18n();
  const my = s.my;
  if (!my) return null;
  if (my.state === 'available' || my.state === 'in_progress') {
    return (
      <Link to={to(`/stage/${s._id}`)} className="btn btn-sun mt-4 w-full sm:w-auto">
        {t(`state.${my.state}`)}
      </Link>
    );
  }
  if (my.state === 'done') {
    const ended = s.phase === 'ended';
    return (
      <div className="mt-3 grid gap-2">
        <span className="inline-flex w-fit items-center gap-1.5 rounded-xl bg-felt-tint px-3 py-2 text-[15px] font-extrabold text-felt-ink tnum">
          <Check className="size-4" strokeWidth={3} aria-hidden />
          {!my.rank
            ? t('state.doneCoins', { score: my.score, max: my.maxScore })
            : my.rankAge
              ? t('state.doneAge', { score: my.score, max: my.maxScore, rank: my.rank, g: my.rankAge })
              : t('state.done', { score: my.score, max: my.maxScore, rank: my.rank })}
        </span>
        {ended ? (
          <div className="flex flex-wrap gap-2">
            {certificates && <CertificateLink href={`/api/meldesh/stages/${s._id}/certificate?lang=${lang}`} winner={my.rank >= 1 && my.rank <= 3} />}
            {canReview(s) && (
              <Link to={to(`/stage/${s._id}/review`)} className="btn btn-sm btn-sky"><ListChecks className="size-4" aria-hidden />{t('result.review')}</Link>
            )}
          </div>
        ) : (
          <p className="flex items-center gap-1.5 text-[15px] font-bold text-muted">
            <Lock className="size-4 flex-none text-saffron-dark" aria-hidden />
            {t(certificates ? 'reward.opensAt' : 'reward.opensAtNoCert', { d: fmtShort(s.endsAt, lang) })}
          </p>
        )}
      </div>
    );
  }
  if (my.state === 'upcoming') return null;
  return <p className="mt-2 text-[15px] font-bold text-muted">{t(`state.${my.state}`)}</p>;
}

// Кербен жолу: этаптар — бекеттер. Төө биринчи бекеттен учурдагы бекетке чейин басып барат.
export default function StageRoute({ stages, groupByAge = false, certificates = true }) {
  const { t, lang } = useI18n();
  const listRef = useRef(null);
  const [camelY, setCamelY] = useState(null);
  const [moving, setMoving] = useState(true);

  // Учурдагы бекет: ачык этап, же акыркы бүткөнү, же биринчиси
  const openIdx = stages.findIndex((s) => s.phase === 'open' || ['available', 'in_progress'].includes(s.my?.state));
  let target = openIdx;
  if (target === -1) {
    const done = stages.map((s, i) => (s.my?.state === 'done' || s.phase === 'ended' ? i : -1)).filter((i) => i >= 0);
    target = done.length ? done[done.length - 1] : 0;
  }

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;
    // Төө бекеттин үстүндө турат: ол → li → түйүн, бийиктиги ~52px
    const yOf = (node) => list.offsetTop + node.parentElement.offsetTop + node.offsetTop - 50;
    const place = () => {
      const node = list.querySelectorAll('.route-node')[target];
      if (node) setCamelY(yOf(node));
    };
    const first = list.querySelector('.route-node');
    if (first && camelY === null) setCamelY(yOf(first));
    const id = setTimeout(place, 250);
    const ro = new ResizeObserver(place);
    ro.observe(list);
    return () => { clearTimeout(id); ro.disconnect(); };
  }, [target, stages.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setMoving(true);
    const id = setTimeout(() => setMoving(false), 1900);
    return () => clearTimeout(id);
  }, [camelY]);

  return (
    <div className="relative pt-12">
      {stages.length > 0 && camelY !== null && (
        <div className="route-camel" style={{ transform: `translateY(${camelY}px)` }} data-arrived={!moving}>
          <Camel className="w-16" walking />
        </div>
      )}
      <ol ref={listRef} className="route relative grid gap-8">
        {stages.map((s, i) => {
          const tone = s.my?.state === 'done' ? 'done' : s.phase === 'open' ? 'open' : 'idle';
          const last = i === stages.length - 1;
          return (
            <li key={s._id} className="route-stop">
              <span className="route-node" data-tone={tone} aria-hidden>
                {tone === 'done' ? <Check className="size-6" strokeWidth={3.5} /> : s.order}
              </span>
              <div className={`min-w-0 ${tone === 'open' ? 'panel -mt-1 border-sun p-4 shadow-[0_5px_0_var(--color-sun-dark)]' : 'pt-2'}`}>
                <p className="text-[14px] font-extrabold text-muted">{t('stage.n', { n: s.order })}</p>
                <h3 className="text-[1.3rem]">{s.title}</h3>
                <p className="mt-1 text-[15px] font-bold text-ink tnum">
                  {t('stage.window', { a: fmtShort(s.startsAt, lang), b: fmtShort(s.endsAt, lang) })}
                </p>
                <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[15px] font-bold text-muted">
                  <li className="flex items-center gap-1.5"><ListChecks className="size-4 text-sky" aria-hidden />{t('stage.questions', { n: s.questionCount })}</li>
                  <li className="flex items-center gap-1.5"><Clock className="size-4 text-berry" aria-hidden />{t('stage.minutes', { n: s.durationMinutes })}</li>
                </ul>
                {s.description && <p className="mt-2 whitespace-pre-line text-[16px] text-muted">{s.description}</p>}
                {s.advanceTop > 0 && !last && (
                  <p className="mt-2 text-[15px] font-extrabold text-saffron-dark">
                    {t(groupByAge ? 'stage.advanceAge' : 'stage.advance', { n: s.advanceTop })}
                  </p>
                )}
                <StageAction s={s} certificates={certificates} />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
