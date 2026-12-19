import { useEffect, useRef } from 'react';
import { CalendarClock, Flag, Hourglass, Timer } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { fmtShort } from '../lib/format';
import { contestClock, splitMs, useNow } from '../lib/clock';
import { boing, burst } from '../lib/motion';

const pad = (n) => String(n).padStart(2, '0');

// Абал алмашканда (мисалы 11:30 болуп этап ачылганда) маалыматты кайра жүктөө үчүн
export function useOnChange(key, fn) {
  const prev = useRef(key);
  const cb = useRef(fn);
  cb.current = fn;
  useEffect(() => {
    if (prev.current === key) return undefined;
    prev.current = key;
    // Сервер да ошол абалга өтүшү үчүн бир аз күтөбүз
    const id = setTimeout(() => cb.current?.(), 1200);
    return () => clearTimeout(id);
  }, [key]);
}

const TONE = {
  starts: 'border-sky bg-sky-tint shadow-[0_5px_0_var(--color-sky-dark)]',
  next: 'border-sky bg-sky-tint shadow-[0_5px_0_var(--color-sky-dark)]',
  live: 'border-sun bg-sun-tint shadow-[0_5px_0_var(--color-sun-dark)]',
  ended: 'border-felt bg-felt-tint shadow-[0_5px_0_var(--color-felt-dark)]',
};

function titleOf(clk, t, scope) {
  if (clk.mode === 'ended') return t('clock.ended');
  if (clk.mode === 'live') return scope === 'stage' || !clk.multi ? t('clock.liveContest') : t('clock.live', { n: clk.order });
  if (scope === 'stage') return t('clock.stageStartsIn');
  return clk.mode === 'starts' ? t('clock.startsIn') : t('clock.nextIn', { n: clk.order });
}

// Чоң тескери эсеп: мелдеш барагында жана этаптын алдында.
// times — [{ order, startsAt, endsAt }] (этаптар)
export function CountdownPanel({ times, scope = 'contest', onChange, className = '' }) {
  const { t, lang } = useI18n();
  const now = useNow();
  const clk = contestClock(times, now);
  useOnChange(clk ? `${clk.mode}:${clk.target}` : '', onChange);
  const box = useRef(null);
  const prevMode = useRef(clk?.mode);
  useEffect(() => {
    if (!clk || prevMode.current === clk.mode) return;
    const was = prevMode.current;
    prevMode.current = clk.mode;
    if (was && clk.mode !== 'starts') {
      boing(box.current, 1.05);
      burst(box.current, { count: 22, spread: 150 });
    }
  }, [clk?.mode]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!clk) return null;
  const ended = clk.mode === 'ended';
  const msLeft = (clk.target || 0) - now;
  const left = splitMs(msLeft);
  const final = !ended && msLeft <= 10000;
  const tiles = [
    ...(left.d ? [{ v: left.d, u: t('clock.days') }] : []),
    { v: pad(left.h), u: t('clock.hours') },
    { v: pad(left.m), u: t('clock.minutes') },
    { v: pad(left.s), u: t('clock.seconds') },
  ];
  const Icon = ended ? Flag : clk.mode === 'live' ? Hourglass : Timer;
  return (
    <section ref={box} className={`panel p-4 sm:p-5 ${TONE[clk.mode]} ${className}`}>
      <p className={`flex items-center gap-2 font-display font-black leading-tight ${ended ? 'text-[1.6rem] text-felt-ink' : 'text-[1.2rem]'}`}>
        <Icon className={`flex-none ${ended ? 'size-7' : 'size-6'} ${clk.mode === 'live' ? 'text-saffron-dark' : ended ? '' : 'text-sky-dark'}`} aria-hidden />
        {titleOf(clk, t, scope)}
      </p>
      {!ended && (
        <>
          {clk.mode === 'live' && <p className="mt-1 font-extrabold text-muted">{t('clock.endsIn')}</p>}
          <div role="timer" className={`mt-3 grid auto-cols-fr grid-flow-col gap-2 ${final ? 'final-ten' : ''}`} aria-label={tiles.map((x) => `${x.v} ${x.u}`).join(', ')}>
            {tiles.map((x) => (
              <div key={x.u} className="rounded-2xl border-2 border-line bg-white px-1 pt-2.5 pb-2 text-center" aria-hidden>
                <p key={x.v} className="tick font-display text-[2.2rem] leading-none font-black text-ink tnum sm:text-[2.7rem]">{x.v}</p>
                <p className="mt-1 text-[13px] font-extrabold text-muted">{x.u}</p>
              </div>
            ))}
          </div>
        </>
      )}
      <dl className="mt-4 grid grid-cols-2 gap-3 text-[15px]">
        <div className="min-w-0">
          <dt className="font-bold text-muted">{t('clock.start')}</dt>
          <dd className="font-extrabold text-ink tnum">{fmtShort(clk.first, lang)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="font-bold text-muted">{t('clock.end')}</dt>
          <dd className="font-extrabold text-ink tnum">{fmtShort(clk.last, lang)}</dd>
        </div>
      </dl>
    </section>
  );
}

// "2 күн 03:12:05" же "03:12:05"
function compact(ms, t) {
  const x = splitMs(ms);
  const hms = `${pad(x.h)}:${pad(x.m)}:${pad(x.s)}`;
  return x.d ? `${t('clock.dShort', { n: x.d })} ${hms}` : hms;
}

// Кичине тескери эсеп: мелдештин карточкасында жана кабинетте
export function CountdownChip({ times, onChange }) {
  const { t, lang } = useI18n();
  const now = useNow();
  const clk = contestClock(times, now);
  useOnChange(clk ? `${clk.mode}:${clk.target}` : '', onChange);
  if (!clk) return null;
  const ended = clk.mode === 'ended';
  const live = clk.mode === 'live';
  let label;
  if (ended) label = t('clock.ended');
  else if (live) label = clk.multi ? t('clock.live', { n: clk.order }) : t('clock.liveContest');
  else label = clk.mode === 'next' ? t('clock.nextIn', { n: clk.order }) : t('clock.startsIn');
  const Icon = ended ? Flag : live ? Hourglass : CalendarClock;
  const tone = ended ? 'bg-felt-tint text-felt-ink' : live ? 'bg-sun-tint text-pine' : 'bg-sky-tint text-sky-dark';
  return (
    <div className={`inline-flex items-center gap-2.5 rounded-2xl py-2 pr-4 pl-3 ${tone}`}>
      <Icon className={`size-6 flex-none ${live ? 'text-saffron-dark' : ''}`} aria-hidden />
      <div className="leading-tight">
        <p className="text-[14px] font-extrabold">{label}</p>
        {ended
          ? <p className="text-[15px] font-bold text-muted tnum">{fmtShort(clk.last, lang)}</p>
          : <p className="text-[1.2rem] font-black text-ink tnum">{live ? t('clock.left', { t: compact(clk.target - now, t) }) : compact(clk.target - now, t)}</p>}
      </div>
    </div>
  );
}
