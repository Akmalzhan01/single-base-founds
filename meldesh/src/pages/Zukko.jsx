import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Camera, Check, Download, Heart, ImagePlus, Palette, PencilLine, Star, X } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/useLoad';
import { fmtShort } from '../lib/format';
import { ErrorBox, FormError, Loading, Pill, Spinner } from '../components/ui';
import { burst } from '../lib/motion';

// «Зукко» — балдар журналы: сандар, боёмо + тапшырмалар, кабыл алынган боёмолордун галереясы

const LETTERS = 'АБВГДЕЖЗИК';
const MAX_PHOTO = 10 * 1024 * 1024;
const STATUS_TONE = { new: 'soon', accepted: 'open', featured: 'live', rejected: 'done' };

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

  // Мурун жөнөткөн жооптор формага толот
  const myKey = issue?.my?.updatedAt;
  useEffect(() => {
    if (!issue) return;
    setAnswers(Object.fromEntries((issue.my?.answers || []).map((a) => [String(a.taskId), { choiceIndex: a.choiceIndex, text: a.text }])));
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
        {my && <MyWork my={my} issue={issue} />}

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
                {issue.tasks.map((task, i) => (
                  <Task
                    key={task._id} task={task} n={i + 1} my={my} disabled={locked || sending}
                    value={answers[task._id]}
                    onChange={(v) => setAnswers((a) => ({ ...a, [task._id]: { ...a[task._id], ...v } }))}
                  />
                ))}
              </ol>
            </section>
          )}

          {issue.isOpen && me && (
            <div className="grid gap-3">
              <FormError text={msg.err} />
              {msg.ok && <p className="rise rounded-[20px] bg-felt-tint px-5 py-4 font-extrabold text-felt-ink" role="status">{msg.ok}</p>}
              <button type="submit" className="btn btn-primary w-full text-[1.15rem] sm:w-auto sm:justify-self-start" disabled={sending || !hasAnything}>
                {sending && <Spinner />}{my ? t('zukko.resend') : t('zukko.send')}
              </button>
              {my && <p className="text-[15px] font-bold text-muted">{t('zukko.resendNote')}</p>}
            </div>
          )}
        </form>
      </div>

      {issue.coloringEnabled && <Gallery issueId={id} key={`${id}-${me?._id || 'guest'}`} />}
    </div>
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
