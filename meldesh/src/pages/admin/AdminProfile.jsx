import { useState } from 'react';
import { adminApi } from '../../lib/api';
import { Field, FormError, PasswordInput, Spinner } from '../../components/ui';
import { PageHead, errMsg } from './adminUi';
import { useAdmin } from './AdminApp';

export default function AdminProfile() {
  const { admin, setAdmin } = useAdmin();
  const [form, setForm] = useState({ name: admin.name, currentPassword: '', newPassword: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ ok: '', err: '' });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg({ ok: '', err: '' });
    try {
      const r = await adminApi('/me', { method: 'PUT', body: form });
      setAdmin(r.data);
      setForm({ ...form, currentPassword: '', newPassword: '' });
      setMsg({ ok: 'Сакталды', err: '' });
    } catch (err) {
      setMsg({ ok: '', err: errMsg(err) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PageHead title="Профиль" />
      <form onSubmit={submit} className="panel grid max-w-xl gap-4 p-5">
        <Field label="Аты-жөнү"><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <p className="text-sm text-muted">Логин: <b>{admin.login}</b></p>
        <h2 className="mt-2 font-semibold">Сырсөздү өзгөртүү</h2>
        <Field label="Азыркы сырсөз">
          <PasswordInput autoComplete="current-password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} showLabel="Көрсөтүү" hideLabel="Жашыруу" />
        </Field>
        <Field label="Жаңы сырсөз" hint="Кеминде 8 белги">
          <PasswordInput autoComplete="new-password" minLength={8} value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} showLabel="Көрсөтүү" hideLabel="Жашыруу" />
        </Field>
        <FormError text={msg.err} />
        <div className="flex items-center gap-3">
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy && <Spinner />}Сактоо</button>
          {msg.ok && <span className="text-sm font-medium text-felt-ink" role="status">{msg.ok}</span>}
        </div>
      </form>
    </>
  );
}
