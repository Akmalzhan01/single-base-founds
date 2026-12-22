import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { fmtDate, fmtDateTime, fmtPhone } from '../../lib/format';
import { Coin } from '../../components/Coin';
import { ErrorBox, Field, FormError, Loading, Modal, Spinner } from '../../components/ui';
import { PageHead, errMsg } from './adminUi';

// Катышуучуну биротоло өчүрүү (эки жолу ырастоо). true — өчүрүлдү
export async function removeParticipant(p) {
  const name = `${p.firstName} ${p.lastName}`;
  if (!window.confirm(`${name} биротоло өчүрүлсүнбү?\n\nАккаунту, мелдештерге катталуусу, тест жыйынтыктары, тыйындары жана Зуккодогу иштери өчөт. Рейтингдерден да чыгат. Кайра калыбына келбейт.`)) return false;
  const typed = window.prompt(`Ырастоо үчүн катышуучунун атын жазыңыз: ${p.firstName}`);
  if (typed === null) return false;
  if (typed.trim().toLowerCase() !== String(p.firstName).trim().toLowerCase()) {
    window.alert('Аты туура эмес жазылды. Өчүрүлгөн жок.');
    return false;
  }
  try {
    await adminApi(`/participants/${p._id}`, { method: 'DELETE' });
    return true;
  } catch (err) {
    window.alert(errMsg(err));
    return false;
  }
}

export function EditModal({ p, onClose, onSaved }) {
  const [form, setForm] = useState({ firstName: p.firstName, lastName: p.lastName, phone: p.phone, birthDate: p.birthDate ? String(p.birthDate).slice(0, 10) : '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await adminApi(`/participants/${p._id}`, { method: 'PATCH', body: { firstName: form.firstName, lastName: form.lastName, phone: form.phone, ...(form.birthDate ? { birthDate: form.birthDate } : {}) } });
      if (form.password) await adminApi(`/participants/${p._id}/password`, { method: 'POST', body: { password: form.password } });
      onSaved();
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  };
  return (
    <Modal open onClose={onClose} title={`${p.firstName} ${p.lastName}`} labelledBy="p-title">
      <form onSubmit={save} className="grid gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Аты"><input className="input" required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} /></Field>
          <Field label="Фамилиясы"><input className="input" required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></Field>
        </div>
        <div className="grid grid-cols-[1fr_10.5rem] gap-3">
          <Field label="Телефон"><input className="input tnum" type="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label="Туулган күнү">
            <input className="input" type="date" value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
          </Field>
        </div>
        <Field label="Жаңы сырсөз" hint="Катышуучу сырсөзүн унутса. Бош калтырсаңыз өзгөрбөйт.">
          <input className="input" minLength={6} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <FormError text={error} />
        <div className="grid grid-cols-2 gap-2">
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy && <Spinner />}Сактоо</button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Жабуу</button>
        </div>
      </form>
    </Modal>
  );
}

// Тыйындар: тарыхы жана кол менен берүү (мисалы, жеңүүчүгө белек) же кайтарып алуу
export function CoinsModal({ p, onClose, onSaved }) {
  const { data, error, reload } = useLoad(() => adminApi(`/participants/${p._id}/coins`).then((r) => r.data), [p._id]);
  const [form, setForm] = useState({ amount: '', note: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await adminApi(`/participants/${p._id}/coins`, { method: 'POST', body: { amount: Number(form.amount), note: form.note } });
      setForm({ amount: '', note: '' });
      reload({ silent: true });
      onSaved();
    } catch (x) {
      setErr(errMsg(x));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open onClose={onClose} title={`${p.firstName} ${p.lastName}: тыйындар`} labelledBy="c-title">
      {error && <ErrorBox text={errMsg(error)} onRetry={reload} retryLabel="Кайра жүктөө" />}
      {!data && !error && <Loading />}
      {data && (
        <div className="grid gap-4">
          <p className="flex items-center gap-2 text-2xl font-black tnum"><Coin className="size-8" />{data.coins}</p>
          <form onSubmit={save} className="grid gap-3 rounded-xl bg-wool p-3">
            <div className="grid grid-cols-[8rem_1fr] gap-3">
              <Field label="Канча" hint="Алуу үчүн минус: -20">
                <input className="input tnum" type="number" required step="1" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              </Field>
              <Field label="Эмне үчүн" hint="Бала кабинетинде ушул жазууну көрөт">
                <input className="input" maxLength={200} placeholder="Мисалы: 1-орун үчүн белек" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
              </Field>
            </div>
            <FormError text={err} />
            <button type="submit" className="btn btn-primary" disabled={busy || !form.amount}>{busy && <Spinner />}Сактоо</button>
          </form>
          <div className="max-h-72 overflow-y-auto">
            {!data.history.length && <p className="text-sm text-muted">Азырынча жазуу жок.</p>}
            <ul className="divide-y divide-line text-sm">
              {data.history.map((x) => (
                <li key={x._id} className="flex items-start gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{x.kind === 'admin' ? (x.note || 'Админ берди') : `${x.contest}: ${x.stage}`}</span>
                    <span className="text-muted">{fmtDateTime(x.at)}{x.admin ? `, ${x.admin}` : ''}</span>
                  </span>
                  <span className={`font-bold tnum ${x.amount < 0 ? 'text-danger' : 'text-felt-ink'}`}>{x.amount > 0 ? '+' : ''}{x.amount}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function Participants() {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [coinsOf, setCoinsOf] = useState(null);
  useEffect(() => {
    const id = setTimeout(() => { setQuery(q); setPage(1); }, 300);
    return () => clearTimeout(id);
  }, [q]);
  const { data, error, reload } = useLoad(
    () => adminApi(`/participants?q=${encodeURIComponent(query)}&page=${page}`),
    [query, page]
  );

  const toggle = async (p) => {
    if (p.isActive && !window.confirm(`${p.firstName} ${p.lastName} бөгөттөлсүнбү? Ал сайтка кире албай калат.`)) return;
    try {
      await adminApi(`/participants/${p._id}`, { method: 'PATCH', body: { isActive: !p.isActive } });
      reload({ silent: true });
    } catch (err) {
      window.alert(errMsg(err));
    }
  };

  return (
    <>
      <PageHead title="Катышуучулар" />
      <input className="input mb-3 max-w-sm" placeholder="Аты, фамилиясы же телефону" value={q} onChange={(e) => setQ(e.target.value)} />
      {error && <ErrorBox text={errMsg(error)} onRetry={reload} retryLabel="Кайра жүктөө" />}
      {!data && !error && <Loading />}
      {data && (
        <>
          <p className="mb-2 text-sm text-muted">Табылды: {data.total}</p>
          <div className="panel overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-muted">
                <tr>
                  <th className="px-4 py-2 font-medium">Аты-жөнү</th><th className="px-4 py-2 font-medium">Жашы</th><th className="px-4 py-2 font-medium">Телефон</th>
                  <th className="px-4 py-2 font-medium">Мелдеш</th><th className="px-4 py-2 font-medium">Тыйын</th><th className="px-4 py-2 font-medium">Катталды</th><th />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.data.map((p) => (
                  <tr key={p._id} className={p.isActive ? '' : 'bg-danger-tint/50'}>
                    <td className="px-4 py-2">
                      <Link to={`/admin/participants/${p._id}`} className="font-medium text-ink hover:text-felt-ink">{p.firstName} {p.lastName}</Link>
                      {!p.isActive && <span className="ml-2 text-danger">(бөгөттөлгөн)</span>}
                    </td>
                    <td className="px-4 py-2 tnum">{p.age ?? '—'}</td>
                    <td className="px-4 py-2 whitespace-nowrap tnum"><a href={`tel:+${p.phone}`}>{fmtPhone(p.phone)}</a></td>
                    <td className="px-4 py-2 tnum">{p.contests}</td>
                    <td className="px-4 py-2">
                      <button type="button" className="inline-flex items-center gap-1 font-bold tnum hover:underline" onClick={() => setCoinsOf(p)}>
                        <Coin className="size-5" />{p.coins || 0}
                      </button>
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap text-muted">{fmtDate(p.createdAt)}</td>
                    <td className="px-4 py-2 text-right whitespace-nowrap">
                      <Link to={`/admin/participants/${p._id}`} className="mr-3 font-medium text-felt-ink hover:underline">Толугураак</Link>
                      <button type="button" className="mr-3 font-medium text-felt-ink hover:underline" onClick={() => setEditing(p)}>Өзгөртүү</button>
                      <button type="button" className={p.isActive ? 'text-danger hover:underline' : 'text-felt-ink hover:underline'} onClick={() => toggle(p)}>
                        {p.isActive ? 'Бөгөттөө' : 'Ачуу'}
                      </button>
                      <button type="button" className="ml-3 text-danger hover:underline" onClick={async () => { if (await removeParticipant(p)) reload({ silent: true }); }}>
                        Өчүрүү
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.pages > 1 && (
            <div className="mt-3 flex items-center gap-2">
              <button type="button" className="btn btn-sm btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Мурунку</button>
              <span className="text-sm text-muted tnum">{page} / {data.pages}</span>
              <button type="button" className="btn btn-sm btn-ghost" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Кийинки</button>
            </div>
          )}
        </>
      )}
      {coinsOf && <CoinsModal p={coinsOf} onClose={() => setCoinsOf(null)} onSaved={() => reload({ silent: true })} />}
      {editing && <EditModal p={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload({ silent: true }); }} />}
    </>
  );
}
