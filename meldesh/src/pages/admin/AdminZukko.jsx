import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, Check, Heart, Inbox, ListChecks, PencilLine, Plus, Star, Trash2, X } from 'lucide-react';
import { api } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { fmtDateTime, fmtPhone, toLocalInput } from '../../lib/format';
import { ErrorBox, Field, FormError, Loading, Pill, Spinner } from '../../components/ui';
import { ImageInput, PageHead, Toggle, errMsg } from './adminUi';

// «Зукко» журналы: сандар, алардын тапшырмалары жана балдардын иштерин текшерүү

const ISSUE_STATUS = {
  draft: { label: 'Долбоор', tone: 'soon' },
  published: { label: 'Жарыяланган', tone: 'open' },
  closed: { label: 'Жабык', tone: 'done' },
};
const WORK_STATUS = {
  new: { label: 'Жаңы', tone: 'soon' },
  accepted: { label: 'Кабыл алынды', tone: 'open' },
  featured: { label: 'Журналга', tone: 'live' },
  rejected: { label: 'Четке кагылды', tone: 'danger' },
};
const LETTERS = 'АБВГДЕЖЗИК';

// Зукконун админ API'си: /api/meldesh/zukko/admin/...
const zApi = (path, opts) => api(`/zukko/admin${path}`, opts);

let keySeq = 0;
const newKey = () => `z${++keySeq}`;
const blankTask = (type) => ({ key: newKey(), type, question: '', options: type === 'choice' ? ['', '', ''] : [], correctIndex: null });

// ---------- Сандардын тизмеси ----------
export function ZukkoIssues() {
  const { data, error, reload } = useLoad(() => zApi('/issues').then((r) => r.data), []);
  const fresh = data?.reduce((n, i) => n + i.submissions.fresh, 0) || 0;
  return (
    <>
      <PageHead title="Зукко">
        <Link to="/admin/zukko/works?status=new" className="btn btn-ghost">
          <Inbox className="size-5" aria-hidden />Балдардын иштери
          {fresh > 0 && <span className="rounded-full bg-berry px-2 text-sm font-bold text-white tnum">{fresh}</span>}
        </Link>
        <Link to="/admin/zukko/new" className="btn btn-primary"><Plus className="size-5" aria-hidden />Жаңы сан</Link>
      </PageHead>
      <p className="-mt-3 mb-5 max-w-3xl text-sm text-muted">
        Балдар журналдагы боёмону боёп сүрөтүн жүктөйт жана сандын тапшырмаларына жооп берет. Кабыл алынган же журналга тандалган боёмолор
        сайттагы галереяга чыгат: бала аты жана жашы менен гана көрүнөт, башка балдар лайк басат.
      </p>
      {error && <ErrorBox text={errMsg(error)} onRetry={reload} retryLabel="Кайра жүктөө" />}
      {!data && !error && <Loading />}
      {data && !data.length && (
        <div className="panel p-6">
          <p className="text-muted">Сан али түзүлгөн жок. Биринчи санды түзүп, «Жарыяланган» абалын коюңуз — ал сайтта чыгат.</p>
          <Link to="/admin/zukko/new" className="btn btn-primary mt-4">Сан түзүү</Link>
        </div>
      )}
      {data?.length > 0 && (
        <ul className="panel divide-y divide-line">
          {data.map((i) => (
            <li key={i._id} className="grid gap-3 px-4 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
              <Link to={`/admin/zukko/${i._id}`} className="flex min-w-0 items-center gap-3 text-ink no-underline hover:text-felt-ink">
                {i.coverUrl
                  ? <img src={i.coverUrl} alt="" className="size-14 flex-none rounded-lg border border-line object-cover" />
                  : <span className="grid size-14 flex-none place-items-center rounded-lg bg-sun-tint font-bold text-saffron-dark tnum">№{i.number}</span>}
                <span className="min-w-0">
                  <span className="block font-semibold">№{i.number}. {i.title}</span>
                  <span className="text-sm text-muted">
                    {i.tasks} тапшырма{i.coloringEnabled ? ', боёмо кабыл алынат' : ''}{i.deadline ? `, мөөнөтү ${fmtDateTime(i.deadline)}` : ''}
                  </span>
                </span>
              </Link>
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone={ISSUE_STATUS[i.status].tone}>{ISSUE_STATUS[i.status].label}</Pill>
                <Link to={`/admin/zukko/works?issue=${i._id}`} className="btn btn-sm btn-ghost">
                  {i.submissions.total} иш
                  {i.submissions.fresh > 0 && <span className="rounded-full bg-berry px-1.5 text-xs font-bold text-white tnum">{i.submissions.fresh} жаңы</span>}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

// ---------- Санды түзүү / оңдоо ----------
function TaskCard({ task, index, count, onChange, onRemove, onMove }) {
  const setOpt = (i, v) => onChange({ ...task, options: task.options.map((o, j) => (j === i ? v : o)) });
  const removeOpt = (i) => onChange({
    ...task,
    options: task.options.filter((_, j) => j !== i),
    correctIndex: task.correctIndex === i ? null : task.correctIndex > i ? task.correctIndex - 1 : task.correctIndex,
  });
  return (
    <li className="panel p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold tnum">{index + 1}.</span>
        <div className="flex rounded-full bg-wool p-1 text-sm font-semibold" role="radiogroup" aria-label="Тапшырманын түрү">
          {[['choice', 'Варианттуу'], ['text', 'Эркин жооп']].map(([k, label]) => (
            <button
              key={k} type="button" role="radio" aria-checked={task.type === k}
              onClick={() => onChange({ ...task, type: k, options: k === 'choice' && !task.options.length ? ['', '', ''] : task.options })}
              className={`min-h-8 rounded-full px-3 ${task.type === k ? 'bg-pine text-white' : 'text-muted hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="ml-auto" />
        <button type="button" className="grid size-9 place-items-center rounded-lg text-muted hover:bg-wool disabled:opacity-30" onClick={() => onMove(-1)} disabled={index === 0} aria-label="Жогору"><ArrowUp className="size-4" /></button>
        <button type="button" className="grid size-9 place-items-center rounded-lg text-muted hover:bg-wool disabled:opacity-30" onClick={() => onMove(1)} disabled={index === count - 1} aria-label="Төмөн"><ArrowDown className="size-4" /></button>
        <button type="button" className="grid size-9 place-items-center rounded-lg text-danger hover:bg-danger-tint" onClick={onRemove} aria-label="Тапшырманы өчүрүү"><Trash2 className="size-4" /></button>
      </div>
      <textarea
        className="input mt-3 min-h-16" placeholder="Суроо же тапшырма" value={task.question}
        onChange={(e) => onChange({ ...task, question: e.target.value })}
      />
      {task.type === 'choice' ? (
        <>
          <ul className="mt-3 grid gap-2">
            {task.options.map((o, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <li key={i} className="flex items-center gap-2">
                <label className={`flex size-11 flex-none cursor-pointer items-center justify-center rounded-lg border ${task.correctIndex === i ? 'border-felt-ink bg-felt-tint' : 'border-line bg-white'}`} title="Туура жооп">
                  <input type="radio" name={`c-${task.key}`} className="size-5 accent-[#007A38]" checked={task.correctIndex === i} onChange={() => onChange({ ...task, correctIndex: i })} aria-label={`${LETTERS[i]} — туура жооп`} />
                </label>
                <input className="input input-sm min-h-11" placeholder={`${LETTERS[i]} варианты`} value={o} onChange={(e) => setOpt(i, e.target.value)} />
                <button type="button" className="grid size-9 flex-none place-items-center rounded-lg text-muted hover:bg-wool disabled:opacity-30" disabled={task.options.length <= 2} onClick={() => removeOpt(i)} aria-label="Вариантты өчүрүү"><X className="size-4" /></button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            {task.options.length < 10 && (
              <button type="button" className="text-sm font-medium text-felt-ink hover:underline" onClick={() => onChange({ ...task, options: [...task.options, ''] })}>+ вариант кошуу</button>
            )}
            {task.correctIndex === null && <span className="text-sm text-saffron-dark">Туура жооп белгиленбесе, бул тапшырманы өзүңүз текшересиз</span>}
          </div>
        </>
      ) : (
        <p className="mt-2 text-sm text-muted">Бала өз сөзү менен жазат. Жоопторду «Балдардын иштери» бөлүмүндө туура же ката деп белгилейсиз.</p>
      )}
    </li>
  );
}

const fromServer = (i) => ({
  ...i,
  deadline: i.deadline ? toLocalInput(i.deadline) : '',
  tasks: (i.tasks || []).map((t) => ({ ...t, key: t._id || newKey() })),
});
const toServer = (f) => ({
  number: Number(f.number),
  title: f.title,
  description: f.description,
  coverUrl: f.coverUrl,
  coloringUrl: f.coloringUrl,
  coloringEnabled: f.coloringEnabled,
  status: f.status,
  deadline: f.deadline ? new Date(f.deadline).toISOString() : null,
  tasks: f.tasks.map(({ key, ...t }) => ({ ...t, options: t.type === 'choice' ? t.options : [] })),
});

export function ZukkoIssueEdit() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const { data, error, reload, setData } = useLoad(async () => {
    if (!isNew) return fromServer((await zApi(`/issues/${id}`)).data);
    const list = (await zApi('/issues')).data;
    const number = list.reduce((m, i) => Math.max(m, i.number), 0) + 1;
    return fromServer({ number, title: '', description: '', coverUrl: '', coloringUrl: '', coloringEnabled: true, status: 'draft', deadline: null, tasks: [], submissions: 0 });
  }, [id]);

  const [form, setForm] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ ok: '', err: '' });
  useEffect(() => { if (data) { setForm(data); setDirty(false); } }, [data]);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (error) return <ErrorBox text={errMsg(error)} onRetry={reload} retryLabel="Кайра жүктөө" />;
  if (!form) return <Loading />;

  const update = (patch) => { setForm((f) => ({ ...f, ...patch })); setDirty(true); setMsg({ ok: '', err: '' }); };
  const setTask = (i, t) => update({ tasks: form.tasks.map((x, j) => (j === i ? t : x)) });
  const moveTask = (i, d) => {
    const ts = form.tasks.slice();
    [ts[i], ts[i + d]] = [ts[i + d], ts[i]];
    update({ tasks: ts });
  };

  const save = async (e) => {
    e?.preventDefault();
    setBusy(true);
    setMsg({ ok: '', err: '' });
    try {
      const body = toServer(form);
      const r = isNew
        ? await zApi('/issues', { method: 'POST', body })
        : await zApi(`/issues/${id}`, { method: 'PUT', body });
      setDirty(false);
      if (isNew) {
        navigate(`/admin/zukko/${r.data._id}`, { replace: true });
        return;
      }
      setData(fromServer({ ...r.data, submissions: form.submissions }));
      setMsg({ ok: 'Сакталды', err: '' });
    } catch (err) {
      setMsg({ ok: '', err: errMsg(err) });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`«№${form.number}. ${form.title}» саны өчүрүлсүнбү?`)) return;
    try {
      await zApi(`/issues/${id}`, { method: 'DELETE' });
      navigate('/admin/zukko', { replace: true });
    } catch (err) {
      window.alert(errMsg(err));
    }
  };

  return (
    <form onSubmit={save} className="pb-28">
      <PageHead title={isNew ? 'Жаңы сан' : `№${form.number}. ${form.title || ''}`} back="/admin/zukko" backLabel="Зукко">
        {!isNew && <Pill tone={ISSUE_STATUS[form.status].tone}>{ISSUE_STATUS[form.status].label}</Pill>}
        {!isNew && <Link to={`/admin/zukko/works?issue=${id}`} className="btn btn-sm btn-ghost"><Inbox className="size-4" aria-hidden />{form.submissions} иш</Link>}
        {!isNew && !form.submissions && <button type="button" className="btn btn-sm btn-danger" onClick={remove}><Trash2 className="size-4" aria-hidden />Өчүрүү</button>}
      </PageHead>

      <section className="panel grid gap-5 p-5">
        <div className="grid gap-5 sm:grid-cols-[120px_1fr]">
          <Field label="Номери">
            <input type="number" min="1" required className="input tnum" value={form.number} onChange={(e) => update({ number: e.target.value })} />
          </Field>
          <Field label="Аталышы" hint="Мисалы: «Январь 2027»">
            <input required maxLength={200} className="input" value={form.title} onChange={(e) => update({ title: e.target.value })} />
          </Field>
        </div>
        <Field label="Сүрөттөмө (милдеттүү эмес)" hint="Балдарга көрүнөт: бул сан эмне жөнүндө">
          <textarea className="input min-h-20" maxLength={4000} value={form.description} onChange={(e) => update({ description: e.target.value })} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Абалы">
            <select className="input" value={form.status} onChange={(e) => update({ status: e.target.value })}>
              <option value="draft">Долбоор (сайтта көрүнбөйт)</option>
              <option value="published">Жарыяланган (иштер кабыл алынат)</option>
              <option value="closed">Жабык (көрүнөт, бирок кабыл алынбайт)</option>
            </select>
          </Field>
          <Field label="Мөөнөтү (милдеттүү эмес)" hint="Ушул убакыттан кийин иштер кабыл алынбайт">
            <input type="datetime-local" className="input" value={form.deadline} onChange={(e) => update({ deadline: e.target.value })} />
          </Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <ImageInput label="Мукаба" value={form.coverUrl} onChange={(v) => update({ coverUrl: v })} compact />
          <ImageInput label="Боёмо (журналы жоктор жүктөп алып басып чыгарат)" value={form.coloringUrl} onChange={(v) => update({ coloringUrl: v })} compact />
        </div>
        <Toggle
          label="Боёмонун сүрөтү кабыл алынат"
          hint="Өчүрсөңүз, бул санда тапшырмалар гана болот, галерея көрсөтүлбөйт"
          checked={form.coloringEnabled} onChange={(v) => update({ coloringEnabled: v })}
        />
      </section>

      <section className="mt-6">
        <h2 className="flex items-center gap-2 text-xl"><ListChecks className="size-5" aria-hidden />Тапшырмалар ({form.tasks.length})</h2>
        <p className="mb-3 text-sm text-muted">
          Варианттуу суроолор автоматтык текшерилет: туура жоопту сол жактагы белги менен көрсөтүңүз. Эркин жоопторду өзүңүз текшересиз.
          Туура жоопту кийин өзгөртсөңүз, келген иштер кайра текшерилет.
        </p>
        <ol className="grid gap-3">
          {form.tasks.map((t, i) => (
            <TaskCard
              key={t.key} task={t} index={i} count={form.tasks.length}
              onChange={(next) => setTask(i, next)}
              onRemove={() => update({ tasks: form.tasks.filter((_, j) => j !== i) })}
              onMove={(d) => moveTask(i, d)}
            />
          ))}
        </ol>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => update({ tasks: [...form.tasks, blankTask('choice')] })}><Plus className="size-4" aria-hidden />Варианттуу суроо</button>
          <button type="button" className="btn btn-ghost" onClick={() => update({ tasks: [...form.tasks, blankTask('text')] })}><PencilLine className="size-4" aria-hidden />Эркин жооп</button>
        </div>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 backdrop-blur lg:left-[248px]">
        <div className="safe-bottom flex flex-wrap items-center gap-3 px-4 pt-3 lg:px-10">
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy && <Spinner />}{isNew ? 'Санды түзүү' : 'Сактоо'}</button>
          {dirty && !msg.err && <span className="text-sm text-muted">Сакталбаган өзгөртүүлөр бар</span>}
          {msg.ok && <span className="text-sm font-medium text-felt-ink" role="status">{msg.ok}</span>}
          {msg.err && <div className="min-w-0 flex-1"><FormError text={msg.err} /></div>}
        </div>
      </div>
    </form>
  );
}

// ---------- Балдардын иштери ----------
function Answer({ task, n, answer, onMark, busy }) {
  const verdict = answer?.isCorrect;
  return (
    <li className="rounded-xl border border-line bg-white px-3 py-2.5">
      <p className="text-sm font-medium"><span className="text-muted tnum">{n}.</span> {task.question}</p>
      {!answer ? (
        <p className="mt-1 text-sm text-muted">Жооп берген жок</p>
      ) : task.type === 'choice' ? (
        <p className={`mt-1 flex items-center gap-1.5 text-sm font-semibold ${verdict === true ? 'text-felt-ink' : verdict === false ? 'text-danger' : ''}`}>
          {verdict === true && <Check className="size-4" strokeWidth={3} aria-label="Туура" />}
          {verdict === false && <X className="size-4" strokeWidth={3} aria-label="Ката" />}
          {LETTERS[answer.choiceIndex]}) {task.options[answer.choiceIndex]}
          {verdict === false && task.correctIndex !== null && <span className="font-normal text-muted">, туурасы: {LETTERS[task.correctIndex]}) {task.options[task.correctIndex]}</span>}
        </p>
      ) : (
        <div className="mt-1.5 flex flex-wrap items-start gap-2">
          <p className="min-w-0 flex-1 whitespace-pre-line rounded-lg bg-wool px-2.5 py-1.5 text-sm">{answer.text}</p>
          <div className="flex gap-1">
            <button
              type="button" disabled={busy} onClick={() => onMark(task._id, verdict === true ? null : true)}
              className={`flex min-h-9 items-center gap-1 rounded-lg border px-2.5 text-sm font-semibold ${verdict === true ? 'border-felt bg-felt-tint text-felt-ink' : 'border-line text-muted hover:text-ink'}`}
              aria-pressed={verdict === true}
            >
              <Check className="size-4" strokeWidth={3} aria-hidden />Туура
            </button>
            <button
              type="button" disabled={busy} onClick={() => onMark(task._id, verdict === false ? null : false)}
              className={`flex min-h-9 items-center gap-1 rounded-lg border px-2.5 text-sm font-semibold ${verdict === false ? 'border-danger bg-danger-tint text-danger' : 'border-line text-muted hover:text-ink'}`}
              aria-pressed={verdict === false}
            >
              <X className="size-4" strokeWidth={3} aria-hidden />Ката
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

function WorkCard({ work, onChange }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [note, setNote] = useState(work.adminNote || '');
  const tasks = work.issue?.tasks || [];
  const byTask = new Map(work.answers.map((a) => [String(a.taskId), a]));
  const p = work.participant;

  const patch = async (body) => {
    setBusy(true);
    setErr('');
    try {
      const r = await zApi(`/submissions/${work._id}`, { method: 'PATCH', body });
      onChange({ ...work, ...r.data });
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="panel grid gap-4 p-4 md:grid-cols-[260px_1fr]">
      <div>
        {work.photoUrl ? (
          <a href={work.photoUrl} target="_blank" rel="noreferrer" title="Толук өлчөмдө ачуу">
            <img src={work.photoUrl} alt="" loading="lazy" className="max-h-80 w-full rounded-xl border border-line bg-wool object-contain" />
          </a>
        ) : (
          <p className="grid h-32 place-items-center rounded-xl border border-dashed border-line text-sm text-muted">Боёмо жүктөлгөн жок</p>
        )}
        {work.photoUrl && (work.status === 'accepted' || work.status === 'featured') && (
          <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-berry-dark"><Heart className="size-4 fill-current" aria-hidden />{work.likesCount} лайк</p>
        )}
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            {p ? (
              <Link to={`/admin/participants/${p._id}`} className="font-semibold">{p.name}</Link>
            ) : <span className="font-semibold">—</span>}
            <p className="text-sm text-muted">
              {p?.age ? `${p.age} жаш, ` : ''}{p ? <span className="tnum">{fmtPhone(p.phone)}</span> : null}
            </p>
            <p className="text-sm text-muted">
              {work.issue ? `№${work.issue.number}. ${work.issue.title}` : ''}, жөнөттү {fmtDateTime(work.updatedAt)}
            </p>
          </div>
          <Pill tone={WORK_STATUS[work.status].tone}>{WORK_STATUS[work.status].label}</Pill>
        </div>

        {tasks.length > 0 && (
          <>
            <p className="mt-3 text-sm font-semibold">Туура жооптор: <span className="tnum">{work.score} / {tasks.length}</span></p>
            <ol className="mt-2 grid gap-2">
              {tasks.map((t, i) => (
                <Answer key={t._id} task={t} n={i + 1} answer={byTask.get(String(t._id))} busy={busy} onMark={(tid, v) => patch({ marks: { [tid]: v } })} />
              ))}
            </ol>
          </>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" disabled={busy || work.status === 'accepted'} onClick={() => patch({ status: 'accepted' })} className="btn btn-sm btn-primary">
            <Check className="size-4" aria-hidden />Кабыл алуу
          </button>
          <button type="button" disabled={busy || work.status === 'featured'} onClick={() => patch({ status: 'featured' })} className="btn btn-sm btn-sun">
            <Star className="size-4" aria-hidden />Журналга
          </button>
          <button type="button" disabled={busy || work.status === 'rejected'} onClick={() => patch({ status: 'rejected' })} className="btn btn-sm btn-ghost text-danger">
            <X className="size-4" aria-hidden />Четке кагуу
          </button>
          {work.status !== 'new' && (
            <button type="button" disabled={busy} onClick={() => patch({ status: 'new' })} className="btn btn-sm btn-ghost">Кайра «жаңы» кылуу</button>
          )}
          {busy && <Spinner />}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            className="input input-sm min-w-0 flex-1" maxLength={1000} placeholder="Ички белги (балага көрүнбөйт)"
            value={note} onChange={(e) => setNote(e.target.value)}
          />
          {note !== (work.adminNote || '') && (
            <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={() => patch({ adminNote: note })}>Сактоо</button>
          )}
        </div>
        {err && <div className="mt-2"><FormError text={err} /></div>}
      </div>
    </li>
  );
}

export function ZukkoWorks() {
  const [params, setParams] = useSearchParams();
  const issue = params.get('issue') || '';
  const status = params.get('status') || '';
  const issues = useLoad(() => zApi('/issues').then((r) => r.data), []);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState(null);
  const [meta, setMeta] = useState({ pages: 1, total: 0, counts: {} });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const load = async (p, append) => {
    setBusy(true);
    try {
      const qs = new URLSearchParams({ page: String(p), ...(issue ? { issue } : {}), ...(status ? { status } : {}) });
      const r = await zApi(`/submissions?${qs}`);
      setItems((prev) => (append && prev ? [...prev, ...r.data.items] : r.data.items));
      setMeta({ pages: r.data.pages, total: r.data.total, counts: r.data.counts });
      setPage(r.data.page);
      setError(null);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setItems(null); load(1, false); }, [issue, status]);

  const setFilter = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
  };
  const all = Object.values(meta.counts).reduce((a, b) => a + b, 0);

  return (
    <>
      <PageHead title="Балдардын иштери" back="/admin/zukko" backLabel="Зукко">
        <select className="input input-sm w-auto" value={issue} onChange={(e) => setFilter('issue', e.target.value)} aria-label="Сан">
          <option value="">Бардык сандар</option>
          {issues.data?.map((i) => <option key={i._id} value={i._id}>№{i.number}. {i.title}</option>)}
        </select>
      </PageHead>
      <div className="mb-5 flex flex-wrap gap-2" role="tablist">
        {[['', 'Баары', all], ...Object.entries(WORK_STATUS).map(([k, v]) => [k, v.label, meta.counts[k] || 0])].map(([k, label, n]) => (
          <button
            key={k || 'all'} type="button" role="tab" aria-selected={status === k} onClick={() => setFilter('status', k)}
            className={`min-h-10 rounded-full px-4 text-sm font-semibold ${status === k ? 'bg-pine text-white' : 'border border-line bg-white text-muted hover:text-ink'}`}
          >
            {label} <span className="tnum opacity-75">{n}</span>
          </button>
        ))}
      </div>
      {error && <ErrorBox text={errMsg(error)} onRetry={() => load(1, false)} retryLabel="Кайра жүктөө" />}
      {!items && !error && <Loading />}
      {items && !items.length && <p className="panel p-6 text-muted">Бул тандоо боюнча иштер жок.</p>}
      {items?.length > 0 && (
        <ul className="grid gap-3">
          {items.map((w) => (
            <WorkCard key={w._id} work={w} onChange={(next) => {
              // Абалы өзгөрсө — үстүндөгү сандар да ошол замат жаңыланат
              if (next.status !== w.status) {
                setMeta((m) => ({ ...m, counts: { ...m.counts, [w.status]: Math.max(0, (m.counts[w.status] || 0) - 1), [next.status]: (m.counts[next.status] || 0) + 1 } }));
              }
              setItems((list) => list.map((x) => (x._id === next._id ? next : x)));
            }} />
          ))}
        </ul>
      )}
      {items && page < meta.pages && (
        <div className="mt-5 text-center">
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => load(page + 1, true)}>{busy && <Spinner />}Дагы көрсөтүү</button>
        </div>
      )}
    </>
  );
}
