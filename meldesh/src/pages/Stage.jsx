import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Clock, Grid3x3, ListChecks, Trophy, WifiOff, X, ZoomIn } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/useLoad';
import { fmtClock, fmtShort } from '../lib/format';
import { ErrorBox, FormError, Loading, Modal, Spinner } from '../components/ui';
import { LangSwitch } from '../components/Layout';
import { CertificateLink } from '../components/StageRoute';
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
        </div>
        {s.phase === 'ended'
          ? <p className="mt-3 font-bold text-muted tnum">{t('stage.window', { a: fmtShort(s.startsAt, lang), b: fmtShort(s.endsAt, lang) })}</p>
          : <CountdownPanel times={[s]} scope="stage" onChange={onRefresh} className="mt-4" />}
        {s.description && <p className="mt-4 whitespace-pre-line">{s.description}</p>}

        <section className="panel mt-6 p-5">
          <h2 className="text-[1.4rem]">{t('quiz.aboutTitle')}</h2>
          <ol className="mt-3 grid gap-3">
            {[t('quiz.rule1', { q: s.questionCount }), t('quiz.rule2', { m: s.durationMinutes }), t('quiz.rule3'), t('quiz.rule4')].map((r, i) => (
              <li key={r} className="flex gap-3">
                <span className={`grid size-8 flex-none place-items-center rounded-full font-black ${TILE[i].chip}`} aria-hidden>{i + 1}</span>
                <span className="pt-0.5">{r}</span>
              </li>
            ))}
          </ol>
        </section>

        <div className="mt-6 grid gap-3">
          <FormError text={error} />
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

// Бул этап үчүн тапкан тыйындар: эмне үчүн канча — баланын өзү көрүп турат
const GOLD = ['#FFC83D', '#F6B92B', '#FFE08A', '#FFFFFF'];
function CoinCard({ c, fresh }) {
  const { t } = useI18n();
  const { setMe } = useAuth();
  const n = useCountUp(c.earned, 1200);
  const ref = useRef(null);
  // Баштагы тыйын саны да жаңылансын
  useEffect(() => { setMe((m) => (m ? { ...m, coins: c.balance } : m)); }, [c.balance, setMe]);
  useEffect(() => {
    if (!fresh || !c.earned) return undefined;
    const id = setTimeout(() => burst(ref.current?.querySelector('svg'), { colors: GOLD, count: 18, spread: 90, size: 11 }), 650);
    return () => clearTimeout(id);
  }, [fresh, c.earned]);
  const rows = [
    c.base > 0 && [t('coins.base'), c.base],
    c.correct > 0 && [t('coins.correct', { n: c.correctCount, k: c.perCorrect }), c.correct],
    c.perfect > 0 && [t('coins.perfect'), c.perfect],
  ].filter(Boolean);
  return (
    <section ref={ref} className="rise rise-4 mt-6 overflow-hidden rounded-[24px] border-2 border-sun bg-sun-tint text-left shadow-[0_5px_0_var(--color-sun)]">
      <div className="flex items-center gap-4 px-5 pt-5">
        <Coin className={`size-16 flex-none ${fresh ? 'coin-flip' : ''}`} />
        <p className="font-extrabold text-saffron-dark">
          <span className="block font-display text-[2.6rem] font-black leading-none text-pine tnum">+{n}</span>
          {t('coins.earned')}
        </p>
      </div>
      {rows.length > 0 ? (
        <ul className="mt-3 grid gap-1.5 px-5 text-[15px] font-bold text-pine">
          {rows.map(([label, v]) => (
            <li key={label} className="flex items-baseline gap-2">
              <span className="flex-1">{label}</span>
              <span className="font-black text-felt-ink tnum">+{v}</span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 px-5 text-[15px] font-bold text-pine">{t('coins.zero')}</p>}
      <div className="mt-4 flex items-center gap-2 border-t-2 border-sun/60 bg-white/70 px-5 py-3 font-extrabold text-pine">
        <span className="flex-1">{t('coins.balance')}</span>
        <Coin className="size-6" />
        <span className="text-[1.2rem] font-black tnum">{c.balance}</span>
      </div>
    </section>
  );
}

function Result({ data }) {
  const { t, to, lang, errText } = useI18n();
  const r = data.result;
  const s = data.stage;
  const ended = s.phase === 'ended';
  // Жооптор дароо ачык болсо — жыйынтыктын астында ошол замат көрсөтүлөт (Google Form сыяктуу)
  const review = useLoad(
    () => (data.reviewOpen ? api(`/stages/${s._id}/review`, { lang }).then((x) => x.data) : Promise.resolve(null)),
    [s._id, lang, data.reviewOpen]
  );
  const stars = starsFor(r.score, r.maxScore);
  const shown = useCountUp(r.score);
  // Конфетти — тест жаңы эле бүткөндө гана (кайра ачканда эмес)
  const [fresh] = useState(() => Boolean(data.justFinished));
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
        <p className="mt-4 font-display text-[5.5rem] leading-none font-black text-felt-ink tnum" aria-label={`${r.score}/${r.maxScore}`}>
          {shown}<span className="text-[2.4rem] text-muted">/{r.maxScore}</span>
        </p>
        <p className="mt-1 font-extrabold text-muted">{t('result.score')}</p>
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

        {data.coins && <CoinCard c={data.coins} fresh={fresh} />}

        <div className="mt-7 grid gap-3">
          {ended && data.certificates && r.rank && (
            <div className="flex justify-center">
              <CertificateLink href={`/api/meldesh/stages/${s._id}/certificate?lang=${lang}`} winner={r.rank <= 3} />
            </div>
          )}
          {!ended && data.certificates && <p className="text-[15px] font-bold text-muted">{t('result.certLater')}</p>}
          {data.reviewOpen && (
            <a href="#answers" className="btn btn-sky"><ListChecks className="size-5" aria-hidden />{t('result.review')}</a>
          )}
          {!data.reviewOpen && s.answersMode === 'end' && <p className="text-[15px] font-bold text-muted">{t('result.reviewLater')}</p>}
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
function Quiz({ data, onFinished }) {
  const { t, to, lang, errText } = useI18n();
  const stageId = data.stage._id;
  const questions = data.questions;
  const total = questions.length;
  const letters = LETTERS[lang];

  const [idx, setIdx] = useState(() => {
    const first = questions.findIndex((q) => !data.answers[q._id]);
    return first === -1 ? 0 : first;
  });
  const [answers, setAnswers] = useState(data.answers);
  const [saveFailed, setSaveFailed] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState('');
  const [dir, setDir] = useState(1);

  // Сервердин убактысы менен шайкештик
  const offset = useMemo(() => new Date(data.serverNow).getTime() - Date.now(), [data.serverNow]);
  const deadline = new Date(data.deadline).getTime();
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now() + offset), 500);
    return () => clearInterval(id);
  }, [offset]);
  const left = deadline - now;

  // Жоопторду сактоо: ар бир суроонун акыркы жообу гана жөнөтүлөт, ийгиликсиз болсо кайталанат
  const latest = useRef({});
  const inflight = useRef(new Set());
  const save = useCallback((qid, oid, tries = 0) => {
    latest.current[qid] = oid;
    const p = api(`/stages/${stageId}/answer`, { method: 'PUT', body: { question: qid, option: oid } })
      .then(() => {
        if (latest.current[qid] === oid) delete latest.current[qid];
        if (!Object.keys(latest.current).length) setSaveFailed(false);
      })
      .catch((err) => {
        if (err.status === 409) return; // убакыт бүттү — finish өзү чечет
        setSaveFailed(true);
        if (tries < 20) {
          setTimeout(() => {
            if (latest.current[qid] === oid) save(qid, oid, tries + 1);
          }, Math.min(1000 * 2 ** tries, 8000));
        }
      })
      .finally(() => inflight.current.delete(p));
    inflight.current.add(p);
  }, [stageId]);

  const choose = (qid, oid, el) => {
    if (left <= 0) return;
    if (answers[qid] !== oid) burst(el, { count: 10, spread: 64, size: 8 });
    setAnswers((a) => ({ ...a, [qid]: oid }));
    save(qid, oid);
  };

  const finish = useCallback(async () => {
    setFinishing(true);
    setFinishError('');
    try {
      await Promise.allSettled([...inflight.current]);
      const r = await api(`/stages/${stageId}/finish`, { method: 'POST', lang });
      onFinished(r.data);
    } catch (err) {
      setFinishError(errText(err));
      setFinishing(false);
    }
  }, [stageId, lang, onFinished, errText]);

  // Убакыт бүткөндө — өзү аяктайт
  const autoFinished = useRef(false);
  useEffect(() => {
    if (left <= 0 && !autoFinished.current) {
      autoFinished.current = true;
      finish();
    }
  }, [left, finish]);

  // Баракты жабаардан мурун эскертүү
  useEffect(() => {
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const q = questions[idx];
  const answeredCount = questions.filter((x) => answers[x._id]).length;
  const unanswered = total - answeredCount;
  const urgent = left < 60000;
  const isLast = idx === total - 1;
  const go = (i) => { setDir(i < idx ? -1 : 1); setIdx(i); };

  return (
    <div className="flex min-h-dvh flex-col bg-wool">
      <header className="sticky top-0 z-20 border-b-2 border-line bg-white">
        <div className="wrap flex h-16 items-center gap-3">
          <Link
            to={to(`/c/${data.contest._id}`)}
            className="-ml-2 grid size-11 place-items-center rounded-full text-muted hover:bg-wool hover:text-ink"
            aria-label={data.contest.title}
            title={t('quiz.leave')}
          >
            <X className="size-6" aria-hidden />
          </Link>
          <p className="mr-auto font-extrabold text-muted tnum">{t('quiz.questionOf', { i: idx + 1, n: total })}</p>
          <p
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-lg font-black tnum ${urgent ? 'timer-urgent bg-berry text-white' : 'bg-sky-tint text-sky-dark'}`}
            aria-label={`${t('quiz.timeLeft')}: ${fmtClock(left)}`}
            role="timer"
          >
            <Clock className="size-5" aria-hidden />{fmtClock(left)}
          </p>
        </div>
        <div className="h-2 bg-wool">
          <div className="h-full rounded-r-full bg-felt transition-[width] duration-500" style={{ width: `${(answeredCount / total) * 100}%` }} />
        </div>
      </header>

      {saveFailed && (
        <p className="flex items-center gap-2 bg-danger-tint px-4 py-2 text-[15px] font-bold text-danger" role="alert">
          <WifiOff className="size-4 flex-none" aria-hidden />{t('quiz.saveError')}
        </p>
      )}

      <main className="wrap flex-1 pt-6 pb-36">
        <fieldset key={q._id} className={dir < 0 ? 'q-enter-back' : 'q-enter'}>
          <legend className="w-full">
            <span className="block whitespace-pre-line text-[1.45rem] font-extrabold leading-snug">{q.text}</span>
            {q.points !== 1 && <span className="mt-2 inline-block rounded-full bg-sun-tint px-3 py-0.5 text-[15px] font-extrabold text-saffron-dark">{t('quiz.points', { n: q.points })}</span>}
          </legend>
          <QuestionImage src={q.image} />
          <div className="mt-6 grid gap-3">
            {q.options.map((o, i) => {
              const on = answers[q._id] === o._id;
              const tile = TILE[i % TILE.length];
              return (
                <label
                  key={o._id}
                  data-on={on}
                  className={`option flex min-h-16 cursor-pointer items-center gap-3 rounded-[20px] border-2 bg-white px-4 py-3 ${
                    on ? tile.on : 'border-line shadow-[0_4px_0_var(--color-line)] hover:border-[#B5CBD7]'
                  }`}
                >
                  <input
                    type="radio" name={`q-${q._id}`} className="sr-only" checked={on}
                    onChange={(e) => choose(q._id, o._id, e.target.closest('label'))} disabled={left <= 0}
                  />
                  <span className={`grid size-10 flex-none place-items-center rounded-xl text-[1.1rem] font-black ${tile.chip}`}>
                    {on ? <Check className="check-pop size-6" strokeWidth={3.5} aria-hidden /> : letters[i]}
                  </span>
                  <span className="whitespace-pre-line text-[1.1rem] font-bold leading-snug">{o.text}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </main>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t-2 border-line bg-white/95 pt-3 backdrop-blur">
        <div className="wrap grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => go(Math.max(0, idx - 1))} disabled={idx === 0}>
            <ChevronLeft className="size-5" aria-hidden />{t('quiz.prev')}
          </button>
          <button type="button" className="btn btn-ghost px-3" onClick={() => setShowMap(true)} aria-label={t('quiz.map')}>
            <Grid3x3 className="size-5" aria-hidden />
          </button>
          {isLast ? (
            <button type="button" className="btn btn-sun" onClick={() => setConfirm(true)}>{t('quiz.finish')}</button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => go(Math.min(total - 1, idx + 1))}>
              {t('quiz.next')}<ChevronRight className="size-5" aria-hidden />
            </button>
          )}
        </div>
      </nav>

      <Modal open={showMap} onClose={() => setShowMap(false)} title={t('quiz.map')} labelledBy="map-title">
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
          {questions.map((x, i) => (
            <button
              key={x._id}
              type="button"
              onClick={() => { go(i); setShowMap(false); }}
              aria-current={i === idx ? 'step' : undefined}
              className={`aspect-square rounded-xl text-[16px] font-black tnum ${
                answers[x._id] ? 'bg-felt text-white shadow-[0_3px_0_var(--color-felt-dark)]' : 'border-2 border-line bg-white text-muted'
              } ${i === idx ? 'ring-3 ring-sun ring-offset-2' : ''}`}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <div className="mt-5 grid gap-2">
          <button type="button" className="btn btn-sun" onClick={() => { setShowMap(false); setConfirm(true); }}>{t('quiz.finish')}</button>
          <button type="button" className="btn btn-ghost" onClick={() => setShowMap(false)}>
            <X className="size-4" aria-hidden />{t('quiz.backToTest')}
          </button>
        </div>
      </Modal>

      <Modal open={confirm || (left <= 0 && Boolean(finishError))} onClose={() => !finishing && setConfirm(false)} title={t('quiz.confirmTitle')} labelledBy="confirm-title">
        <p className="font-bold text-muted">{unanswered ? t('quiz.unanswered', { n: unanswered }) : t('quiz.allAnswered')}</p>
        <div className="mt-3"><FormError text={finishError} /></div>
        <div className="mt-5 grid gap-2">
          <button type="button" className="btn btn-sun" onClick={finish} disabled={finishing}>
            {finishing && <Spinner />}{t('quiz.confirmFinish')}
          </button>
          {left > 0 && (
            <button type="button" className="btn btn-ghost" onClick={() => setConfirm(false)} disabled={finishing}>{t('quiz.backToTest')}</button>
          )}
        </div>
      </Modal>
    </div>
  );
}

export default function Stage() {
  const { id } = useParams();
  const { t, to, lang, errText } = useI18n();
  const { me } = useAuth();
  const { data, error, loading, reload, setData } = useLoad(
    () => (me ? api(`/stages/${id}/attempt`, { lang }).then((r) => r.data) : Promise.resolve(null)),
    [id, me?._id]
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
  return <Result data={data} />;
}
