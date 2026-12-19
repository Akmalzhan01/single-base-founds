import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { canReview } from '../lib/contest';
import { Link } from 'react-router-dom';
import { Award, Check, Clock, Download, ListChecks, Lock, Play, Star, Trophy } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { fmtShort } from '../lib/format';
import Camel from './Camel';
import { Coin } from './Coin';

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
      <Link to={to(`/stage/${s._id}`)} className="btn btn-primary mt-4 w-full">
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
  return <p className="mt-3 text-[15px] font-bold text-muted">{t(`state.${my.state}`)}</p>;
}

// Бекеттин абалы: done — тапшырды, open — азыр тапшырса болот, locked — али ачыла элек,
// blocked — ачык, бирок бул бала үчүн жабык (катталган эмес, өтө алган жок...), missed — өтүп кеткен
const toneOf = (s) => {
  const st = s.my?.state;
  if (st === 'done') return 'done';
  if (s.phase === 'upcoming') return 'locked';
  if (s.phase === 'open') return !s.my || st === 'available' || st === 'in_progress' ? 'open' : 'blocked';
  return 'missed';
};

// Жол толкун сыяктуу оңго-солго ийрелет (Duolingo картасындай)
const WAVE = [0, 0.62, 1, 0.62, 0, -0.62, -1, -0.62];

function NodeIcon({ tone, s }) {
  if (tone === 'done') return <Check className="size-9" strokeWidth={4} aria-hidden />;
  if (tone === 'locked' || tone === 'blocked') return <Lock className="size-8" strokeWidth={3} aria-hidden />;
  if (tone === 'open') {
    return s.my?.state === 'in_progress'
      ? <Play className="size-8 translate-x-0.5 fill-current" strokeWidth={2.5} aria-hidden />
      : <Star className="size-9 fill-current" strokeWidth={2} aria-hidden />;
  }
  return <span className="font-display text-[1.7rem] font-black tnum">{s.order}</span>;
}

function Caption({ tone, s, t, lang }) {
  return (
    <div className="map-caption mt-4 flex max-w-[14rem] flex-col items-center text-center">
      <span className="text-[13px] font-extrabold text-muted">{t('stage.n', { n: s.order })}</span>
      <span className="line-clamp-2 font-display text-[1.05rem] font-black leading-tight">{s.title}</span>
      {tone === 'locked' && (
        <span className="mt-1.5 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-sun-tint px-2.5 py-1 text-[13px] font-extrabold text-saffron-dark tnum">
          <Lock className="size-3.5 flex-none" strokeWidth={3} aria-hidden />{t('map.opens', { d: fmtShort(s.startsAt, lang) })}
        </span>
      )}
      {tone === 'open' && (
        <span className="mt-1.5 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-felt-tint px-2.5 py-1 text-[13px] font-extrabold text-felt-ink tnum">
          <Clock className="size-3.5 flex-none" strokeWidth={3} aria-hidden />{t('map.until', { d: fmtShort(s.endsAt, lang) })}
        </span>
      )}
      {tone === 'done' && (
        <span className="mt-1.5 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-sun-tint px-2.5 py-1 text-[13px] font-extrabold text-pine tnum">
          <Coin className="size-4" />{t('map.coins', { n: s.my.score })}
        </span>
      )}
    </div>
  );
}

function StageCard({ s, k, tone, groupByAge, last, certificates }) {
  const { t, lang } = useI18n();
  return (
    <div id={`stage-card-${s._id}`} className="map-card panel relative mt-5 w-full p-4 text-left shadow-[0_5px_0_var(--color-line)]" style={{ '--k': k }}>
      <span className="map-card-arrow" aria-hidden />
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
      {tone === 'locked' && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-sun-tint px-3 py-2 font-extrabold text-pine tnum">
          <Lock className="size-4 flex-none text-saffron-dark" strokeWidth={3} aria-hidden />{t('map.opens', { d: fmtShort(s.startsAt, lang) })}
        </p>
      )}
      <StageAction s={s} certificates={certificates} />
    </div>
  );
}

// Мелдештин этаптары — карта: бекеттер толкун сыяктуу жолдо, ачыла электери кулпуда.
// Бекетти басса — астында анын маалыматы ачылат. contest берилсе — аягында кубок (рейтинг).
export default function StageRoute({ stages, groupByAge = false, certificates = true, contest = null }) {
  const { t, to, lang } = useI18n();
  const wrapRef = useRef(null);
  const nodeRefs = useRef([]);
  const [geo, setGeo] = useState(null); // { pts: [{x, y}], w, h }
  const tones = stages.map(toneOf);

  // Учурдагы бекет: ачык этап, же акыркы бүткөнү, же биринчиси
  let target = tones.findIndex((x) => x === 'open');
  if (target === -1) target = stages.findIndex((s) => ['available', 'in_progress'].includes(s.my?.state));
  if (target === -1) {
    const done = stages.map((s, i) => (s.my?.state === 'done' || s.phase === 'ended' ? i : -1)).filter((i) => i >= 0);
    target = done.length ? done[done.length - 1] : 0;
  }
  const [sel, setSel] = useState(target);
  const [camelAt, setCamelAt] = useState(0);
  const [moving, setMoving] = useState(true);

  // Бекеттердин борборлорун өлчөп, алардын ортосуна ийри жол чиебиз
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;
    const measure = () => {
      const box = wrap.getBoundingClientRect();
      const pts = nodeRefs.current.slice(0, stages.length + (contest ? 1 : 0)).map((el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 };
      });
      if (pts.every(Boolean)) setGeo({ pts, w: box.width, h: box.height });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    const id = setTimeout(measure, 700);
    return () => { ro.disconnect(); clearTimeout(id); };
  }, [stages.length, Boolean(contest)]); // eslint-disable-line react-hooks/exhaustive-deps

  // Төө биринчи бекеттен учурдагы бекетке чейин басып барат
  useEffect(() => {
    const id = setTimeout(() => setCamelAt(target), 350);
    return () => clearTimeout(id);
  }, [target]);
  useEffect(() => {
    setMoving(true);
    const id = setTimeout(() => setMoving(false), 1900);
    return () => clearTimeout(id);
  }, [camelAt]);

  const pathOf = (pts) => pts.reduce((d, p, i) => {
    if (!i) return `M ${p.x} ${p.y}`;
    const q = pts[i - 1];
    const dy = (p.y - q.y) / 2;
    return `${d} C ${q.x} ${q.y + dy}, ${p.x} ${p.y - dy}, ${p.x} ${p.y}`;
  }, '');
  // Жашыл жол — өтүлгөн бекеттерге жана учурдагы ачык бекетке чейин
  const lastDone = tones.lastIndexOf('done');
  const progressEnd = tones[target] === 'open' ? Math.max(target, lastDone) : lastDone;

  const camelPt = geo?.pts[camelAt];
  const camelSide = WAVE[camelAt % WAVE.length] > 0 ? -1 : 1;
  const finishTone = contest?.finished ? 'trophy' : 'trophy-locked';

  return (
    <div ref={wrapRef} className="map relative mx-auto max-w-[30rem] pt-14 pb-4">
      {geo && (
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width={geo.w} height={geo.h} aria-hidden>
          <path d={pathOf(geo.pts)} className="map-trail" />
          {progressEnd > 0 && <path d={pathOf(geo.pts.slice(0, progressEnd + 1))} className="map-trail map-trail-done" />}
        </svg>
      )}
      {camelPt && (
        <div
          className="map-camel"
          style={{ transform: `translate(${camelPt.x + camelSide * 74 - 32}px, ${camelPt.y - 46}px)` }}
          data-arrived={!moving}
        >
          <Camel className={`w-16 ${camelSide < 0 ? '-scale-x-100' : ''}`} walking />
        </div>
      )}
      <ol className="relative grid gap-9">
        {stages.map((s, i) => {
          const tone = tones[i];
          const k = WAVE[i % WAVE.length];
          const open = sel === i;
          const bubble = tone === 'open' && ['available', 'in_progress'].includes(s.my?.state);
          return (
            <li key={s._id} className={`flex flex-col items-center ${bubble && i > 0 ? 'pt-9' : ''}`}>
              <div className="map-node-wrap flex flex-col items-center" style={{ '--k': k }}>
                <button
                  ref={(el) => { nodeRefs.current[i] = el; }}
                  type="button"
                  className="map-node map-node-in"
                  data-tone={tone}
                  aria-expanded={open}
                  aria-controls={`stage-card-${s._id}`}
                  aria-label={`${t('stage.n', { n: s.order })}: ${s.title}${tone === 'locked' ? `. ${t('map.opens', { d: fmtShort(s.startsAt, lang) })}` : ''}`}
                  onClick={() => setSel(open ? -1 : i)}
                  style={{ animationDelay: `${0.08 * i}s` }}
                >
                  <NodeIcon tone={tone} s={s} />
                  {bubble && (
                    <span className="map-bubble" aria-hidden>{t(s.my.state === 'in_progress' ? 'map.continue' : 'map.start')}</span>
                  )}
                </button>
                <Caption tone={tone} s={s} t={t} lang={lang} />
              </div>
              {open && (
                <StageCard s={s} k={k} tone={tone} groupByAge={groupByAge} last={i === stages.length - 1} certificates={certificates} />
              )}
            </li>
          );
        })}
        {contest && (() => {
          const k = WAVE[stages.length % WAVE.length];
          const node = (
            <>
              <Trophy className="size-10" strokeWidth={2.5} aria-hidden />
              {finishTone === 'trophy-locked' && (
                <span className="absolute -right-1 -bottom-1 grid size-7 place-items-center rounded-full border-2 border-white bg-[#9DB0BC] text-white">
                  <Lock className="size-3.5" strokeWidth={3} aria-hidden />
                </span>
              )}
            </>
          );
          return (
            <li className="flex flex-col items-center">
              <div className="map-node-wrap flex flex-col items-center" style={{ '--k': k }}>
                {contest.finished ? (
                  <Link ref={(el) => { nodeRefs.current[stages.length] = el; }} to={to(`/c/${contest._id}/rating`)} className="map-node map-node-in map-trophy" data-tone={finishTone}>
                    {node}
                  </Link>
                ) : (
                  <span ref={(el) => { nodeRefs.current[stages.length] = el; }} className="map-node map-node-in map-trophy" data-tone={finishTone} role="img" aria-label={`${t('map.finish')}. ${t('map.locked')}`}>
                    {node}
                  </span>
                )}
                <div className="map-caption mt-4 flex max-w-[14rem] flex-col items-center text-center">
                  <span className="font-display text-[1.05rem] font-black leading-tight">{t('map.finish')}</span>
                  {contest.finished ? (
                    <Link to={to(`/c/${contest._id}/rating`)} className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-sun px-3 py-1 text-[13px] font-extrabold text-pine no-underline shadow-[0_2px_0_var(--color-sun-dark)]">
                      <Trophy className="size-3.5" aria-hidden />{t('map.finishOpen')}
                    </Link>
                  ) : contest.rankingOpensAt && (
                    <span className="mt-1.5 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-sun-tint px-2.5 py-1 text-[13px] font-extrabold text-saffron-dark tnum">
                      <Lock className="size-3.5 flex-none" strokeWidth={3} aria-hidden />{t('map.opens', { d: fmtShort(contest.rankingOpensAt, lang) })}
                    </span>
                  )}
                </div>
              </div>
            </li>
          );
        })()}
      </ol>
    </div>
  );
}
