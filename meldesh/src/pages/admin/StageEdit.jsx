import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, Download, FileText, Plus, RotateCcw, Timer, Trash2, X } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { fmtClock, fmtPhone, fmtShort, toLocalInput } from '../../lib/format';
import { ErrorBox, Field, FormError, Loading, Modal, Pill, Spinner } from '../../components/ui';
import { Coin } from '../../components/Coin';
import { AgeFilter, I18nField, ImageInput, PHASE, PageHead, Toggle, errMsg } from './adminUi';

let keySeq = 0;
const newKey = () => `k${++keySeq}`;
const blankQuestion = () => ({ key: newKey(), text: '', textUz: '', points: 1, options: [0, 1, 2, 3].map(() => ({ key: newKey(), text: '', textUz: '', correct: false })) });

// Суроолор эки тилде: text — кыргызча, textUz — өзбекча. Админ тилди которуп, ошол тилдеги текстти жазат
const QLANGS = [['text', 'Кыргызча'], ['textUz', 'Өзбекче']];
const has = (v) => Boolean(String(v || '').trim());
// Суроодо котормосу жетишпеген тил барбы (суроо же жооптордун бири)
const missing = (q, field) => !has(q[field]) || q.options.some((o) => (has(o.text) || has(o.textUz)) && !has(o[field]));

// Тексттен суроолорду импорттоо:
//   Суроо (бир же бир нече сап)
//   + туура жооп
//   - туура эмес жооп
// Суроолор бош сап менен бөлүнөт.
export function parseBulk(text, field = 'text') {
  const blocks = text.replace(/\r/g, '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  const out = [];
  const errors = [];
  blocks.forEach((block, i) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const qLines = [];
    const options = [];
    for (const line of lines) {
      const m = line.match(/^([+*\-–])\s*(.+)$/);
      if (m) options.push({ key: newKey(), text: '', textUz: '', [field]: m[2].trim(), correct: m[1] === '+' || m[1] === '*' });
      else if (options.length) options[options.length - 1][field] += ` ${line}`;
      else qLines.push(line);
    }
    const qText = qLines.join('\n').replace(/^\d+\s*[.)]\s*/, '');
    if (!qText || options.length < 2 || !options.some((o) => o.correct)) {
      errors.push(`${i + 1}-блок: ${!qText ? 'суроо жок' : options.length < 2 ? 'жооптор аз' : 'туура жооп (+) белгиленген эмес'}`);
      return;
    }
    out.push({ key: newKey(), text: '', textUz: '', [field]: qText, points: 1, options });
  });
  return { questions: out, errors };
}

const fromServer = (s) => ({
  ...s,
  startsAt: toLocalInput(s.startsAt),
  endsAt: toLocalInput(s.endsAt),
  questions: (s.questions || []).map((q) => ({ ...q, key: q._id, options: q.options.map((o) => ({ ...o, key: o._id })) })),
});

const toServer = (f) => ({
  ...f,
  startsAt: f.startsAt ? new Date(f.startsAt).toISOString() : null,
  endsAt: f.endsAt ? new Date(f.endsAt).toISOString() : null,
  questions: f.questions.map(({ key, showImage, ...q }) => ({ ...q, points: q.points === '' ? 1 : q.points, seconds: Number(q.seconds) || 0, options: q.options.map(({ key: k, ...o }) => o) })),
});

// Мүнөт:секунд — «1:30», «45 сек»
const fmtSecs = (n) => (n >= 60 ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')} мүн` : `${n} сек`);

function QuestionCard({ q, index, count, onChange, onRemove, onMove, defaultSeconds, field }) {
  const setOpt = (i, patch) => onChange({ ...q, options: q.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) });
  const noCorrect = q.options.length > 0 && !q.options.some((o) => o.correct && (has(o.text) || has(o.textUz)));
  const other = field === 'text' ? 'textUz' : 'text';
  // Бул тилде жазыла элек болсо — экинчи тилдеги текст үлгү катары көрүнөт
  const hint = (o, fallback) => (has(o[other]) ? o[other] : fallback);
  const gap = (has(q.text) || has(q.textUz)) && missing(q, field);
  return (
    <li className="panel p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold tnum">{index + 1}.</span>
        {gap && <span className="rounded-full bg-saffron-tint px-2 py-0.5 text-xs font-semibold text-saffron-dark">{field === 'text' ? 'Кыргызчасы толук эмес' : 'Өзбекчеси толук эмес'}</span>}
        <label className="ml-auto flex items-center gap-1.5 text-sm font-medium text-sky-dark" title="Бул суроого берилген убакыт. Бош калса — этаптын жалпы убактысы">
          <Timer className="size-5" aria-hidden />сек
          <input
            type="number" min="5" max="600" step="1" className="input input-sm w-20 tnum" placeholder={String(defaultSeconds)}
            value={q.seconds ? q.seconds : ''} onChange={(e) => onChange({ ...q, seconds: e.target.value === '' ? 0 : Number(e.target.value) })}
          />
        </label>
        <label className="flex items-center gap-1.5 text-sm font-medium text-saffron-dark" title="Бала бул суроого туура жооп берсе ушунча тыйын алат">
          <Coin className="size-5" />Туура жооп үчүн
          <input
            type="number" min="0" max="10000" step="1" className="input input-sm w-20 tnum"
            value={q.points} onChange={(e) => onChange({ ...q, points: e.target.value === '' ? '' : Number(e.target.value) })}
          />
        </label>
        <button type="button" className="grid size-9 place-items-center rounded-lg text-muted hover:bg-wool disabled:opacity-30" onClick={() => onMove(-1)} disabled={index === 0} aria-label="Жогору"><ArrowUp className="size-4" /></button>
        <button type="button" className="grid size-9 place-items-center rounded-lg text-muted hover:bg-wool disabled:opacity-30" onClick={() => onMove(1)} disabled={index === count - 1} aria-label="Төмөн"><ArrowDown className="size-4" /></button>
        <button type="button" className="grid size-9 place-items-center rounded-lg text-danger hover:bg-danger-tint" onClick={onRemove} aria-label="Суроону өчүрүү"><Trash2 className="size-4" /></button>
      </div>
      <textarea
        className="input mt-3 min-h-20" placeholder={hint(q, 'Суроонун тексти')} value={q[field] || ''}
        lang={field === 'text' ? 'ky' : 'uz'}
        onChange={(e) => onChange({ ...q, [field]: e.target.value })}
      />
      <div className="mt-2">
        {q.image || q.showImage
          ? <ImageInput value={q.image || ''} onChange={(v) => onChange({ ...q, image: v, showImage: true })} compact />
          : <button type="button" className="text-sm font-medium text-felt-ink hover:underline" onClick={() => onChange({ ...q, showImage: true })}>+ сүрөт кошуу</button>}
      </div>
      <ul className="mt-3 grid gap-2">
        {q.options.map((o, i) => (
          <li key={o.key} className="flex items-center gap-2">
            <label className={`flex size-11 flex-none cursor-pointer items-center justify-center rounded-lg border ${o.correct ? 'border-felt-ink bg-felt-tint' : 'border-line bg-white'}`} title="Туура жооп">
              <input type="checkbox" className="size-5 accent-[#007A38]" checked={o.correct} onChange={(e) => setOpt(i, { correct: e.target.checked })} aria-label={`${i + 1}-жооп туура`} />
            </label>
            <input className="input input-sm min-h-11" placeholder={hint(o, `${i + 1}-жооп`)} value={o[field] || ''} onChange={(e) => setOpt(i, { [field]: e.target.value })} />
            <button
              type="button" className="grid size-9 flex-none place-items-center rounded-lg text-muted hover:bg-wool disabled:opacity-30"
              disabled={q.options.length <= 2} onClick={() => onChange({ ...q, options: q.options.filter((_, j) => j !== i) })} aria-label="Жоопту өчүрүү"
            >
              <X className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        {q.options.length < 10 && (
          <button type="button" className="text-sm font-medium text-felt-ink hover:underline" onClick={() => onChange({ ...q, options: [...q.options, { key: newKey(), text: '', textUz: '', correct: false }] })}>
            + жооп кошуу
          </button>
        )}
        {noCorrect && <span className="text-sm text-danger">Туура жоопту белгилеңиз</span>}
      </div>
    </li>
  );
}

function BulkImport({ open, onClose, onImport, field }) {
  const [text, setText] = useState('');
  const parsed = useMemo(() => parseBulk(text, field), [text, field]);
  return (
    <Modal open={open} onClose={onClose} title="Тексттен суроолорду кошуу" labelledBy="bulk-title">
      <p className="text-sm text-muted">
        Ар бир суроону бош сап менен бөлүңүз. Туура жоопту <b>+</b> менен, калгандарын <b>-</b> менен баштаңыз.
        Суроолор <b>{field === 'text' ? 'кыргызча' : 'өзбекче'}</b> кошулат (тилди суроолордун үстүнөн алмаштырыңыз).
      </p>
      <pre className="mt-2 rounded-xl bg-wool p-3 text-xs leading-relaxed">{'Кыргызстандын борбору кайсы шаар?\n+ Бишкек\n- Ош\n- Нарын\n\nКийинки суроо…\n+ туура жооп\n- туура эмес'}</pre>
      <textarea className="input mt-3 min-h-48 font-mono text-sm" value={text} onChange={(e) => setText(e.target.value)} placeholder="Суроолорду ушул жерге чаптаңыз" />
      <p className="mt-2 text-sm">Табылды: <b>{parsed.questions.length}</b> суроо</p>
      {parsed.errors.length > 0 && <p className="mt-1 text-sm text-danger">{parsed.errors.slice(0, 5).join('; ')}</p>}
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <button
          type="button" className="btn btn-primary" disabled={!parsed.questions.length}
          onClick={() => { onImport(parsed.questions); setText(''); onClose(); }}
        >
          {parsed.questions.length} суроону кошуу
        </button>
        <button type="button" className="btn btn-ghost" onClick={onClose}>Жокко чыгаруу</button>
      </div>
    </Modal>
  );
}

function Results({ stage }) {
  const [age, setAge] = useState('');
  const gq = age ? `age=${age}` : '';
  const { data, error, reload } = useLoad(() => adminApi(`/stages/${stage._id}/results${gq ? `?${gq}` : ''}`).then((r) => r.data), [stage._id, age]);
  if (error) return <ErrorBox text={errMsg(error)} onRetry={reload} retryLabel="Кайра жүктөө" />;
  if (!data) return <Loading />;
  const reset = async (attemptId, name) => {
    if (!window.confirm(`${name} — жыйынтыгы өчүрүлүп, тестти кайра тапшыра алат. Улантасызбы?`)) return;
    try {
      await adminApi(`/attempts/${attemptId}`, { method: 'DELETE' });
      reload({ silent: true });
    } catch (err) {
      window.alert(errMsg(err));
    }
  };
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <AgeFilter value={age} onChange={setAge} min={stage.ageMin} max={stage.ageMax} />
        <a className="btn btn-sm btn-ghost" href={`/api/meldesh/admin/stages/${stage._id}/results?format=csv${gq ? `&${gq}` : ''}`}>
          <Download className="size-4" aria-hidden />Excel үчүн жүктөө (CSV)
        </a>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => reload({ silent: true })}><RotateCcw className="size-4" aria-hidden />Жаңылоо</button>
      </div>
      {data.active.length > 0 && (
        <div className="panel p-4">
          <h3 className="font-semibold">Азыр тапшырып жатышат: {data.active.length}</h3>
          <ul className="mt-2 grid gap-1 text-sm">
            {data.active.map((a) => (
              <li key={a.attemptId} className="flex flex-wrap justify-between gap-2">
                <span>{a.name} <span className="text-muted">{fmtPhone(a.phone)}</span></span>
                <span className="text-muted tnum">{a.answered} жооп, {fmtShort(a.deadline)} чейин</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!data.rows.length ? <p className="panel p-4 text-muted">Бул этапты али эч ким аяктай элек.</p> : (
        <div className="panel overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Орун</th><th className="px-4 py-2 font-medium">Аты-жөнү</th><th className="px-4 py-2 font-medium">Жашы</th><th className="px-4 py-2 font-medium">Телефон</th>
                <th className="px-4 py-2 font-medium">Тыйын</th><th className="px-4 py-2 font-medium">Туура</th><th className="px-4 py-2 font-medium">Убакыт</th><th />
              </tr>
            </thead>
            <tbody className="divide-y divide-line tnum">
              {data.rows.map((r) => (
                <tr key={r.attemptId} className={stage.advanceTop > 0 && r.rank === stage.advanceTop && (age || !stage.groupByAge) ? 'border-b-2 border-b-saffron' : ''}>
                  <td className="px-4 py-2 font-semibold">{r.rank}</td>
                  <td className="px-4 py-2"><Link to={`/admin/participants/${r.participant}`} className="text-ink hover:text-felt-ink">{r.name}</Link></td>
                  <td className="px-4 py-2">{r.age || '—'}</td>
                  <td className="px-4 py-2 whitespace-nowrap">{fmtPhone(r.phone)}</td>
                  <td className="px-4 py-2">{r.score}/{r.maxScore}</td>
                  <td className="px-4 py-2">{r.correctCount}</td>
                  <td className="px-4 py-2">{fmtClock(r.durationMs)}</td>
                  <td className="px-4 py-2 text-right whitespace-nowrap">
                    <Link to={`/admin/attempts/${r.attemptId}`} className="mr-3 font-medium text-felt-ink hover:underline">Жооптору</Link>
                    <button type="button" className="text-danger hover:underline" onClick={() => reset(r.attemptId, r.name)}>Кайра тапшыртуу</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {stage.advanceTop > 0 && data.rows.length > 0 && (
        <p className="text-sm text-muted">Сары сызык — кийинки этапка өткөндөрдүн чеги (мыкты {stage.advanceTop}).</p>
      )}
    </div>
  );
}

export default function StageEdit() {
  const { id, contestId } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const { data, error, reload, setData } = useLoad(async () => {
    if (!isNew) return fromServer((await adminApi(`/stages/${id}`)).data);
    const c = (await adminApi(`/contests/${contestId}`)).data;
    const last = c.stages[c.stages.length - 1];
    const start = last ? new Date(last.endsAt) : new Date(Date.now() + 24 * 3600 * 1000);
    if (!last) start.setHours(10, 0, 0, 0);
    return fromServer({
      contest: c._id,
      contestTitle: c.title.ky,
      order: (last?.order || 0) + 1,
      title: { ky: `${(last?.order || 0) + 1}-этап`, uz: '' },
      description: { ky: '', uz: '' },
      startsAt: start,
      endsAt: new Date(start.getTime() + 24 * 3600 * 1000),
      secondsPerQuestion: 30,
      advanceTop: 0,
      shuffleQuestions: true,
      shuffleOptions: true,
      published: false,
      questions: [],
      attempts: 0,
    });
  }, [id, contestId]);

  const [form, setForm] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ ok: '', err: '' });
  const [bulk, setBulk] = useState(false);
  const [tab, setTab] = useState('questions');
  const [field, setField] = useState('text'); // суроолорду кайсы тилде түзөтүү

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
  const setQ = (i, q) => update({ questions: form.questions.map((x, j) => (j === i ? q : x)) });
  const moveQ = (i, d) => {
    const qs = form.questions.slice();
    [qs[i], qs[i + d]] = [qs[i + d], qs[i]];
    update({ questions: qs });
  };
  const contestLink = `/admin/contests/${form.contest}`;
  const maxScore = form.questions.reduce((s, q) => s + (Number(q.points) || 0), 0);
  const perQ = Math.max(5, Number(form.secondsPerQuestion) || 30);
  const totalSecs = form.questions.reduce((s, q) => s + (Number(q.seconds) > 0 ? Number(q.seconds) : perQ), 0);

  const save = async (e) => {
    e?.preventDefault();
    setBusy(true);
    setMsg({ ok: '', err: '' });
    try {
      const body = toServer(form);
      const r = isNew
        ? await adminApi(`/contests/${contestId}/stages`, { method: 'POST', body })
        : await adminApi(`/stages/${id}`, { method: 'PUT', body });
      setDirty(false);
      if (isNew) {
        navigate(`/admin/stages/${r.data._id}`, { replace: true });
        return;
      }
      setData(fromServer({ ...r.data, contestTitle: form.contestTitle, attempts: form.attempts }));
      setMsg({ ok: r.rescored ? `Сакталды. ${r.rescored} катышуучунун тыйыны кайра эсептелди.` : 'Сакталды', err: '' });
    } catch (err) {
      setMsg({ ok: '', err: errMsg(err) });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`«${form.title.ky}» этабы суроолору жана бардык жыйынтыктары менен өчүрүлсүнбү?`)) return;
    try {
      await adminApi(`/stages/${id}`, { method: 'DELETE' });
      navigate(contestLink, { replace: true });
    } catch (err) {
      window.alert(errMsg(err));
    }
  };

  const phase = !isNew && PHASE[form.startsAt && new Date(form.startsAt) > new Date() ? 'upcoming' : new Date(form.endsAt) < new Date() ? 'ended' : 'open'];

  return (
    <form onSubmit={save} className="pb-28">
      <PageHead title={isNew ? 'Жаңы этап' : `${form.order}-этап: ${form.title.ky || ''}`} back={contestLink} backLabel={form.contestTitle || 'Мелдеш'}>
        {phase && <Pill tone={phase.tone}>{phase.label}</Pill>}
        {!isNew && <button type="button" className="btn btn-sm btn-danger" onClick={remove}><Trash2 className="size-4" aria-hidden />Өчүрүү</button>}
      </PageHead>

      {form.attempts > 0 && (
        <p className="mb-4 rounded-2xl bg-saffron-tint px-4 py-3 text-sm">
          Бул этапты {form.attempts} катышуучу баштаган. Суроону же туура жоопту өзгөртсөңүз, бүткөн тесттердин тыйыны автоматтык түрдө кайра эсептелет.
          Суроону өчүрсөңүз, ал суроо эсептен чыгат.
        </p>
      )}

      <section className="panel grid gap-5 p-5">
        <div className="grid gap-5 sm:grid-cols-[1fr_120px]">
          <I18nField label="Этаптын аталышы" required value={form.title} onChange={(v) => update({ title: v })} />
          <Field label="Иреттик номери">
            <input type="number" min="1" className="input tnum" value={form.order} onChange={(e) => update({ order: e.target.value })} />
          </Field>
        </div>
        <I18nField label="Сүрөттөмө (милдеттүү эмес)" multiline value={form.description} onChange={(v) => update({ description: v })} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Ачылат">
            <input type="datetime-local" required className="input" value={form.startsAt} onChange={(e) => update({ startsAt: e.target.value })} />
          </Field>
          <Field label="Жабылат">
            <input type="datetime-local" required className="input" value={form.endsAt} onChange={(e) => update({ endsAt: e.target.value })} />
          </Field>
          <Field label="Ар бир суроого (секунд)" hint={form.questions.length ? `Жалпы тест: ${fmtSecs(totalSecs)}` : 'Суроого өзүнчө убакыт да берсе болот'}>
            <input type="number" min="5" max="600" required className="input tnum" value={form.secondsPerQuestion ?? 30} onChange={(e) => update({ secondsPerQuestion: e.target.value })} />
          </Field>
          <Field label="Кийинки этапка өтөт" hint="Мыкты N катышуучу; 0 — баары">
            <input type="number" min="0" className="input tnum" value={form.advanceTop} onChange={(e) => update({ advanceTop: e.target.value })} />
          </Field>
        </div>
        <p className="-mt-2 text-sm text-muted">
          Катышуучу тестти «Ачылат» жана «Жабылат» убактысынын ортосунда каалаган убакта баштай алат. «Жабылат» убактысы келгенде баштаган тесттер да аяктайт.
          Суроолор бирден, катуу ырааттуулукта чыгат: артка кайтууга же суроо тандоого болбойт. Суроонун убактысы бүтсө — жооп берилбеди деп кийинкиге өтөт.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Toggle label="Сайтта көрсөтүү" hint="Өчүк болсо катышуучулар бул этапты көрбөйт" checked={form.published} onChange={(v) => update({ published: v })} />
          <p className="rounded-xl bg-sky-tint px-3 py-2.5 text-sm font-semibold text-pine">
            Туура жооптор жана диплом этап жабылган замат балага ачылат. Этап ачык турганда жооптор жашыруун.
          </p>
          <Toggle label="Суроолорду аралаштыруу" hint="Ар бир катышуучуга башка тартипте" checked={form.shuffleQuestions} onChange={(v) => update({ shuffleQuestions: v })} />
          <Toggle label="Жоопторду аралаштыруу" checked={form.shuffleOptions} onChange={(v) => update({ shuffleOptions: v })} />
        </div>
      </section>

      {!isNew && (
        <div className="mt-8 mb-4 flex flex-wrap gap-2" role="tablist">
          {[['questions', `Суроолор (${form.questions.length})`], ['results', 'Жыйынтыктар']].map(([k, label]) => (
            <button
              key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={`min-h-10 rounded-full px-4 text-sm font-semibold ${tab === k ? 'bg-pine text-white' : 'border border-line bg-white text-muted hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {(isNew || tab === 'questions') && (
        <section className={isNew ? 'mt-8' : ''}>
          {isNew && <h2 className="mb-3 text-xl">Суроолор</h2>}
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <div className="flex rounded-xl border border-line bg-white p-1 text-sm font-semibold" role="group" aria-label="Суроолордун тили">
              {QLANGS.map(([f, name]) => {
                const left = form.questions.filter((q) => missing(q, f)).length;
                return (
                  <button
                    key={f} type="button" onClick={() => setField(f)} aria-pressed={field === f}
                    className={`min-h-9 rounded-lg px-3 ${field === f ? 'bg-pine text-white' : 'text-muted hover:text-ink'}`}
                  >
                    {name}{form.questions.length > 0 && (left ? ` (${left} жок)` : ' ✓')}
                  </button>
                );
              })}
            </div>
            <span className="text-sm text-muted">Бир тилде жок болсо, балага экинчи тилдегиси көрсөтүлөт. Туура жооп, тыйын жана убакыт эки тилге бирдей.</span>
          </div>
          <p className="mb-3 text-sm text-muted tnum">{form.questions.length} суроо, баарына туура жооп берсе {maxScore} тыйын. Ар бир суроого канча тыйын берилерин өзүңүз белгилейсиз, рейтинг ушул тыйындар боюнча. Туура жоопту сол жактагы белги менен көрсөтүңүз.</p>
          <ol className="grid gap-3">
            {form.questions.map((q, i) => (
              <QuestionCard
                key={q.key} q={q} index={i} count={form.questions.length}
                onChange={(next) => setQ(i, next)}
                onRemove={() => update({ questions: form.questions.filter((_, j) => j !== i) })}
                onMove={(d) => moveQ(i, d)}
                defaultSeconds={perQ}
                field={field}
              />
            ))}
          </ol>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => update({ questions: [...form.questions, blankQuestion()] })}>
              <Plus className="size-5" aria-hidden />Суроо кошуу
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setBulk(true)}>
              <FileText className="size-5" aria-hidden />Тексттен кошуу
            </button>
          </div>
        </section>
      )}

      {!isNew && tab === 'results' && <Results stage={{ ...data, _id: id }} />}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 backdrop-blur lg:left-[248px]">
        <div className="safe-bottom flex flex-wrap items-center gap-3 px-4 pt-3 lg:px-10">
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy && <Spinner />}{isNew ? 'Этапты түзүү' : 'Сактоо'}</button>
          {dirty && !msg.err && <span className="text-sm text-muted">Сакталбаган өзгөртүүлөр бар</span>}
          {msg.ok && <span className="text-sm font-medium text-felt-ink" role="status">{msg.ok}</span>}
          {msg.err && <div className="min-w-0 flex-1"><FormError text={msg.err} /></div>}
        </div>
      </div>

      <BulkImport open={bulk} field={field} onClose={() => setBulk(false)} onImport={(qs) => update({ questions: [...form.questions, ...qs] })} />
    </form>
  );
}
