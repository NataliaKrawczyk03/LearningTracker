import { API_URL } from '../config';
import { ApiError } from './errors';
import { expireSession, getToken, setToken } from './token';
import type { LearningApi, LoginInput, User } from './types';
import { validateLogin, validateRegister } from './validation';

async function request<ResponseType>(method: string, path: string, body?: unknown): Promise<ResponseType> {
  const token = getToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (response.status === 204) return undefined as ResponseType;

  const responseBody: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    // Only the current token: a slow old request must not end a newer session.
    if (response.status === 401 && token && token === getToken()) expireSession();
    throw ApiError.fromBody(response.status, responseBody);
  }
  return responseBody as ResponseType;
}

async function login({ email, password }: LoginInput): Promise<User> {
  setToken(null);
  const { access_token } = await request<{ access_token: string }>('POST', '/api/auth/login', {
    email: email.trim(),
    password,
  });
  setToken(access_token);
  return request('GET', '/api/users/me');
}

const query = (params: Record<string, string>) => new URLSearchParams(params).toString();

export const httpApi: LearningApi = {
  getGoals: () => request('GET', '/api/goals'),
  createGoal: (input) => request('POST', '/api/goals', input),
  updateGoal: (goalId, input) => request('PUT', `/api/goals/${goalId}`, input),
  deleteGoal: (goalId) => request('DELETE', `/api/goals/${goalId}`),

  getEntries: (filter) => request('GET', `/api/entries?${query(filter)}`),
  getEntry: (entryId) => request('GET', `/api/entries/${entryId}`),
  createEntry: (input) => request('POST', '/api/entries', input),
  updateEntry: (entryId, input) => request('PUT', `/api/entries/${entryId}`, input),
  deleteEntry: (entryId) => request('DELETE', `/api/entries/${entryId}`),

  getDaySummary: (date) => request('GET', `/api/summary/day?${query({ date })}`),
  getDaysSummary: (from, to) => request('GET', `/api/summary/days?${query({ from, to })}`),
  getWeekSummary: (start) => request('GET', `/api/summary/week?${query({ start })}`),
  getStreak: () => request('GET', '/api/streak'),

  login: async (input) => {
    validateLogin(input);
    return login(input);
  },
  register: async (input) => {
    validateRegister(input);
    const { email, name, last_name, password } = input;
    await request('POST', '/api/auth/register', { email: email.trim(), name, last_name, password });
    return login(input);
  },
  logout: async () => setToken(null),
  changePassword: (input) => request('PUT', '/api/auth/password', input),
  deleteAccount: (password) => request('DELETE', '/api/auth/me', { password }),
  requestPasswordReset: (email) => request('POST', '/api/auth/password-reset/request', { email }),
  confirmPasswordReset: (input) => request('POST', '/api/auth/password-reset/confirm', input),

  me: async () => {
    if (!getToken()) return null;
    try {
      return await request<User>('GET', '/api/users/me');
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) return null;
      throw caught;
    }
  },
};
