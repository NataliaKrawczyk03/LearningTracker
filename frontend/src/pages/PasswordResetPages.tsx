import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, toApiError, type ApiError } from '../api';
import { mockOutbox } from '../api/mockApi';
import { Brand, ErrorBox, FieldError } from '../components/ui';
import { API_MODE } from '../config';
import { invalidClass } from '../lib/styleHelpers';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await api.requestPasswordReset(email);
      setSent(true);
      setError(null);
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
        <h1 className="text-center text-lg font-semibold">Nie pamiętasz hasła?</h1>
        {sent ? (
          <>
            <p className="text-center text-text-2">
              Jeśli konto z adresem <strong>{email}</strong> istnieje, wysłaliśmy na nie link do ustawienia nowego hasła.
              Link działa 30 minut.
            </p>
            {API_MODE === 'mock' && mockOutbox.lastResetLink && (
              <p className="hint text-center">
                Tryb próbny — zamiast maila: <a href={mockOutbox.lastResetLink}>otwórz link</a>
              </p>
            )}
          </>
        ) : (
          <>
            <p className="text-center text-sm text-text-2">Podaj e-mail konta, wyślemy link do zmiany hasła.</p>
            <ErrorBox error={error} />
            <div className="field">
              <label htmlFor="forgot-email">E-mail</label>
              <input id="forgot-email" className={invalidClass(error, 'email')} type="email" autoComplete="email"
                value={email} onChange={(event) => setEmail(event.target.value)} />
              <FieldError error={error} field="email" />
            </div>
            <button type="submit" className="btn btn-primary" disabled={saving}>Wyślij link</button>
          </>
        )}
        <p className="text-center text-sm text-text-2"><Link to="/logowanie">Wróć do logowania</Link></p>
      </form>
    </main>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') ?? '';
  const [form, setForm] = useState({ new_password: '', new_password_repeat: '' });
  const [error, setError] = useState<ApiError | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await api.confirmPasswordReset({ token, ...form });
      navigate('/logowanie?haslo=zmienione');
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
        <h1 className="text-center text-lg font-semibold">Ustaw nowe hasło</h1>
        {!token && <ErrorBox error={toApiError(new Error('w linku brakuje tokenu'))} />}
        <ErrorBox error={error} />
        {error?.status === 400 && (
          <p className="hint text-center"><Link to="/zapomnialem-hasla">Wyślij nowy link</Link></p>
        )}
        <div className="field">
          <label htmlFor="reset-new">Nowe hasło</label>
          <input id="reset-new" className={invalidClass(error, 'new_password')} type="password" autoComplete="new-password"
            value={form.new_password} onChange={(event) => setForm({ ...form, new_password: event.target.value })} />
          <FieldError error={error} field="new_password" />
          <p className="hint">co najmniej 8 znaków</p>
        </div>
        <div className="field">
          <label htmlFor="reset-repeat">Powtórz hasło</label>
          <input id="reset-repeat" className={invalidClass(error, 'new_password_repeat')} type="password" autoComplete="new-password"
            value={form.new_password_repeat} onChange={(event) => setForm({ ...form, new_password_repeat: event.target.value })} />
          <FieldError error={error} field="new_password_repeat" />
        </div>
        <button type="submit" className="btn btn-primary" disabled={saving || !token}>Zapisz hasło</button>
      </form>
    </main>
  );
}
