import { useState } from 'react';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { ErrorBox, Field, FormError, Loading, Spinner } from '../../components/ui';
import { PageHead, errMsg } from './adminUi';
import { useAdmin } from './AdminApp';

export default function Admins() {
  const { admin: self } = useAdmin();
  const { data, error, reload } = useLoad(() => adminApi('/admins').then((r) => r.data), []);
  const [form, setForm] = useState({ name: '', login: '', password: '', role: 'admin' });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      await adminApi('/admins', { method: 'POST', body: form });
      setForm({ name: '', login: '', password: '', role: 'admin' });
      reload({ silent: true });
    } catch (err) {
      setFormError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  const act = async (fn) => {
    try {
      await fn();
      reload({ silent: true });
    } catch (err) {
      window.alert(errMsg(err));
    }
  };

  return (
    <>
      <PageHead title="Админдер" />
      {error && <ErrorBox text={errMsg(error)} onRetry={reload} retryLabel="Кайра жүктөө" />}
      {!data && !error && <Loading />}
      {data && (
        <ul className="panel divide-y divide-line">
          {data.map((a) => {
            const isSelf = a._id === self._id;
            return (
              <li key={a._id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <span>
                  <span className="block font-medium">{a.name}{isSelf && ' (сиз)'}</span>
                  <span className="text-sm text-muted">{a.login}, {a.role === 'owner' ? 'башкы админ' : 'админ'}{!a.isActive && ', өчүрүлгөн'}</span>
                </span>
                {!isSelf && (
                  <span className="flex flex-wrap gap-3 text-sm">
                    <button type="button" className="font-medium text-felt-ink hover:underline" onClick={() => {
                      const password = window.prompt(`${a.login} үчүн жаңы сырсөз (кеминде 8 белги)`);
                      if (password) act(() => adminApi(`/admins/${a._id}`, { method: 'PATCH', body: { password } }));
                    }}>Сырсөз</button>
                    <button type="button" className="font-medium text-felt-ink hover:underline" onClick={() => act(() => adminApi(`/admins/${a._id}`, { method: 'PATCH', body: { isActive: !a.isActive } }))}>
                      {a.isActive ? 'Өчүрүү' : 'Күйгүзүү'}
                    </button>
                    <button type="button" className="text-danger hover:underline" onClick={() => {
                      if (window.confirm(`${a.name} (${a.login}) админдердин тизмесинен өчүрүлсүнбү?`)) act(() => adminApi(`/admins/${a._id}`, { method: 'DELETE' }));
                    }}>Өчүрүп салуу</button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <form onSubmit={create} className="panel mt-8 grid max-w-xl gap-4 p-5">
        <h2 className="text-xl">Жаңы админ</h2>
        <Field label="Аты-жөнү"><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Логин" hint="Латын тамгалары, сандар">
            <input className="input" required autoCapitalize="none" pattern="[a-zA-Z0-9._\-]{3,40}" value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} />
          </Field>
          <Field label="Сырсөз" hint="Кеминде 8 белги">
            <input className="input" required minLength={8} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
        </div>
        <Field label="Укугу">
          <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="admin">Админ — мелдештерди жана катышуучуларды башкарат</option>
            <option value="owner">Башкы админ — кошумча админдерди да башкарат</option>
          </select>
        </Field>
        <FormError text={formError} />
        <div><button type="submit" className="btn btn-primary" disabled={busy}>{busy && <Spinner />}Админ кошуу</button></div>
      </form>
    </>
  );
}
