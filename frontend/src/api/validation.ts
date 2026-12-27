import { ApiError } from './errors';
import type { LoginInput, RegisterInput } from './types';

export function failIfInvalid(problems: Record<string, string | false>) {
  const detail = Object.entries(problems)
    .filter((problem): problem is [string, string] => Boolean(problem[1]))
    .map(([field, message]) => ({ loc: ['body', field], msg: message }));
  if (detail.length > 0) throw ApiError.fromBody(422, { detail });
}

const emailProblem = (email: string) => !/^\S+@\S+\.\S+$/.test(email.trim()) && 'Niepoprawny adres e-mail';

export function validateLogin(input: LoginInput) {
  failIfInvalid({
    email: emailProblem(input.email),
    password: !input.password && 'Pole wymagane',
  });
}

export function validateRegister(input: RegisterInput) {
  failIfInvalid({
    email: emailProblem(input.email),
    name: !input.name.trim() && 'Pole wymagane',
    last_name: !input.last_name.trim() && 'Pole wymagane',
    password: input.password.length < 8 && 'Co najmniej 8 znaków',
    password_repeat: input.password !== input.password_repeat && 'Hasła się różnią',
  });
}
