import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toApiError, type ApiError } from '../api';
import { useAuth } from '../auth/useAuth';
import { Brand, ErrorBox, FieldError } from '../components/ui';
import { invalidClass } from '../lib/styleHelpers';
import { API_MODE } from '../config';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState<ApiError | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await login(form);
      navigate('/pulpit');
    } catch (caught) {
      setError(toApiError(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="wrap flex justify-center pt-16">
      <form className="card flex w-full max-w-[400px] flex-col gap-4 p-8" onSubmit={handleSubmit} noValidate>
        <div className="mb-2 flex items-center justify-center gap-3"><Brand size={36} /></div>
        <h1 className="text-center text-lg font-semibold">Zaloguj się</h1>
        {API_MODE === 'mock' && <p className="hint text-center">Tryb próbny: wpisz dowolny e-mail i hasło.</p>}
        {searchParams.get('haslo') === 'zmienione' && (
          <div className="pill ok rounded-sm px-3 py-2 font-body text-[13px] text-center" role="status">
            Hasło zmienione — zaloguj się nowym.
          </div>
        )}
        <ErrorBox error={error} />
        <div className="field">
          <label htmlFor="login-email">E-mail</label>
          <input id="login-email" className={invalidClass(error, 'email')} type="email" autoComplete="username"
            value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          <FieldError error={error} field="email" />
        </div>
        <div className="field">
          <div className="flex items-baseline justify-between">
            <label htmlFor="login-pass" className="text-[13px] font-semibold text-text-2">Hasło</label>
            <Link to="/zapomnialem-hasla" className="text-[13px]">Nie pamiętasz hasła?</Link>
          </div>
          <input id="login-pass" className={invalidClass(error, 'password')} type="password" autoComplete="current-password"
            value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
          <FieldError error={error} field="password" />
        </div>
        <button type="submit" className="btn btn-primary mt-1" disabled={saving}>Zaloguj</button>
        <p className="text-center text-sm text-text-2">
          Nie masz konta? <Link to="/rejestracja">Zarejestruj się</Link>
        </p>
      </form>
    </main>
  );
}
