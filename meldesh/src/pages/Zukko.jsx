import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Camera, Check, CircleCheck, Download, Heart, ImagePlus, KeyRound, Palette, PencilLine, Star, Trophy, X } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/useLoad';
import { fmtShort } from '../lib/format';
import { ErrorBox, FormError, Loading, Modal, Pill, Spinner } from '../components/ui';
import { burst } from '../lib/motion';

// «Зукко» — балдар журналы: сандар, боёмо + тапшырмалар, кабыл алынган боёмолордун галереясы

const LETTERS = 'АБВГДЕЖЗИК';
const MAX_PHOTO = 10 * 1024 * 1024;
const STATUS_TONE = { new: 'soon', accepted: 'open', featured: 'live', rejected: 'done' };
const MEDAL = ['bg-sun text-pine', 'bg-[#D5DEE4] text-ink', 'bg-[#EDB886] text-[#6B3A12]'];
// «22-декабрь, 10:05:07» — ТОП-10до секундасы менен
const fmtSec = (d, lang) => (d ? `${fmtShort(d, lang)}:${String(new Date(d).getSeconds()).padStart(2, '0')}` : '');
const p2 = (n) => String(n).padStart(2, '0');
const fmtTimeSec = (d) => { const x = new Date(d); return `${p2(x.getHours())}:${p2(x.getMinutes())}:${p2(x.getSeconds())}`; };
const fmtDayOnly = (d, lang) => fmtShort(d, lang).split(',')[0];

function IssueStatus({ issue }) {
  const { t, lang } = useI18n();
  if (!issue.isOpen) return <Pill tone="done">{t('zukko.closed')}</Pill>;
  return <Pill tone="open">{issue.deadline ? t('zukko.openUntil', { d: fmtShort(issue.deadline, lang) }) : t('zukko.open')}</Pill>;
}

// Мукаба жок болсо — журналдын түсүндөгү жөнөкөй белги
function Cover({ issue, className = '' }) {
  if (issue.coverUrl) return <img src={issue.coverUrl} alt="" className={`bg-white object-cover ${className}`} />;
  return (
    <div className={`grid place-items-center bg-sun-tint text-saffron-dark ${className}`} aria-hidden>
      <Palette className="size-14" strokeWidth={1.6} />
    </div>
  );
}

// ---------- Сандардын тизмеси ----------
export function ZukkoList() {
  const { t, to, errText } = useI18n();
  const { data, error, reload } = useLoad(() => api('/zukko/issues').then((r) => r.data), []);
  return (
    <div className="wrap pt-8 pb-12">
      <h1 className="rise text-[2.3rem]">{t('nav.zukko')}</h1>
      <p className="mt-2 max-w-2xl text-[1.1rem] font-bold text-muted">{t('zukko.lead')}</p>
      {error && <div className="mt-6"><ErrorBox text={errText(error)} onRetry={reload} retryLabel={t('common.retry')} /></div>}
      {!data && !error && <Loading />}
      {data && !data.length && <p className="panel mt-6 p-6 text-center font-bold text-muted">{t('zukko.empty')}</p>}
      {data && data.length > 0 && (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((i) => (
            <li key={i._id}>
              <Link to={to(`/zukko/${i._id}`)} className="panel group flex h-full flex-col overflow-hidden text-ink no-underline transition-transform hover:-translate-y-0.5">
                <Cover issue={i} className="aspect-[3/2] w-full" />
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <p className="font-display text-[15px] font-black text-saffron-dark">{t('nav.zukko')} {t('zukko.issueN', { n: i.number })}</p>
                  <h2 className="text-[1.3rem] leading-snug group-hover:text-sky-dark">{i.title}</h2>
                  <div className="mt-auto pt-1"><IssueStatus issue={i} /></div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------- Бир сан ----------
function MyWork({ my, issue }) {
  const { t, lang } = useI18n();
  return (
    <section className={`mt-6 rounded-[24px] border-2 p-5 ${my.status === 'featured' ? 'border-sun bg-sun-tint' : 'border-line bg-white'}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="text-[1.3rem]">{t('zukko.myTitle')}</h2>
        <Pill tone={STATUS_TONE[my.status]}>
          {my.status === 'featured' && <Star className="size-4 fill-current" aria-hidden />}{t(`zukko.status.${my.status}`)}
        </Pill>
      </div>
      <p className="mt-2 font-bold text-muted">{t(`zukko.my.${my.status}`, { d: fmtShort(my.updatedAt, lang) })}</p>
      {my.status !== 'new' && my.status !== 'rejected' && my.photoUrl && (
        <p className="mt-2 flex items-center gap-1.5 font-extrabold text-berry-dark"><Heart className="size-5 fill-current" aria-hidden />{my.likesCount}</p>
      )}
      {my.score !== undefined && (
        <p className="mt-2 font-extrabold text-felt-ink">{t('zukko.score', { n: my.score, m: issue.tasks.length })}</p>
      )}
    </section>
  );
}

function PhotoPicker({ file, setFile, current, disabled, onError }) {
  const { t } = useI18n();
  const [preview, setPreview] = useState('');
  // Ачылбай калган сүрөт (мисалы HEIC'ти браузер көрсөтө албайт) — ошол дарек гана эсептелет
  const [brokenSrc, setBrokenSrc] = useState('');
  useEffect(() => {
    if (!file) { setPreview(''); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const src = preview || current;
  const pick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > MAX_PHOTO) { onError('photo_too_big'); return; }
    onError('');
    setFile(f);
  };
  return (
    <label className={`mt-4 flex flex-col items-center justify-center gap-3 rounded-[20px] border-2 border-dashed p-5 text-center ${
      disabled ? 'border-line bg-wool' : 'cursor-pointer border-sky/50 bg-sky-tint/40 hover:bg-sky-tint'
    }`}>
      {src && src !== brokenSrc ? (
        <img key={src} src={src} alt="" onError={() => setBrokenSrc(src)} className="max-h-80 rounded-xl bg-white object-contain shadow-sm" />
      ) : file ? (
        <span className="flex items-center gap-2 rounded-xl bg-white px-4 py-3 font-bold"><ImagePlus className="size-5 text-sky-dark" aria-hidden />{file.name}</span>
      ) : (
        <span className="grid size-16 place-items-center rounded-full bg-white text-sky-dark shadow-sm"><Camera className="size-8" aria-hidden /></span>
      )}
      {!disabled && (
        <span className="btn btn-ghost pointer-events-none">{src || file ? t('zukko.otherPhoto') : t('zukko.pickPhoto')}</span>
      )}
      {!disabled && <span className="text-[14px] font-bold text-muted">{t('zukko.photoHint')}</span>}
      <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="sr-only" disabled={disabled} onChange={pick} />
    </label>
  );
}

// Сыр сөз: бала жазат, «Текшерүү» (же Enter) — натыйжа ошол замат, аракет саны чектелген
function WordTask({ issueId, task, n, answer, canTry, onDone }) {
  const { t, errText } = useI18n();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [wrongLeft, setWrongLeft] = useState(null);
  const [yay, setYay] = useState(null);
  const btnRef = useRef(null);
  const solved = answer?.isCorrect === true;
  const left = answer ? answer.attemptsLeft : task.maxAttempts;

  const check = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    setErr('');
    try {
      const r = await api(`/zukko/issues/${issueId}/word/${task._id}`, { method: 'POST', body: { text } });
      if (r.data.correct) {
        setWrongLeft(null);
        burst(btnRef.current, { count: 26, spread: 130, size: 9 });
        setYay({ place: r.data.place });
      } else {
        setWrongLeft(r.data.attemptsLeft);
        setText('');
      }
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
      onDone();
    }
  };

  return (
    <li className="panel p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-9 flex-none place-items-center rounded-full bg-sun font-black text-pine tnum">{n}</span>
        <div className="min-w-0 flex-1 pt-1">
          <p className="inline-flex items-center gap-1.5 text-[14px] font-black text-berry-dark"><KeyRound className="size-4" aria-hidden />{t('zukko.word.badge')}</p>
          <p className="whitespace-pre-line text-[1.15rem] font-extrabold leading-snug">{task.question}</p>
        </div>
      </div>
      {solved ? (
        <div className="rise mt-4 flex items-start gap-3 rounded-[18px] bg-felt-tint px-4 py-3 text-felt-ink">
          <CircleCheck className="mt-0.5 size-6 flex-none" aria-hidden />
          <div className="font-extrabold">
            <p>{t('zukko.word.solved', { w: answer.text })}</p>
            {answer.place && <p className="mt-0.5 text-[15px]">{t('zukko.word.place', { n: answer.place })}</p>}
          </div>
        </div>
      ) : answer && left <= 0 ? (
        <p className="mt-4 rounded-[18px] bg-[#EAF0F3] px-4 py-3 font-extrabold text-muted">{t('zukko.word.out')}</p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <input
              className="input min-w-0 flex-1 text-[1.15rem] font-extrabold tracking-wide uppercase placeholder:normal-case placeholder:font-bold placeholder:tracking-normal"
              value={text} maxLength={200} disabled={!canTry || busy} autoComplete="off" spellCheck={false}
              placeholder={t('zukko.word.placeholder')} aria-label={task.question}
              onChange={(e) => { setText(e.target.value); setWrongLeft(null); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); check(); } }}
            />
            <button ref={btnRef} type="button" className="btn btn-primary" disabled={!canTry || busy || !text.trim()} onClick={check}>
              {busy && <Spinner />}{t('zukko.word.check')}
            </button>
          </div>
          {wrongLeft !== null && <p className="rise mt-3 rounded-[16px] bg-danger-tint px-4 py-2.5 font-extrabold text-danger" role="status">{t('zukko.word.wrong', { n: wrongLeft })}</p>}
          {wrongLeft === null && canTry && <p className="mt-2 text-[15px] font-bold text-muted">{t('zukko.word.tries', { n: left })}</p>}
          {err && <div className="mt-3"><FormError text={err} /></div>}
        </>
      )}
      <Modal open={Boolean(yay)} onClose={() => setYay(null)} labelledBy={`yay-${task._id}`}>
        <div className="text-center">
          <p id={`yay-${task._id}`} className="font-display text-[1.6rem] font-black leading-tight">{t('zukko.word.yay')}</p>
          {yay?.place && <p className="mt-3 text-[1.15rem] font-extrabold text-felt-ink">{t('zukko.word.place', { n: yay.place })}</p>}
          <button type="button" className="btn btn-primary mt-5 w-full" onClick={() => setYay(null)}>{t('zukko.word.ok')}</button>
        </div>
      </Modal>
    </li>
  );
}

function Task({ task, n, value, onChange, disabled, my }) {
  const { t } = useI18n();
  const answer = my?.answers.find((a) => String(a.taskId) === String(task._id));
  const correct = my?.correct?.[task._id];
  const verdict = answer && 'isCorrect' in answer ? answer.isCorrect : undefined;
  return (
    <li className="panel p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-9 flex-none place-items-center rounded-full bg-sun font-black text-pine tnum">{n}</span>
        <p className="min-w-0 flex-1 pt-1 whitespace-pre-line text-[1.15rem] font-extrabold leading-snug">{task.question}</p>
        {verdict === true && <Pill tone="open"><Check className="size-4" strokeWidth={3} aria-hidden />{t('zukko.right')}</Pill>}
        {verdict === false && <Pill tone="danger"><X className="size-4" strokeWidth={3} aria-hidden />{t('zukko.wrong')}</Pill>}
        {verdict === null && <Pill tone="soon">{t('zukko.pending')}</Pill>}
      </div>
      {task.type === 'choice' ? (
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {task.options.map((o, i) => {
            const on = value?.choiceIndex === i;
            const isRight = correct === i;
            const tone = correct !== undefined
              ? (isRight ? 'border-felt bg-felt-tint' : on ? 'border-danger bg-danger-tint' : 'border-line bg-white')
              : on ? 'border-sky bg-sky-tint shadow-[0_3px_0_var(--color-sky-dark)]' : 'border-line bg-white shadow-[0_3px_0_var(--color-line)] hover:border-[#B5CBD7]';
            return (
              <label key={o} className={`option flex min-h-14 items-center gap-3 rounded-[18px] border-2 px-3.5 py-2.5 ${disabled ? 'cursor-default' : 'cursor-pointer'} ${tone}`}>
                <input
                  type="radio" name={`t-${task._id}`} className="sr-only" checked={on} disabled={disabled}
                  onChange={(e) => { burst(e.target.closest('label'), { count: 8, spread: 50, size: 7 }); onChange({ choiceIndex: i }); }}
                />
                <span className={`grid size-9 flex-none place-items-center rounded-xl font-black ${on ? 'bg-sky text-white' : 'bg-wool text-muted'}`}>
                  {on ? <Check className="check-pop size-5" strokeWidth={3.5} aria-hidden /> : LETTERS[i]}
                </span>
                <span className="text-[1.05rem] font-bold leading-snug">{o}</span>
              </label>
            );
          })}
        </div>
      ) : (
        <textarea
          className="input mt-4 min-h-24" rows={3} maxLength={2000} disabled={disabled}
          placeholder={t('zukko.yourAnswer')} value={value?.text || ''}
          onChange={(e) => onChange({ text: e.target.value })}
        />
      )}
    </li>
  );
}

export function ZukkoIssue() {
  const { id } = useParams();
  const { t, to, lang, errText } = useI18n();
  const { me } = useAuth();
  const { data: issue, error, reload, setData } = useLoad(() => api(`/zukko/issues/${id}`).then((r) => r.data), [id, me?._id]);

  const [answers, setAnswers] = useState({});
  const [photo, setPhoto] = useState(null);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState({ ok: '', err: '' });
  const formRef = useRef(null);

  const [leadersKey, setLeadersKey] = useState(0);

  // Мурун жөнөткөн жооптор формага толот (сыр сөздөр өзүнчө — алар формага кирбейт).
  // Толтурулуп, али жөнөтүлбөгөн жооптор өчпөйт
  const myKey = issue?.my?.updatedAt;
  useEffect(() => {
    if (!issue) return;
    const words = new Set(issue.tasks.filter((x) => x.type === 'word').map((x) => String(x._id)));
    const saved = (issue.my?.answers || []).filter((a) => !words.has(String(a.taskId)));
    setAnswers((cur) => ({ ...cur, ...Object.fromEntries(saved.map((a) => [String(a.taskId), { choiceIndex: a.choiceIndex, text: a.text }])) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issue?._id, myKey]);

  if (error) {
    return (
      <div className="wrap max-w-3xl py-10">
        <ErrorBox text={errText(error)} onRetry={error.status === 404 ? undefined : reload} retryLabel={t('common.retry')} />
        <Link to={to('/zukko')} className="btn btn-ghost mt-4">{t('zukko.all')}</Link>
      </div>
    );
  }
  if (!issue || me === undefined) return <Loading />;

  const my = issue.my;
  const locked = !issue.isOpen || !me;
  const isWord = (taskId) => issue.tasks.some((x) => x.type === 'word' && String(x._id) === String(taskId));
  // Сыр сөздү гана тапкан болсо — «ишиң текшерилүүдө» карточкасы керек эмес
  const hasWork = Boolean(my && (my.photoUrl || my.answers.some((a) => !isWord(a.taskId))));
  const formTasks = issue.tasks.filter((x) => x.type !== 'word').length;
  const hasWords = issue.tasks.length > formTasks;

  // Сыр сөз текшерилгенден кийин: баланын иши жана жеңүүчүлөр жаңыланат
  const onWordDone = async () => {
    setLeadersKey((k) => k + 1);
    try {
      const r = await api(`/zukko/issues/${id}/my`);
      setData({ ...issue, my: r.data });
    } catch { /* кийинки жүктөөдө жаңыланат */ }
  };
  const hasAnything = photo || Object.values(answers).some((a) => a && (Number.isInteger(a.choiceIndex) || (a.text || '').trim()));

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    setMsg({ ok: '', err: '' });
    try {
      const fd = new FormData();
      if (photo) fd.append('photo', photo);
      fd.append('answers', JSON.stringify(Object.entries(answers).map(([taskId, v]) => ({ taskId, ...v }))));
      const r = await api(`/zukko/issues/${id}/submit`, { method: 'POST', body: fd });
      setData({ ...issue, my: r.data });
      setMsg({ ok: photo || r.data.photoUrl ? t('zukko.sent') : t('zukko.sentAnswers'), err: '' });
      setPhoto(null);
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      setMsg({ ok: '', err: errText(err) });
    } finally {
      setSending(false);
    }
  };

  const next = encodeURIComponent(to(`/zukko/${id}`));

  return (
    <div className="pb-12">
      <div className="wrap max-w-3xl pt-6">
        <Link to={to('/zukko')} className="inline-flex items-center gap-1.5 font-extrabold text-sky-dark no-underline hover:text-ink">
          <ArrowLeft className="size-5" aria-hidden />{t('zukko.all')}
        </Link>
        <header className={`mt-4 grid gap-5 sm:items-start ${issue.coverUrl ? 'sm:grid-cols-[220px_1fr]' : ''}`}>
          {issue.coverUrl && <Cover issue={issue} className="aspect-[3/4] w-full max-w-[220px] rounded-[22px] border-2 border-line max-sm:aspect-[3/2] max-sm:max-w-none" />}
          <div>
            <p className="font-display text-[17px] font-black text-saffron-dark">{t('nav.zukko')} {t('zukko.issueN', { n: issue.number })}</p>
            <h1 className="rise mt-1 text-[2.2rem] leading-tight">{issue.title}</h1>
            <div className="mt-3"><IssueStatus issue={issue} /></div>
            {issue.description && <p className="mt-4 whitespace-pre-line text-[1.05rem]">{issue.description}</p>}
          </div>
        </header>

        {!me && (
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-[24px] border-2 border-sun bg-sun-tint p-5">
            <p className="w-full font-extrabold text-pine">{t('zukko.loginFirst')}</p>
            <Link to={`${to('/login')}?next=${next}`} className="btn btn-primary">{t('nav.login')}</Link>
            <Link to={`${to('/register')}?next=${next}`} className="btn btn-ghost">{t('zukko.register')}</Link>
          </div>
        )}
        {me && !issue.isOpen && <p className="mt-6 rounded-[20px] bg-[#EAF0F3] px-5 py-4 font-extrabold text-muted">{t('zukko.closedNote')}</p>}
        {hasWork && <MyWork my={my} issue={issue} />}

        <form ref={formRef} onSubmit={submit} className="mt-8 grid scroll-mt-24 gap-8">
          {issue.coloringEnabled && (
            <section>
              <h2 className="flex items-center gap-2 text-[1.6rem]"><Palette className="size-7 text-berry" aria-hidden />{t('zukko.coloring')}</h2>
              <p className="mt-1 font-bold text-muted">{t('zukko.coloringHint')}</p>
              {issue.coloringUrl && (
                <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-bold text-muted">
                  {t('zukko.noMagazine')}
                  <a href={issue.coloringUrl} target="_blank" rel="noreferrer" download className="inline-flex items-center gap-1 font-extrabold text-sky-dark">
                    <Download className="size-4" aria-hidden />{t('zukko.download')}
                  </a>
                </p>
              )}
              <PhotoPicker
                file={photo} setFile={setPhoto} current={my?.photoUrl} disabled={locked || sending}
                onError={(code) => setMsg({ ok: '', err: code ? errText({ message: code }) : '' })}
              />
            </section>
          )}

          {issue.tasks.length > 0 && (
            <section>
              <h2 className="flex items-center gap-2 text-[1.6rem]"><PencilLine className="size-7 text-sky" aria-hidden />{t('zukko.tasks')}</h2>
              <ol className="mt-3 grid gap-3">
                {issue.tasks.map((task, i) => (task.type === 'word' ? (
                  <WordTask
                    key={task._id} issueId={id} task={task} n={i + 1} canTry={!locked}
                    answer={my?.answers.find((a) => String(a.taskId) === String(task._id))}
                    onDone={onWordDone}
                  />
                ) : (
                  <Task
                    key={task._id} task={task} n={i + 1} my={my} disabled={locked || sending}
                    value={answers[task._id]}
                    onChange={(v) => setAnswers((a) => ({ ...a, [task._id]: { ...a[task._id], ...v } }))}
                  />
                )))}
              </ol>
            </section>
          )}

          {issue.isOpen && me && (issue.coloringEnabled || formTasks > 0) && (
            <div className="grid gap-3">
              <FormError text={msg.err} />
              {msg.ok && <p className="rise rounded-[20px] bg-felt-tint px-5 py-4 font-extrabold text-felt-ink" role="status">{msg.ok}</p>}
              <button type="submit" className="btn btn-primary w-full text-[1.15rem] sm:w-auto sm:justify-self-start" disabled={sending || !hasAnything}>
                {sending && <Spinner />}{hasWork ? t('zukko.resend') : t('zukko.send')}
              </button>
              {hasWork && <p className="text-[15px] font-bold text-muted">{t('zukko.resendNote')}</p>}
            </div>
          )}
        </form>
      </div>

      {(hasWords || issue.coloringEnabled) && <Leaders issueId={id} withLikes={issue.coloringEnabled} refreshKey={leadersKey} />}
      {issue.coloringEnabled && <Gallery issueId={id} key={`${id}-${me?._id || 'guest'}`} />}
    </div>
  );
}

// ---------- Жеңүүчүлөр: сыр сөз ТОП-10 жана лайк ТОП-3 ----------
function Leaders({ issueId, withLikes, refreshKey }) {
  const { t, lang } = useI18n();
  const { data } = useLoad(() => api(`/zukko/issues/${issueId}/leaders`).then((r) => r.data), [issueId, refreshKey]);
  if (!data || (!data.word.length && !withLikes)) return null;
  const Medal = ({ place }) => (
    <span className={`grid size-8 flex-none place-items-center rounded-full text-[15px] font-black tnum ${MEDAL[place - 1] || 'bg-wool text-muted'}`}>{place}</span>
  );
  return (
    <section className="wrap mt-12 max-w-5xl" aria-labelledby="leaders-title">
      <h2 id="leaders-title" className="flex items-center gap-2 text-[1.9rem]"><Trophy className="size-8 text-saffron-dark" aria-hidden />{t('zukko.leaders')}</h2>
      <div className={`mt-4 grid gap-4 ${data.word.length && withLikes ? 'lg:grid-cols-2' : ''}`}>
        {data.word.map((w) => (
          <div key={w.taskId} className="panel p-5">
            <h3 className="text-[1.2rem]">{t('zukko.leaders.word')}</h3>
            <p className="mt-1 line-clamp-2 font-bold text-muted">{w.question}</p>
            {w.top.length ? (
              <>
                <ol className="mt-3 grid gap-1.5">
                  {w.top.map((r) => (
                    <li key={r.place} className={`flex items-center gap-3 rounded-2xl px-2.5 py-1.5 ${r.place <= 3 ? 'bg-sun-tint/70' : ''}`}>
                      <Medal place={r.place} />
                      <span className="min-w-0 flex-1 truncate font-extrabold">
                        {r.name}{r.age ? <span className="font-bold text-muted">, {t('zukko.age', { n: r.age })}</span> : null}
                      </span>
                      <span className="flex-none text-right leading-tight text-muted tnum" title={fmtSec(r.at, lang)}>
                        <span className="block text-[14px] font-extrabold">{fmtTimeSec(r.at)}</span>
                        <span className="block text-[12px] font-bold">{fmtDayOnly(r.at, lang)}</span>
                      </span>
                    </li>
                  ))}
                </ol>
                <p className="mt-3 text-[15px] font-extrabold text-felt-ink">{t('zukko.leaders.total', { n: w.totalCorrect })}</p>
              </>
            ) : <p className="mt-3 font-bold text-muted">{t('zukko.leaders.none')}</p>}
          </div>
        ))}
        {withLikes && (
          <div className="panel p-5">
            <h3 className="text-[1.2rem]">{t('zukko.leaders.likes')}</h3>
            {data.likes.length ? (
              <ol className="mt-4 grid grid-cols-3 gap-3">
                {data.likes.map((l) => (
                  <li key={l.submissionId} className="relative">
                    <img src={l.photoUrl} alt="" loading="lazy" className="aspect-[3/4] w-full rounded-2xl border-2 border-line bg-white object-cover" />
                    <span className="absolute -top-2 -left-2"><Medal place={l.place} /></span>
                    <p className="mt-1.5 truncate font-extrabold leading-tight">{l.name}</p>
                    <p className="flex items-center gap-1 text-[14px] font-extrabold text-berry-dark"><Heart className="size-4 fill-current" aria-hidden />{l.likesCount}</p>
                  </li>
                ))}
              </ol>
            ) : <p className="mt-3 font-bold text-muted">{t('zukko.leaders.noLikes')}</p>}
          </div>
        )}
      </div>
    </section>
  );
}

// ---------- Галерея ----------
function LikeButton({ item, onLike, light = false }) {
  const { t } = useI18n();
  const { me } = useAuth();
  const on = item.liked;
  const title = item.mine ? t('zukko.mine') : !me ? t('zukko.likeLogin') : on ? t('zukko.unlike') : t('zukko.like');
  return (
    <button
      type="button"
      disabled={item.mine}
      onClick={(e) => { e.stopPropagation(); onLike(item, e.currentTarget); }}
      title={title}
      aria-label={`${title}: ${item.likesCount}`}
      aria-pressed={on}
      className={`flex min-h-10 items-center gap-1.5 rounded-full px-3 font-black tnum transition-colors ${
        on ? 'bg-berry text-white' : light ? 'bg-white text-ink' : 'bg-berry-tint text-berry-dark hover:bg-[#FBD3DA]'
      } ${item.mine ? 'opacity-60' : ''}`}
    >
      <Heart className={`size-5 ${on ? 'fill-current' : ''}`} aria-hidden />{item.likesCount}
    </button>
  );
}

function Gallery({ issueId }) {
  const { t, to, errText } = useI18n();
  const { me } = useAuth();
  const [sort, setSort] = useState('top');
  const [items, setItems] = useState(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [big, setBig] = useState(null);

  const load = async (p, s, append) => {
    setBusy(true);
    try {
      const r = await api(`/zukko/issues/${issueId}/gallery?sort=${s}&page=${p}`);
      setItems((prev) => (append && prev ? [...prev, ...r.data.items.filter((x) => !prev.some((y) => y._id === x._id))] : r.data.items));
      setPage(r.data.page);
      setPages(r.data.pages);
      setErr('');
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(1, sort, false); }, [issueId, sort]);

  const like = async (item, el) => {
    if (!me) { setErr(t('zukko.likeLogin')); return; }
    if (!item.liked) burst(el, { count: 10, spread: 60, size: 8, colors: ['#E2465A', '#FDE8EB', '#F6B92B'] });
    try {
      const r = await api(`/zukko/submissions/${item._id}/like`, { method: 'POST' });
      const patch = (x) => (x._id === item._id ? { ...x, liked: r.data.liked, likesCount: r.data.likesCount } : x);
      setItems((list) => list.map(patch));
      setBig((b) => (b ? patch(b) : b));
      setErr('');
    } catch (e) {
      setErr(errText(e));
    }
  };

  return (
    <section className="wrap mt-12 max-w-5xl" aria-labelledby="gallery-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="gallery-title" className="text-[1.9rem]">{t('zukko.gallery')}</h2>
        <div className="flex rounded-full bg-sky-tint p-1 text-[15px] font-extrabold" role="tablist">
          {[['top', t('zukko.top')], ['new', t('zukko.newest')]].map(([k, label]) => (
            <button
              key={k} type="button" role="tab" aria-selected={sort === k} onClick={() => setSort(k)}
              className={`min-h-9 rounded-full px-3.5 ${sort === k ? 'bg-sky text-white shadow-[0_2px_0_var(--color-sky-dark)]' : 'text-sky-dark hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {!me && (
        <p className="mt-2 font-bold text-muted">
          <Link to={`${to('/login')}?next=${encodeURIComponent(to(`/zukko/${issueId}`))}`} className="font-extrabold text-sky-dark">{t('zukko.likeLogin')}</Link>
        </p>
      )}
      {err && <div className="mt-3"><FormError text={err} /></div>}
      {!items && busy && <Loading />}
      {items && !items.length && <p className="panel mt-4 p-6 text-center font-bold text-muted">{t('zukko.galleryEmpty')}</p>}
      {items && items.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => (
            <li key={item._id} className="panel relative overflow-hidden">
              <button type="button" onClick={() => setBig(item)} className="block w-full cursor-zoom-in" aria-label={item.author.name}>
                <img src={item.photoUrl} alt="" loading="lazy" className="aspect-square w-full bg-white object-cover" />
              </button>
              {item.featured && (
                <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-sun px-2.5 py-0.5 text-[13px] font-black text-pine shadow">
                  <Star className="size-3.5 fill-current" aria-hidden />{t('zukko.featured')}
                </span>
              )}
              <div className="flex items-center justify-between gap-2 p-2.5">
                <p className="min-w-0 truncate font-extrabold leading-tight">
                  {item.author.name}
                  {item.author.age ? <span className="block text-[13px] font-bold text-muted">{t('zukko.age', { n: item.author.age })}</span> : null}
                </p>
                <LikeButton item={item} onLike={like} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {items && page < pages && (
        <div className="mt-5 text-center">
          <button type="button" className="btn btn-ghost" onClick={() => load(page + 1, sort, true)} disabled={busy}>
            {busy && <Spinner />}{t('zukko.more')}
          </button>
        </div>
      )}

      {big && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-pine/90 p-4" onClick={() => setBig(null)} role="dialog" aria-modal="true" aria-label={big.author.name}>
          <button type="button" onClick={() => setBig(null)} className="absolute top-4 right-4 grid size-11 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25" aria-label={t('zukko.close')}>
            <X className="size-6" aria-hidden />
          </button>
          <img src={big.photoUrl} alt="" className="max-h-[78vh] max-w-full rounded-2xl bg-white object-contain" onClick={(e) => e.stopPropagation()} />
          <div className="flex items-center gap-3 text-white" onClick={(e) => e.stopPropagation()}>
            <span className="text-[1.15rem] font-extrabold">
              {big.author.name}{big.author.age ? `, ${t('zukko.age', { n: big.author.age })}` : ''}
            </span>
            <LikeButton item={big} onLike={like} light />
          </div>
        </div>
      )}
    </section>
  );
}
