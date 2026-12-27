import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, toApiError, type ApiError, type ChangePasswordInput } from '../api';
import { useAuth } from '../auth/useAuth';
import { ErrorBox, FieldError } from '../components/ui';
import { invalidClass } from '../lib/styleHelpers';

export function SettingsPage() {
  return (
    <main className="wrap flex max-w-[760px] flex-col gap-4 pt-10">
      <header>
        <h1 className="display text-[34px]">Ustawienia</h1>
        <p className="mt-1.5 text-text-2">Hasło i konto. Dni nauki ustawiasz przy każdym celu w Celach.</p>
      </header>
      <ChangePasswordSection />
      <DeleteAccountSection />
    </main>
  );
}

function ChangePasswordSection() {
  const [form, setForm] = useState<ChangePasswordInput>({ current_password: '', new_password: '', new_password_repeat: '' });
  const [error, setError] = useState<ApiError | null>(null);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await api.changePassword(form);
      setForm({ current_password: '', new_password: '', new_password_repeat: '' });
      setError(null);
      setDone(true);
    } catch (caught) {
      setError(toApiError(caught));
      setDone(false);
    } finally {
      setSaving(false);
    }
  };

  const fields: { name: keyof ChangePasswordInput; label: string; autoComplete: string }[] = [
    { name: 'current_password', label: 'Obecne hasło', autoComplete: 'current-password' },
    { name: 'new_password', label: 'Nowe hasło (co najmniej 8 znaków)', autoComplete: 'new-password' },
    { name: 'new_password_repeat', label: 'Powtórz nowe hasło', autoComplete: 'new-password' },
  ];

  return (
    <form className="card flex flex-col gap-3.5 p-6" onSubmit={handleSubmit} noValidate aria-labelledby="password-title">
      <h2 id="password-title" className="display text-xl">Zmień hasło</h2>
      <ErrorBox error={error} />
      {done && <div className="pill ok rounded-sm px-3 py-2 font-body text-[13px]" role="status">Hasło zmienione</div>}
      {fields.map((field) => (
        <div key={field.name} className="field">
          <label htmlFor={`password-${field.name}`}>{field.label}</label>
          <input id={`password-${field.name}`} className={invalidClass(error, field.name)} type="password"
            autoComplete={field.autoComplete} value={form[field.name]}
            onChange={(event) => setForm({ ...form, [field.name]: event.target.value })} />
          <FieldError error={error} field={field.name} />
        </div>
      ))}
      <div><button type="submit" className="btn btn-primary" disabled={saving}>Zmień hasło</button></div>
    </form>
  );
}

function DeleteAccountSection() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<ApiError | null>(null);

  const handleDelete = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await api.deleteAccount(password);
      await logout().catch(() => undefined);
      navigate('/');
    } catch (caught) {
      setError(toApiError(caught));
    }
  };

  return (
    <section className="card flex flex-col gap-3.5 border-[oklch(from_var(--danger)_0.45_0.1_h)] p-6" aria-labelledby="delete-title">
      <h2 id="delete-title" className="display text-xl">Usuń konto</h2>
      <p className="text-text-2">Usuwa konto, wszystkie cele i wpisy. Tego nie da się cofnąć.</p>
      {!confirming ? (
        <div><button type="button" className="btn btn-ghost text-danger" onClick={() => setConfirming(true)}>Usuń konto…</button></div>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={handleDelete} noValidate>
          <ErrorBox error={error} />
          <div className="field">
            <label htmlFor="delete-password">Wpisz hasło, żeby potwierdzić</label>
            <input id="delete-password" className={invalidClass(error, 'password')} type="password" autoComplete="current-password"
              value={password} onChange={(event) => setPassword(event.target.value)} />
            <FieldError error={error} field="password" />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn btn-danger">Usuń konto na zawsze</button>
            <button type="button" className="btn btn-ghost" onClick={() => { setConfirming(false); setPassword(''); setError(null); }}>Anuluj</button>
          </div>
        </form>
      )}
    </section>
  );
}
