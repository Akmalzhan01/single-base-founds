import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Download, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { fmtClock, fmtDate, fmtPhone, fmtShort } from '../../lib/format';
import { ErrorBox, Field, FormError, Loading, Pill, Spinner } from '../../components/ui';
import { Coin } from '../../components/Coin';
import { AgeFilter, I18nField, ImageInput, PHASE, PageHead, Toggle, errMsg, questionsLabel } from './adminUi';

const EMPTY = { title: { ky: '', uz: '' }, description: { ky: '', uz: '' }, image: '', status: 'draft', registrationOpen: true, ageMin: 0, ageMax: 0, groupByAge: true, certificates: true };

function ContestForm({ initial, onSaved, isNew }) {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ ok: '', err: '' });
  useEffect(() => setForm(initial), [initial]);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg({ ok: '', err: '' });
    try {
      const r = isNew
        ? await adminApi('/contests', { method: 'POST', body: form })
        : await adminApi(`/contests/${initial._id}`, { method: 'PUT', body: form });
      setMsg({ ok: 'Сакталды', err: '' });
      onSaved(r.data);
    } catch (err) {
      setMsg({ ok: '', err: errMsg(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="panel grid gap-5 p-5">
      <I18nField label="Аталышы" required value={form.title} onChange={set('title')} />
      <I18nField label="Сүрөттөмө (эрежелер, сыйлыктар, кимдер катыша алат)" multiline value={form.description} onChange={set('description')} />
      <ImageInput label="Мукаба сүрөтү (милдеттүү эмес, 2:1 өлчөмү жакшы)" value={form.image} onChange={set('image')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Абалы">
          <select className="input" value={form.status} onChange={(e) => set('status')(e.target.value)}>
            <option value="draft">Долбоор — сайтта көрүнбөйт</option>
            <option value="published">Жарыяланган — сайтта көрүнөт</option>
            <option value="archived">Архивде — көрүнөт, каттоо жабык</option>
          </select>
        </Field>
        <div className="pt-7">
          <Toggle label="Каттоо ачык" hint="Жаңы катышуучулар мелдешке катыла алат" checked={form.registrationOpen} onChange={set('registrationOpen')} />
        </div>
        <Field label="Катышуучулардын жашы" hint="Бош калса — чек жок. Мисалы 7 жана 12 → 7–12 жаштагы балдар гана катыла алат">
          <div className="flex items-center gap-2">
            <input className="input tnum" type="number" min={0} max={99} placeholder="баштап" aria-label="Жашы — баштап"
              value={form.ageMin || ''} onChange={(e) => set('ageMin')(Number(e.target.value) || 0)} />
            <span className="text-muted">—</span>
            <input className="input tnum" type="number" min={0} max={99} placeholder="чейин" aria-label="Жашы — чейин"
              value={form.ageMax || ''} onChange={(e) => set('ageMax')(Number(e.target.value) || 0)} />
          </div>
        </Field>
        <div className="sm:pt-7">
          <Toggle
            label="Рейтинг жаш боюнча"
            hint="Ар бир жаш өзүнчө орун алат, кийинки этапка ар бир жаштан мыктылар өтөт"
            checked={form.groupByAge !== false} onChange={set('groupByAge')}
          />
        </div>
        <Toggle
          label="Диплом жана сертификат"
          hint="Этап бүткөндө сертификат ачылат. Мелдеш толук бүткөндө орундар чыгат, 1–3-орун диплом алат"
          checked={form.certificates !== false} onChange={set('certificates')}
        />
      </div>
      <FormError text={msg.err} />
      <div className="flex items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy && <Spinner />}{isNew ? 'Мелдешти түзүү' : 'Сактоо'}</button>
        {msg.ok && <span className="text-sm font-medium text-felt-ink" role="status">{msg.ok}</span>}
      </div>
    </form>
  );
}

function StagesTab({ contest }) {
  return (
    <div className="grid gap-3">
      {contest.stages.length === 0 && (
        <p className="panel p-4 text-muted">Этап жок. Ар бир этап — убактысы чектелген өзүнчө тест.</p>
      )}
      {contest.stages.length > 0 && (
        <ul className="panel divide-y divide-line">
          {contest.stages.map((s) => (
            <li key={s._id}>
              <Link to={`/admin/stages/${s._id}`} className="grid gap-1 px-4 py-3 text-ink no-underline hover:bg-wool sm:grid-cols-[1fr_auto] sm:items-center">
                <span>
                  <span className="block font-semibold">{s.order}-этап: {s.title.ky}</span>
                  <span className="block text-sm text-muted tnum">
                    {fmtShort(s.startsAt)} — {fmtShort(s.endsAt)}, {s.durationMinutes} мүн, {questionsLabel(s.questionCounts)}, {s.maxScore} тыйын
                  </span>
                  <span className="block text-sm text-muted">
                    Тапшырды: {s.finished}{s.attempts > s.finished ? `, азыр тапшырып жатат: ${s.attempts - s.finished}` : ''}
                    {s.advanceTop > 0 ? `, кийинкиге мыкты ${s.advanceTop} өтөт` : ''}
                  </span>
                </span>
                <span className="flex flex-wrap gap-1.5">
                  {!s.published && <Pill tone="danger">Жашырылган</Pill>}
                  <Pill tone={PHASE[s.phase].tone}>{PHASE[s.phase].label}</Pill>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div>
        <Link to={`/admin/contests/${contest._id}/stages/new`} className="btn btn-primary"><Plus className="size-5" aria-hidden />Этап кошуу</Link>
      </div>
    </div>
  );
}

function ParticipantsTab({ contest }) {
  const { data, error, reload } = useLoad(() => adminApi(`/contests/${contest._id}/participants`).then((r) => r.data), [contest._id]);
  const [q, setQ] = useState('');
  if (error) return <ErrorBox text={errMsg(error)} onRetry={reload} retryLabel="Кайра жүктөө" />;
  if (!data) return <Loading />;
  const rows = data.filter((p) => `${p.firstName} ${p.lastName} ${p.phone}`.toLowerCase().includes(q.toLowerCase()));
  const remove = async (p) => {
    if (!window.confirm(`${p.firstName} ${p.lastName} мелдештен чыгарылсынбы? Анын бул мелдештеги бардык жыйынтыктары өчөт.`)) return;
    try {
      await adminApi(`/contests/${contest._id}/participants/${p._id}`, { method: 'DELETE' });
      reload({ silent: true });
    } catch (err) {
      window.alert(errMsg(err));
    }
  };
  return (
    <div className="grid gap-3">
      <input className="input max-w-sm" placeholder="Аты же телефону боюнча издөө" value={q} onChange={(e) => setQ(e.target.value)} />
      <p className="text-sm text-muted">Бардыгы: {data.length}</p>
      {rows.length > 0 && (
        <div className="panel overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-muted">
              <tr><th className="px-4 py-2 font-medium">Аты-жөнү</th><th className="px-4 py-2 font-medium">Жашы</th><th className="px-4 py-2 font-medium">Телефон</th><th className="px-4 py-2 font-medium">Катталды</th><th /></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((p) => (
                <tr key={p._id}>
                  <td className="px-4 py-2">{p.firstName} {p.lastName}{!p.isActive && <span className="ml-2 text-danger">(бөгөттөлгөн)</span>}</td>
                  <td className="px-4 py-2 tnum">{p.age ?? '—'}</td>
                  <td className="px-4 py-2 whitespace-nowrap tnum"><a href={`tel:+${p.phone}`}>{fmtPhone(p.phone)}</a></td>
                  <td className="px-4 py-2 whitespace-nowrap text-muted">{fmtDate(p.joinedAt)}</td>
                  <td className="px-4 py-2 text-right">
                    <button type="button" className="text-danger hover:underline" onClick={() => remove(p)}>Чыгаруу</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function RankingTab({ contest }) {
  const [age, setAge] = useState('');
  const gq = age ? `age=${age}` : '';
  const { data, error, reload } = useLoad(() => adminApi(`/contests/${contest._id}/results${gq ? `?${gq}` : ''}`).then((r) => r.data), [contest._id, age]);
  if (error) return <ErrorBox text={errMsg(error)} onRetry={reload} retryLabel="Кайра жүктөө" />;
  if (!data) return <Loading />;
  const stages = [...contest.stages].sort((a, b) => a.order - b.order);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <AgeFilter value={age} onChange={setAge} min={contest.ageMin} max={contest.ageMax} />
        <a className="btn btn-sm btn-ghost" href={`/api/meldesh/admin/contests/${contest._id}/results?format=csv${gq ? `&${gq}` : ''}`}>
          <Download className="size-4" aria-hidden />Excel үчүн жүктөө (CSV)
        </a>
      </div>
      <p className="text-sm text-muted">
        Ар бир этапта канча тыйын алганы өз тилкесинде. Сайтта балдар бул рейтингди мелдештин акыркы этабы жабылгандан кийин гана көрүшөт, ага чейин өз тыйындарын гана көрүшөт.
      </p>
      {!data.length ? <p className="panel p-4 text-muted">Жыйынтык али жок.</p> : (
        <div className="panel overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Орун</th><th className="px-4 py-2 font-medium">Аты-жөнү</th><th className="px-4 py-2 font-medium">Жашы</th><th className="px-4 py-2 font-medium">Телефон</th>
                {stages.map((s) => (
                  <th key={s._id} className="px-3 py-2 text-right font-medium whitespace-nowrap" title={s.title?.ky}>{s.order}-этап</th>
                ))}
                <th className="px-4 py-2 text-right font-medium">Жалпы</th><th className="px-4 py-2 font-medium">Убакыт</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line tnum">
              {data.map((r) => (
                <tr key={r.participant} className="hover:bg-wool/60">
                  <td className="px-4 py-2 font-semibold">{r.rank}</td>
                  <td className="px-4 py-2 whitespace-nowrap">
                    <Link to={`/admin/participants/${r.participant}`} className="font-medium text-ink hover:underline">{r.name}</Link>
                  </td>
                  <td className="px-4 py-2">{r.age || '—'}</td>
                  <td className="px-4 py-2 whitespace-nowrap">{fmtPhone(r.phone)}</td>
                  {stages.map((s) => {
                    const x = r.byStage?.[s._id];
                    return (
                      <td key={s._id} className="px-3 py-2 text-right whitespace-nowrap">
                        {x ? <span className="inline-flex items-center gap-1"><Coin className="size-3.5" />{x.score}<span className="text-muted">/{x.maxScore}</span></span> : <span className="text-muted" title="Бул этапты тапшырган эмес">—</span>}
                      </td>
                    );
                  })}
                  <td className="px-4 py-2 text-right whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 font-semibold"><Coin className="size-4" />{r.score}<span className="font-normal text-muted">/{r.maxScore}</span></span>
                  </td>
                  <td className="px-4 py-2">{fmtClock(r.durationMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const TABS = [['stages', 'Этаптар'], ['participants', 'Катышуучулар'], ['ranking', 'Жалпы рейтинг']];

export default function ContestEdit() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const [tab, setTab] = useState('stages');
  const { data, error, reload, setData } = useLoad(
    () => (isNew ? Promise.resolve(EMPTY) : adminApi(`/contests/${id}`).then((r) => r.data)),
    [id]
  );

  if (error) return <ErrorBox text={errMsg(error)} onRetry={reload} retryLabel="Кайра жүктөө" />;
  if (!data) return <Loading />;

  const remove = async () => {
    const answer = window.prompt(`Мелдеш бардык этаптары, суроолору жана жыйынтыктары менен өчөт. Ырастоо үчүн "өчүрүү" деп жазыңыз.`);
    if (answer?.trim().toLowerCase() !== 'өчүрүү') return;
    try {
      await adminApi(`/contests/${id}`, { method: 'DELETE' });
      navigate('/admin/contests', { replace: true });
    } catch (err) {
      window.alert(errMsg(err));
    }
  };

  return (
    <>
      <PageHead title={isNew ? 'Жаңы мелдеш' : data.title.ky} back="/admin/contests" backLabel="Мелдештер">
        {!isNew && data.status !== 'draft' && (
          <a className="btn btn-sm btn-ghost" href={`/c/${data._id}`} target="_blank" rel="noreferrer">
            <ExternalLink className="size-4" aria-hidden />Сайтта көрүү
          </a>
        )}
        {!isNew && (
          <button type="button" className="btn btn-sm btn-danger" onClick={remove}><Trash2 className="size-4" aria-hidden />Өчүрүү</button>
        )}
      </PageHead>

      <ContestForm
        initial={data}
        isNew={isNew}
        onSaved={(c) => (isNew ? navigate(`/admin/contests/${c._id}`, { replace: true }) : setData({ ...data, ...c }))}
      />

      {!isNew && (
        <section className="mt-8">
          <div className="mb-4 flex flex-wrap gap-2" role="tablist">
            {TABS.map(([k, label]) => (
              <button
                key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={`min-h-10 rounded-full px-4 text-sm font-semibold ${tab === k ? 'bg-pine text-white' : 'border border-line bg-white text-muted hover:text-ink'}`}
              >
                {label}{k === 'participants' ? ` (${data.participants})` : k === 'stages' ? ` (${data.stages.length})` : ''}
              </button>
            ))}
          </div>
          {tab === 'stages' && <StagesTab contest={data} />}
          {tab === 'participants' && <ParticipantsTab contest={data} />}
          {tab === 'ranking' && <RankingTab contest={data} />}
        </section>
      )}
    </>
  );
}
