import { useEffect, useState } from 'react';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { fmtDate, fmtPhone } from '../../lib/format';
import { ErrorBox, Field, FormError, Loading, Modal, Spinner } from '../../components/ui';
import { GRADES, PageHead, errMsg } from './adminUi';

function EditModal({ p, onClose, onSaved }) {
  const [form, setForm] = useState({ firstName: p.firstName, lastName: p.lastName, phone: p.phone, grade: p.grade || '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await adminApi(`/participants/${p._id}`, { method: 'PATCH', body: { firstName: form.firstName, lastName: form.lastName, phone: form.phone, ...(form.grade ? { grade: Number(form.grade) } : {}) } });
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
        <div className="grid grid-cols-[1fr_8rem] gap-3">
          <Field label="Телефон"><input className="input tnum" type="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label="Класс">
            <select className="input" value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })}>
              {!form.grade && <option value="">—</option>}
              {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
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

export default function Participants() {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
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
                  <th className="px-4 py-2 font-medium">Аты-жөнү</th><th className="px-4 py-2 font-medium">Класс</th><th className="px-4 py-2 font-medium">Телефон</th>
                  <th className="px-4 py-2 font-medium">Мелдеш</th><th className="px-4 py-2 font-medium">Катталды</th><th />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.data.map((p) => (
                  <tr key={p._id} className={p.isActive ? '' : 'bg-danger-tint/50'}>
                    <td className="px-4 py-2">{p.firstName} {p.lastName}{!p.isActive && <span className="ml-2 text-danger">(бөгөттөлгөн)</span>}</td>
                    <td className="px-4 py-2 tnum">{p.grade || '—'}</td>
                    <td className="px-4 py-2 whitespace-nowrap tnum"><a href={`tel:+${p.phone}`}>{fmtPhone(p.phone)}</a></td>
                    <td className="px-4 py-2 tnum">{p.contests}</td>
                    <td className="px-4 py-2 whitespace-nowrap text-muted">{fmtDate(p.createdAt)}</td>
                    <td className="px-4 py-2 text-right whitespace-nowrap">
                      <button type="button" className="mr-3 font-medium text-felt-ink hover:underline" onClick={() => setEditing(p)}>Өзгөртүү</button>
                      <button type="button" className={p.isActive ? 'text-danger hover:underline' : 'text-felt-ink hover:underline'} onClick={() => toggle(p)}>
                        {p.isActive ? 'Бөгөттөө' : 'Ачуу'}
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
      {editing && <EditModal p={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload({ silent: true }); }} />}
    </>
  );
}
