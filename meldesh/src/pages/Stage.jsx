import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, ChevronRight, Clock, ListChecks, Lock, Timer, Trophy, WifiOff, X, ZoomIn } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/useLoad';
import { fmtClock, fmtShort } from '../lib/format';
import { ErrorBox, FormError, Loading, Spinner } from '../components/ui';
import { LangSwitch } from '../components/Layout';
import { Rewards } from '../components/Diploma';
import { AnswerList } from './Review';
import { Confetti, Stars, starsFor, useCountUp } from '../components/Celebrate';
import { CountdownPanel } from '../components/Countdown';
import Mascot from '../components/Mascot';
import { burst } from '../lib/motion';
import { Coin } from '../components/Coin';

// Ар бир жооп тамгасынын өз түсү — балдарга тандоо оңой
const TILE = [
  { chip: 'bg-sky text-white', on: 'border-sky bg-sky-tint shadow-[0_4px_0_var(--color-sky-dark)]' },
  { chip: 'bg-berry text-white', on: 'border-berry bg-berry-tint shadow-[0_4px_0_var(--color-berry-dark)]' },
  { chip: 'bg-sun text-pine', on: 'border-sun bg-sun-tint shadow-[0_4px_0_var(--color-sun-dark)]' },
  { chip: 'bg-felt text-white', on: 'border-felt bg-felt-tint shadow-[0_4px_0_var(--color-felt-dark)]' },
];

export function QuestionImage({ src }) {
  const { t } = useI18n();
  const [big, setBig] = useState(false);
  if (!src) return null;
  return (
    <>
      <button type="button" onClick={() => setBig(true)} className="group relative mt-4 block w-full overflow-hidden rounded-[20px] border-2 border-line bg-white" aria-label={t('quiz.zoom')}>
        <img src={src} alt="" className="mx-auto max-h-[42vh] w-auto object-contain" />
        <span className="absolute right-2 bottom-2 grid size-9 place-items-center rounded-full bg-white/90 text-ink shadow"><ZoomIn className="size-5" aria-hidden /></span>
      </button>
      {big && (
        <button type="button" className="fixed inset-0 z-50 grid place-items-center bg-pine/90 p-3" onClick={() => setBig(false)} aria-label={t('quiz.backToTest')}>
          <img src={src} alt="" className="max-h-full max-w-full rounded-2xl bg-white object-contain" />
        </button>
      )}
    </>
  );
}

const LETTERS = { ky: 'АБВГДЕЖЗИК', uz: 'АБВГДЕЖЗИК' };

function Shell({ children }) {
  return <div className="min-h-dvh bg-wool">{children}</div>;
}

function TopBar({ contest, back }) {
  const { to } = useI18n();
  return (
    <header className="border-b-2 border-line bg-white">
      <div className="wrap flex h-16 items-center gap-3">
        <Link to={back || to(`/c/${contest._id}`)} className="flex min-w-0 items-center gap-2 font-extrabold text-sky-dark no-underline hover:text-ink">
          <ArrowLeft className="size-5 flex-none" aria-hidden /><span className="truncate">{contest.title}</span>
        </Link>
        <div className="ml-auto"><LangSwitch /></div>
      </div>
    </header>
  );
}

// ---------- Тест башталганга чейин ----------
function Intro({ data, onStarted, onRefresh }) {
  const { t, lang, errText } = useI18n();
  const s = data.stage;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Тест кайсы тилде болорун бала баштаганга чейин билсин: баштагандан кийин тил алмашпайт
  const langs = s.questionLangs || [];
  const langNote = langs.length > 1 ? t('quiz.langBoth') : langs.length && !langs.includes(lang) ? t('quiz.langOther') : '';
  const start = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await api(`/stages/${s._id}/start`, { method: 'POST', lang });
      onStarted(r.data);
    } catch (err) {
      setError(errText(err));
      setBusy(false);
    }
  };
  return (
    <Shell>
      <TopBar contest={data.contest} />
      <div className="wrap max-w-xl pt-6 pb-12">
        <Mascot className="rise w-24" bubble={t('mascot.ready')} lift="mb-12" />
        <p className="mt-2 font-extrabold text-muted">{t('stage.n', { n: s.order })}</p>
        <h1 className="rise mt-1 text-[2.3rem]">{s.title}</h1>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-tint px-3 py-1.5 font-extrabold text-sky-dark"><ListChecks className="size-5" aria-hidden />{t('stage.questions', { n: s.questionCount })}</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-berry-tint px-3 py-1.5 font-extrabold text-berry-dark"><Clock className="size-5" aria-hidden />{t('stage.minutes', { n: s.durationMinutes })}</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sun-tint px-3 py-1.5 font-extrabold text-saffron-dark"><Timer className="size-5" aria-hidden />{t('stage.perQuestion', { n: s.secondsPerQuestion })}</span>
        </div>
        {s.phase === 'ended'
          ? <p className="mt-3 font-bold text-muted tnum">{t('stage.window', { a: fmtShort(s.startsAt, lang), b: fmtShort(s.endsAt, lang) })}</p>
          : <CountdownPanel times={[s]} scope="stage" onChange={onRefresh} className="mt-4" />}
        {s.description && <p className="mt-4 whitespace-pre-line">{s.description}</p>}

        <section className="panel mt-6 p-5">
          <h2 className="text-[1.4rem]">{t('quiz.aboutTitle')}</h2>
          <ol className="mt-3 grid gap-3">
            {[t('quiz.rule1', { q: s.questionCount }), t('quiz.rule2', { s: s.secondsPerQuestion }), t('quiz.rule3'), t('quiz.rule4')].map((r, i) => (
              <li key={r} className="flex gap-3">
                <span className={`grid size-8 flex-none place-items-center rounded-full font-black ${TILE[i].chip}`} aria-hidden>{i + 1}</span>
                <span className="pt-0.5">{r}</span>
              </li>
            ))}
          </ol>
        </section>

        <div className="mt-6 grid gap-3">
          <FormError text={error} />
          {data.canStart && langNote && <p className="rounded-[20px] bg-sky-tint px-4 py-3 text-center font-bold text-pine">{langNote}</p>}
          {data.canStart ? (
            <button type="button" className="btn btn-sun w-full text-[1.2rem]" onClick={start} disabled={busy}>
              {busy && <Spinner />}{t('quiz.start')}
            </button>
          ) : (
            <p className="rounded-[20px] border-2 border-line bg-white px-4 py-3 font-bold text-muted">
              {data.reason === 'upcoming' ? t('stage.starts', { d: fmtShort(s.startsAt, lang) }) : t(`err.${data.reason}`)}
            </p>
          )}
        </div>
      </div>
    </Shell>
  );
}

// ---------- Натыйжа ----------
const MOOD = ['result.low', 'result.ok', 'result.good', 'result.great'];

// Бардык тыйындар: тест бүткөндө баштагы сан да жаңыланат
const GOLD = ['#FFC83D', '#F6B92B', '#FFE08A', '#FFFFFF'];
function Balance({ c }) {
  const { t } = useI18n();
  const { setMe } = useAuth();
  useEffect(() => { setMe((m) => (m ? { ...m, coins: c.balance } : m)); }, [c.balance, setMe]);
  return (
    <div className="rise rise-4 mt-6 flex items-center gap-2 rounded-[20px] border-2 border-sun bg-sun-tint px-5 py-3 text-left font-extrabold text-pine">
      <span className="flex-1">{t('coins.balance')}</span>
      <Coin className="size-7" />
      <span className="text-[1.35rem] font-black tnum">{c.balance}</span>
    </div>
  );
}

function Result({ data, onRefresh }) {
  const { t, to, lang, errText } = useI18n();
  const { me } = useAuth();
  const r = data.result;
  const s = data.stage;
  // Этап жабылганда жооптор жыйынтыктын астында чыгат
  const review = useLoad(
    () => (data.reviewOpen ? api(`/stages/${s._id}/review`, { lang }).then((x) => x.data) : Promise.resolve(null)),
    [s._id, lang, data.reviewOpen]
  );
  const stars = starsFor(r.score, r.maxScore);
  const shown = useCountUp(r.score);
  // Конфетти — тест жаңы эле бүткөндө гана (кайра ачканда эмес)
  const [fresh] = useState(() => Boolean(data.justFinished));
  const bigRef = useRef(null);
  useEffect(() => {
    if (!fresh || !r.score) return undefined;
    const id = setTimeout(() => burst(bigRef.current?.querySelector('svg'), { colors: GOLD, count: 18, spread: 90, size: 11 }), 700);
    return () => clearTimeout(id);
  }, [fresh, r.score]);
  return (
    <Shell>
      {fresh && stars > 0 && <Confetti />}
      <TopBar contest={data.contest} />
      <div className="wrap max-w-xl pt-8 pb-12 text-center">
        <p className="font-extrabold text-muted">{s.title}</p>
        <h1 className="rise mt-1 text-[2.3rem]">{t('result.title')}</h1>
        <div className="mt-4 flex justify-center">
          <Mascot className="w-28" mood={stars >= 2 ? 'happy' : 'nod'} beat={fresh ? 1 : 0} />
        </div>
        <div className="mt-2"><Stars n={stars} label={`${stars}/3`} celebrate={fresh} /></div>
        <div ref={bigRef} className="mt-4 flex items-center justify-center gap-3" aria-label={`+${r.score}`}>
          <Coin className={`size-[4.5rem] flex-none ${fresh ? 'coin-flip' : ''}`} />
          <span className="font-display text-[5rem] leading-none font-black text-felt-ink tnum">+{shown}</span>
        </div>
        <p className="mt-2 text-[1.2rem] font-extrabold text-saffron-dark">{t('result.score')}</p>
        <p className="font-bold text-muted tnum">{t('result.of', { max: r.maxScore })}</p>
        <p className="rise rise-3 mx-auto mt-5 max-w-sm rounded-[20px] bg-sun-tint px-4 py-3 text-[1.15rem] font-extrabold text-pine">{t(MOOD[stars])}</p>

        <dl className="panel mt-6 grid grid-cols-2 divide-x-2 divide-line text-center">
          <div className="p-4">
            <dt className="text-[15px] font-bold text-muted">{t('result.correct')}</dt>
            <dd className="mt-1 flex items-center justify-center gap-1.5 text-2xl font-black tnum"><Check className="size-6 text-felt" strokeWidth={3} aria-hidden />{r.correctCount}/{r.total}</dd>
          </div>
          <div className="p-4">
            <dt className="text-[15px] font-bold text-muted">{t('result.time')}</dt>
            <dd className="mt-1 flex items-center justify-center gap-1.5 text-2xl font-black tnum"><Clock className="size-6 text-sky" aria-hidden />{fmtClock(r.durationMs)}</dd>
          </div>
        </dl>

        {data.coins && <Balance c={data.coins} />}
        {!data.rankOpen && data.rankingOpensAt && (
          <p className="mt-4 flex items-center justify-center gap-1.5 text-[15px] font-bold text-muted">
            <Lock className="size-4 flex-none text-saffron-dark" aria-hidden />{t('rating.placeLater', { d: fmtShort(data.rankingOpensAt, lang) })}
          </p>
        )}

        <Rewards
          stage={s}
          rank={r.rank}
          name={me ? `${me.firstName} ${me.lastName}` : ''}
          certificates={data.certificates}
          reviewOpen={data.reviewOpen}
          onRefresh={onRefresh}
        />

        <div className="mt-7 grid gap-3">
          <Link to={`${to(`/c/${data.contest._id}/rating`)}?stage=${s._id}`} className="btn btn-ghost">
            <Trophy className="size-5 text-saffron-dark" aria-hidden />{t('contest.rating')}
          </Link>
          <Link to={to(`/c/${data.contest._id}`)} className="btn btn-ghost">{t('result.toContest')}</Link>
        </div>
      </div>
      {data.reviewOpen && (
        <section id="answers" className="wrap max-w-xl scroll-mt-20 pb-14">
          <h2 className="mb-1 text-[1.9rem]">{t('review.title')}</h2>
          <p className="mb-4 font-bold text-muted">{t('review.lead')}</p>
          {review.loading && !review.data && <Loading />}
          {review.error && <ErrorBox text={errText(review.error)} onRetry={review.reload} retryLabel={t('common.retry')} />}
          {review.data && <AnswerList questions={review.data.questions} />}
        </section>
      )}
    </Shell>
  );
}

// ---------- Тест ----------
// Суроонун секунддары: айлана азайып барат, акыркы 5 секундда кызарып "согот"
function TimerRing({ left, total }) {
  const { t } = useI18n();
  const secs = Math.ceil(left / 1000);
  const frac = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  const R = 27;
  const C = 2 * Math.PI * R;
  const urgent = secs <= 5;
  return (
    <div role="timer" aria-label={`${t('quiz.timeLeft')}: ${secs}`} className={`relative grid size-16 flex-none place-items-center ${urgent && secs > 0 ? 'timer-urgent' : ''}`}>
      <svg viewBox="0 0 64 64" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="32" cy="32" r={R} fill="white" stroke="var(--color-line)" strokeWidth="6" />
        <circle
          cx="32" cy="32" r={R} fill="none" strokeWidth="6" strokeLinecap="round"
          stroke={urgent ? 'var(--color-berry)' : 'var(--color-sky)'}
          strokeDasharray={C} strokeDashoffset={C * (1 - frac)}
          style={{ transition: 'stroke-dashoffset 250ms linear, stroke 200ms' }}
        />
      </svg>
      <span className={`relative text-[1.4rem] font-black tnum ${urgent ? 'text-berry-dark' : 'text-sky-dark'}`}>{secs}</span>
    </div>
  );
}

// Суроолор катуу ырааттуулукта: бирден чыгат, артка кайтуу жана суроо тандоо жок.
// Ар бир суроонун өз убактысы бар — бүтсө, тандалган жооп (болсо) жөнөтүлүп, кийинкиге өтөт.
function Quiz({ data: initial, onFinished }) {
  const { t, tx, to, lang } = useI18n();
  const [d, setD] = useState(initial);
  const stageId = d.stage._id;
  const q = d.question;
  const qid = q?._id;
  const letters = LETTERS[lang];

  const [picked, setPicked] = useState(null);
  const [sending, setSending] = useState(false);
  const [netError, setNetError] = useState(false);
  const [flash, setFlash] = useState(false); // «Убакыт бүттү!» — кийинки суроонун башында
  useEffect(() => { setPicked(null); }, [qid]);
  useEffect(() => {
    if (!flash) return undefined;
    const id = setTimeout(() => setFlash(false), 1800);
    return () => clearTimeout(id);
  }, [flash]);

  // Сервердин убактысы менен шайкештик
  const offset = useMemo(() => new Date(d.serverNow).getTime() - Date.now(), [d.serverNow]);
  const endsAt = new Date(d.questionEndsAt).getTime();
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    setNow(Date.now() + offset);
    const id = setInterval(() => setNow(Date.now() + offset), 200);
    return () => clearInterval(id);
  }, [offset]);
  const left = Math.max(0, endsAt - now);
  const totalMs = (q?.seconds || 0) * 1000;

  // Жооп (же убакыт бүткөндө бош) жөнөтүлөт; сервер жаңы абалды кайтарат: кийинки суроо же жыйынтык
  const busy = useRef(false);
  const send = useCallback(async (option, tries = 0) => {
    if (!qid || (busy.current && tries === 0)) return;
    busy.current = true;
    setSending(true);
    try {
      const r = await api(`/stages/${stageId}/step`, { method: 'POST', lang, body: { question: qid, option } });
      busy.current = false;
      setSending(false);
      setNetError(false);
      if (r.data.status !== 'active') { onFinished(r.data); return; }
      if (!option && String(r.data.question?._id) !== String(qid)) setFlash(true);
      setD(r.data);
    } catch {
      setNetError(true);
      if (tries < 30) setTimeout(() => send(option, tries + 1), Math.min(1000 * 2 ** tries, 5000));
      else { busy.current = false; setSending(false); }
    }
  }, [qid, stageId, lang, onFinished]);

  // Убакыт бүттү — тандалган жооп болсо ошол, болбосо бош жөнөтүлөт
  const pickedRef = useRef(null);
  pickedRef.current = picked;
  const firedFor = useRef('');
  useEffect(() => {
    const key = `${qid}|${d.serverNow}`;
    if (!qid || left > 0 || firedFor.current === key) return;
    firedFor.current = key;
    send(pickedRef.current);
  }, [left, qid, d.serverNow, send]);

  // Суроо табылбаса (админ өчүргөн) — сервер өзү өткөрөт, абалды кайра сурайбыз
  useEffect(() => {
    if (qid) return undefined;
    const id = setTimeout(async () => {
      try {
        const r = await api(`/stages/${stageId}/attempt`, { lang });
        if (r.data.status !== 'active') onFinished(r.data); else setD(r.data);
      } catch { /* кийинки жолу */ }
    }, 3500);
    return () => clearTimeout(id);
  }, [qid, d.serverNow, stageId, lang, onFinished]);

  // Баракты жабаардан мурун эскертүү
  useEffect(() => {
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const choose = (oid, el) => {
    if (sending || left <= 0) return;
    if (picked !== oid) burst(el, { count: 10, spread: 64, size: 8 });
    setPicked(oid);
  };

  const isLast = d.index >= d.total - 1;
  const locked = sending || left <= 0;

  return (
    <div className="flex min-h-dvh flex-col bg-wool">
      <header className="sticky top-0 z-20 border-b-2 border-line bg-white">
        <div className="wrap flex h-16 items-center gap-3">
          <Link
            to={to(`/c/${d.contest._id}`)}
            className="-ml-2 grid size-11 place-items-center rounded-full text-muted hover:bg-wool hover:text-ink"
            aria-label={d.contest.title}
            title={t('quiz.leave')}
          >
            <X className="size-6" aria-hidden />
          </Link>
          <p className="mr-auto font-extrabold text-muted tnum">{t('quiz.questionOf', { i: d.index + 1, n: d.total })}</p>
          <p className="flex items-center gap-1.5 text-[15px] font-bold text-muted"><Lock className="size-4" aria-hidden />{t('quiz.noBack')}</p>
        </div>
        <div className="h-2 bg-wool">
          <div className="h-full rounded-r-full bg-felt transition-[width] duration-500" style={{ width: `${(d.index / d.total) * 100}%` }} />
        </div>
      </header>

      {netError && (
        <p className="flex items-center gap-2 bg-danger-tint px-4 py-2 text-[15px] font-bold text-danger" role="alert">
          <WifiOff className="size-4 flex-none" aria-hidden />{t('quiz.saveError')}
        </p>
      )}
      {flash && (
        <p className="q-enter flex items-center justify-center gap-2 bg-berry-tint px-4 py-2 text-[15px] font-extrabold text-berry-dark" role="status">
          <Clock className="size-4 flex-none" aria-hidden />{t('quiz.timeUp')}
        </p>
      )}

      <main className="wrap flex-1 pt-6 pb-36">
        {!q ? <Loading /> : (
          <fieldset key={q._id} className="q-enter" disabled={locked}>
            <legend className="w-full">
              <div className="flex items-start gap-4">
                <span className="block min-w-0 flex-1 whitespace-pre-line text-[1.45rem] font-extrabold leading-snug">{tx(q)}</span>
                <TimerRing left={left} total={totalMs} />
              </div>
              {q.points > 0 && <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-sun-tint py-0.5 pr-3 pl-1 text-[15px] font-extrabold text-saffron-dark"><Coin className="size-5" />{t('quiz.points', { n: q.points })}</span>}
            </legend>
            <QuestionImage src={q.image} />
            <div className="mt-6 grid gap-3">
              {q.options.map((o, i) => {
                const on = picked === o._id;
                const tile = TILE[i % TILE.length];
                return (
                  <label
                    key={o._id}
                    data-on={on}
                    className={`option flex min-h-16 items-center gap-3 rounded-[20px] border-2 bg-white px-4 py-3 ${locked ? 'cursor-default' : 'cursor-pointer'} ${
                      on ? tile.on : 'border-line shadow-[0_4px_0_var(--color-line)] hover:border-[#B5CBD7]'
                    }`}
                  >
                    <input
                      type="radio" name={`q-${q._id}`} className="sr-only" checked={on}
                      onChange={(e) => choose(o._id, e.target.closest('label'))}
                    />
                    <span className={`grid size-10 flex-none place-items-center rounded-xl text-[1.1rem] font-black ${tile.chip}`}>
                      {on ? <Check className="check-pop size-6" strokeWidth={3.5} aria-hidden /> : letters[i]}
                    </span>
                    <span className="whitespace-pre-line text-[1.1rem] font-bold leading-snug">{tx(o)}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}
      </main>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t-2 border-line bg-white/95 pt-3 backdrop-blur">
        <div className="wrap">
          <button
            type="button"
            className={`btn w-full text-[1.15rem] ${isLast ? 'btn-sun' : 'btn-primary'}`}
            onClick={() => send(picked)}
            disabled={!picked || locked}
          >
            {sending && <Spinner />}
            {!picked ? t('quiz.pick') : isLast ? t('quiz.answerLast') : t('quiz.answer')}
            {picked && !sending && !isLast && <ChevronRight className="size-5" aria-hidden />}
          </button>
        </div>
      </nav>
    </div>
  );
}

export default function Stage() {
  const { id } = useParams();
  const { t, to, lang, errText } = useI18n();
  const { me } = useAuth();
  const { data, error, loading, reload, setData } = useLoad(
    () => (me ? api(`/stages/${id}/attempt`, { lang }).then((r) => r.data) : Promise.resolve(null)),
    [id, me?._id, lang] // ар бир тилдин өз суроолору бар
  );

  if (me === undefined || (loading && !data)) return <Shell><Loading /></Shell>;
  if (!me) return <Navigate to={`${to('/login')}?next=${encodeURIComponent(to(`/stage/${id}`))}`} replace />;
  if (error && !data) {
    return (
      <Shell>
        <div className="wrap max-w-xl py-10">
          <ErrorBox text={errText(error)} onRetry={error.status === 404 ? undefined : reload} retryLabel={t('common.retry')} />
          <Link to={to('/cabinet')} className="btn btn-ghost mt-4">{t('nav.cabinet')}</Link>
        </div>
      </Shell>
    );
  }
  if (!data) return <Shell><Loading /></Shell>;
  if (data.status === 'none') return <Intro data={data} onStarted={setData} onRefresh={() => reload({ silent: true })} />;
  if (data.status === 'active') return <Quiz data={data} onFinished={(d) => setData({ ...d, justFinished: true })} />;
  return <Result data={data} onRefresh={() => reload({ silent: true })} />;
}
