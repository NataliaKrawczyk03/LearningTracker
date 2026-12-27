import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toApiError, type ApiError, type RegisterInput } from '../api';
import { useAuth } from '../auth/useAuth';
import { Brand, ErrorBox, FieldError } from '../components/ui';
import { invalidClass } from '../lib/styleHelpers';

const FIELDS: { name: keyof RegisterInput; label: string; type: string; autoComplete: string; hint?: string }[] = [
  { name: 'email', label: 'E-mail', type: 'email', autoComplete: 'email' },
  { name: 'name', label: 'Imię', type: 'text', autoComplete: 'given-name' },
  { name: 'last_name', label: 'Nazwisko', type: 'text', autoComplete: 'family-name' },
  { name: 'password', label: 'Hasło', type: 'password', autoComplete: 'new-password', hint: 'co najmniej 8 znaków' },
  { name: 'password_repeat', label: 'Powtórz hasło', type: 'password', autoComplete: 'new-password' },
];

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState<RegisterInput>({ email: '', name: '', last_name: '', password: '', password_repeat: '' });
  const [error, setError] = useState<ApiError | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await register(form);
      navigate('/cele');
    } catch (caught) {
      setError(toApiError(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="wrap flex justify-center pt-12">
      <form className="card flex w-full max-w-[400px] flex-col gap-4 p-8" onSubmit={handleSubmit} noValidate>
        <div className="mb-2 flex items-center justify-center gap-3"><Brand size={36} /></div>
        <h1 className="text-center text-lg font-semibold">Załóż konto</h1>
        <ErrorBox error={error} />
        {FIELDS.map((field) => (
          <div key={field.name} className="field">
            <label htmlFor={`register-${field.name}`}>{field.label}</label>
            <input id={`register-${field.name}`} className={invalidClass(error, field.name)} type={field.type}
              autoComplete={field.autoComplete} value={form[field.name]}
              onChange={(event) => setForm({ ...form, [field.name]: event.target.value })} />
            <FieldError error={error} field={field.name} />
            {field.hint && <p className="hint">{field.hint}</p>}
          </div>
        ))}
        <button type="submit" className="btn btn-primary mt-1" disabled={saving}>Zarejestruj</button>
        <p className="text-center text-sm text-text-2">
          Masz konto? <Link to="/logowanie">Zaloguj się</Link>
        </p>
      </form>
    </main>
  );
}
