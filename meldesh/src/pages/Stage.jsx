import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, Grid3x3, Trophy, WifiOff, X } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/useLoad';
import { fmtClock, fmtShort } from '../lib/format';
import { ErrorBox, FormError, Loading, Modal, Spinner } from '../components/ui';
import { LangSwitch } from '../components/Layout';

const LETTERS = { ky: 'АБВГДЕЖЗИК', ru: 'АБВГДЕЖЗИК', en: 'ABCDEFGHIJ' };

function Shell({ children }) {
  return <div className="min-h-dvh bg-wool">{children}</div>;
}

function TopBar({ contest, back }) {
  const { to } = useI18n();
  return (
    <header className="bg-pine text-white">
      <div className="wrap flex h-14 items-center gap-3">
        <Link to={back || to(`/c/${contest._id}`)} className="flex min-w-0 items-center gap-2 text-sm text-white/85 no-underline hover:text-white">
          <ArrowLeft className="size-4 flex-none" aria-hidden /><span className="truncate">{contest.title}</span>
        </Link>
        <div className="ml-auto"><LangSwitch /></div>
      </div>
      <div className="oimo" aria-hidden />
    </header>
  );
}

// ---------- Тест башталганга чейин ----------
function Intro({ data, onStarted }) {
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
      <div className="wrap max-w-xl pt-8 pb-12">
        <p className="font-semibold text-muted">{t('stage.n', { n: s.order })}</p>
        <h1 className="mt-1 text-[2rem] leading-tight">{s.title}</h1>
        <p className="mt-2 text-muted tnum">{t('stage.window', { a: fmtShort(s.startsAt, lang), b: fmtShort(s.endsAt, lang) })}</p>
        {s.description && <p className="mt-4 whitespace-pre-line">{s.description}</p>}

        <section className="panel mt-6 p-5">
          <h2 className="text-xl">{t('quiz.aboutTitle')}</h2>
          <ul className="mt-3 grid gap-2.5">
            {[t('quiz.rule1', { q: s.questionCount }), t('quiz.rule2', { m: s.durationMinutes }), t('quiz.rule3'), t('quiz.rule4')].map((r) => (
              <li key={r} className="flex gap-2.5">
                <span className="mt-2.5 size-1.5 flex-none rounded-full bg-felt" aria-hidden />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-6 grid gap-3">
          <FormError text={error} />
          {data.canStart ? (
            <button type="button" className="btn btn-saffron w-full text-[17px]" onClick={start} disabled={busy}>
              {busy && <Spinner />}{t('quiz.start')}
            </button>
          ) : (
            <p className="rounded-2xl border border-line bg-white px-4 py-3 text-muted">
              {data.reason === 'upcoming' ? t('stage.starts', { d: fmtShort(s.startsAt, lang) }) : t(`err.${data.reason}`)}
            </p>
          )}
        </div>
      </div>
    </Shell>
  );
}

// ---------- Натыйжа ----------
function Result({ data }) {
  const { t, to } = useI18n();
  const r = data.result;
  const s = data.stage;
  const canReview = s.phase === 'ended' && s.showAnswers;
  return (
    <Shell>
      <TopBar contest={data.contest} />
      <div className="wrap max-w-xl pt-10 pb-12 text-center">
        <p className="font-semibold text-muted">{s.title}</p>
        <h1 className="mt-1 text-[1.9rem]">{t('result.title')}</h1>
        <p className="mt-6 font-display text-[5.5rem] leading-none font-semibold text-felt-ink tnum">
          {r.score}<span className="text-[2.4rem] text-muted">/{r.maxScore}</span>
        </p>
        <p className="mt-2 text-muted">{t('result.score')}</p>
        <dl className="panel mt-8 grid grid-cols-2 divide-x divide-line text-center">
          <div className="p-4">
            <dt className="text-sm text-muted">{t('result.correct')}</dt>
            <dd className="mt-1 text-2xl font-semibold tnum">{r.correctCount}/{r.total}</dd>
          </div>
          <div className="p-4">
            <dt className="text-sm text-muted">{t('result.time')}</dt>
            <dd className="mt-1 text-2xl font-semibold tnum">{fmtClock(r.durationMs)}</dd>
          </div>
        </dl>
        <div className="mt-8 grid gap-3">
          {canReview
            ? <Link to={to(`/stage/${s._id}/review`)} className="btn btn-primary">{t('result.review')}</Link>
            : s.showAnswers && <p className="text-sm text-muted">{t('result.reviewLater')}</p>}
          <Link to={`${to(`/c/${data.contest._id}/rating`)}?stage=${s._id}`} className="btn btn-ghost">
            <Trophy className="size-5 text-saffron-dark" aria-hidden />{t('contest.rating')}
          </Link>
          <Link to={to(`/c/${data.contest._id}`)} className="btn btn-ghost">{t('result.toContest')}</Link>
        </div>
      </div>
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

  const choose = (qid, oid) => {
    if (left <= 0) return;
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

  return (
    <div className="flex min-h-dvh flex-col bg-wool">
      <header className="sticky top-0 z-20 bg-pine text-white">
        <div className="wrap flex h-14 items-center gap-3">
          <Link
            to={to(`/c/${data.contest._id}`)}
            className="-ml-2 grid size-10 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white"
            aria-label={data.contest.title}
            title={t('quiz.leave')}
          >
            <X className="size-5" aria-hidden />
          </Link>
          <p className="mr-auto text-sm font-medium text-white/85 tnum">{t('quiz.questionOf', { i: idx + 1, n: total })}</p>
          <p
            className={`rounded-full px-3 py-1 text-lg font-bold tnum ${urgent ? 'bg-danger text-white' : 'bg-white/12 text-white'}`}
            aria-label={`${t('quiz.timeLeft')}: ${fmtClock(left)}`}
            role="timer"
          >
            {fmtClock(left)}
          </p>
        </div>
        <div className="h-1.5 bg-white/10">
          <div className="h-full bg-saffron transition-[width] duration-300" style={{ width: `${(answeredCount / total) * 100}%` }} />
        </div>
      </header>

      {saveFailed && (
        <p className="flex items-center gap-2 bg-danger-tint px-4 py-2 text-sm text-danger" role="alert">
          <WifiOff className="size-4 flex-none" aria-hidden />{t('quiz.saveError')}
        </p>
      )}

      <main className="wrap flex-1 pt-6 pb-36">
        <fieldset key={q._id}>
          <legend className="w-full">
            <span className="block whitespace-pre-line text-[1.3rem] font-medium leading-snug">{q.text}</span>
            {q.points !== 1 && <span className="mt-2 block text-sm text-muted">{t('quiz.points', { n: q.points })}</span>}
          </legend>
          <div className="mt-6 grid gap-3">
            {q.options.map((o, i) => {
              const on = answers[q._id] === o._id;
              return (
                <label
                  key={o._id}
                  className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 bg-white px-4 py-3 transition-colors ${
                    on ? 'border-felt-ink bg-felt-tint' : 'border-line hover:border-muted'
                  }`}
                >
                  <input
                    type="radio" name={`q-${q._id}`} className="sr-only" checked={on}
                    onChange={() => choose(q._id, o._id)} disabled={left <= 0}
                  />
                  <span className={`grid size-8 flex-none place-items-center rounded-full text-sm font-bold ${on ? 'bg-felt-ink text-white' : 'bg-wool text-muted'}`}>
                    {letters[i]}
                  </span>
                  <span className="whitespace-pre-line text-[17px] leading-snug">{o.text}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </main>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 pt-3 backdrop-blur">
        <div className="wrap grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0}>
            <ChevronLeft className="size-5" aria-hidden />{t('quiz.prev')}
          </button>
          <button type="button" className="btn btn-ghost px-3" onClick={() => setShowMap(true)} aria-label={t('quiz.map')}>
            <Grid3x3 className="size-5" aria-hidden />
          </button>
          {isLast ? (
            <button type="button" className="btn btn-saffron" onClick={() => setConfirm(true)}>{t('quiz.finish')}</button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => setIdx((i) => Math.min(total - 1, i + 1))}>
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
              onClick={() => { setIdx(i); setShowMap(false); }}
              aria-current={i === idx ? 'step' : undefined}
              className={`aspect-square rounded-xl text-[15px] font-semibold tnum ${
                answers[x._id] ? 'bg-felt-ink text-white' : 'border border-line bg-white text-muted'
              } ${i === idx ? 'ring-2 ring-saffron ring-offset-2' : ''}`}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <div className="mt-5 grid gap-2">
          <button type="button" className="btn btn-saffron" onClick={() => { setShowMap(false); setConfirm(true); }}>{t('quiz.finish')}</button>
          <button type="button" className="btn btn-ghost" onClick={() => setShowMap(false)}>
            <X className="size-4" aria-hidden />{t('quiz.backToTest')}
          </button>
        </div>
      </Modal>

      <Modal open={confirm || (left <= 0 && Boolean(finishError))} onClose={() => !finishing && setConfirm(false)} title={t('quiz.confirmTitle')} labelledBy="confirm-title">
        <p className="text-muted">{unanswered ? t('quiz.unanswered', { n: unanswered }) : t('quiz.allAnswered')}</p>
        <div className="mt-3"><FormError text={finishError} /></div>
        <div className="mt-5 grid gap-2">
          <button type="button" className="btn btn-saffron" onClick={finish} disabled={finishing}>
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
  if (data.status === 'none') return <Intro data={data} onStarted={setData} />;
  if (data.status === 'active') return <Quiz data={data} onFinished={setData} />;
  return <Result data={data} />;
}
