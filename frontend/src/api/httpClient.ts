import { API_URL } from '../config';
import { ApiError } from './errors';
import type { LearningApi } from './types';

async function request<ResponseType>(method: string, path: string, body?: unknown): Promise<ResponseType> {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    credentials: 'include',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (response.status === 204) return undefined as ResponseType;

  const responseBody: unknown = await response.json().catch(() => null);
  if (!response.ok) throw ApiError.fromBody(response.status, responseBody);
  return responseBody as ResponseType;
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

  login: (input) => request('POST', '/api/auth/login', input),
  register: (input) => request('POST', '/api/auth/register', input),
  logout: () => request('POST', '/api/auth/logout'),
  changePassword: (input) => request('PUT', '/api/auth/password', input),
  deleteAccount: (password) => request('DELETE', '/api/auth/me', { password }),
  requestPasswordReset: (email) => request('POST', '/api/auth/password-reset/request', { email }),
  confirmPasswordReset: (input) => request('POST', '/api/auth/password-reset/confirm', input),

  me: async () => {
    try {
      return await request('GET', '/api/auth/me');
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) return null;
      throw caught;
    }
  },
};
