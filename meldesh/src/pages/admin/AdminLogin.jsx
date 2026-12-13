import { useState } from 'react';
import { adminApi } from '../../lib/api';
import { Field, FormError, PasswordInput, Spinner } from '../../components/ui';
import BrandMark from '../../components/BrandMark';
import { errMsg } from './adminUi';

export default function AdminLogin({ onLogin }) {
  const [form, setForm] = useState({ login: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await adminApi('/login', { method: 'POST', body: form });
      onLogin(r.data);
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  };
  return (
    <div className="admin grid min-h-dvh place-items-center bg-pine px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
        <div className="flex items-center gap-3">
          <BrandMark className="size-10" />
          <div>
            <h1 className="text-2xl leading-tight">Мелдеш</h1>
            <p className="text-sm text-muted">Админ панелге кирүү</p>
          </div>
        </div>
        <div className="mt-6 grid gap-4">
          <Field label="Логин">
            <input className="input" autoComplete="username" autoCapitalize="none" required value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} />
          </Field>
          <Field label="Сырсөз">
            <PasswordInput autoComplete="current-password" required showLabel="Көрсөтүү" hideLabel="Жашыруу" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          <FormError text={error} />
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy && <Spinner />}Кирүү</button>
        </div>
      </form>
    </div>
  );
}
