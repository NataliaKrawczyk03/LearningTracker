import { describe, expect, it } from 'vitest';
import { addDays, todayIso, weekdayIndex } from '../lib/dates';
import { ApiError } from './errors';
import { mockApi, mockOutbox } from './mockApi';
import type { WeekdayIndex } from './types';

async function expectApiError(promise: Promise<unknown>, status: number, field?: string) {
  const caught = await promise.then(() => null, (error: unknown) => error);
  expect(caught).toBeInstanceOf(ApiError);
  expect((caught as ApiError).status).toBe(status);
  if (field) expect((caught as ApiError).fieldErrors).toHaveProperty(field);
}

describe('mock API: entries', () => {
  const validEntry = { goal_id: 1, entry_date: todayIso(), minutes: 30, note: '' };

  it('creates an entry and returns it with an id', async () => {
    const created = await mockApi.createEntry(validEntry);
    expect(created.id).toBeGreaterThan(0);
    const todays = await mockApi.getEntries({ date: todayIso() });
    expect(todays.some((entry) => entry.id === created.id)).toBe(true);
  });

  it('rejects minutes outside 1–600 with 422', async () => {
    await expectApiError(mockApi.createEntry({ ...validEntry, minutes: 0 }), 422, 'minutes');
    await expectApiError(mockApi.createEntry({ ...validEntry, minutes: 601 }), 422, 'minutes');
  });

  it('rejects an empty or future date with 422', async () => {
    await expectApiError(mockApi.createEntry({ ...validEntry, entry_date: '' }), 422, 'entry_date');
    await expectApiError(mockApi.createEntry({ ...validEntry, entry_date: addDays(todayIso(), 1) }), 422, 'entry_date');
  });

  it('rejects an unknown goal with 400', async () => {
    await expectApiError(mockApi.createEntry({ ...validEntry, goal_id: 9999 }), 400);
  });

  it('returns 404 for an entry that does not exist', async () => {
    await expectApiError(mockApi.deleteEntry(9999), 404);
  });
});

describe('mock API: goals', () => {
  it('deleting a goal also deletes its entries', async () => {
    const goal = await mockApi.createGoal({ name: 'Docker', code: 'DK', color: 'blue', daily_minutes: 10, weekly_minutes: 60, days: [0, 1, 2, 3, 4, 5, 6] });
    await mockApi.createEntry({ goal_id: goal.id, entry_date: todayIso(), minutes: 10, note: '' });
    await mockApi.deleteGoal(goal.id);
    const todays = await mockApi.getEntries({ date: todayIso() });
    expect(todays.some((entry) => entry.goal_id === goal.id)).toBe(false);
  });

  it('validates goal fields with 422', async () => {
    await expectApiError(
      mockApi.createGoal({ name: '', code: 'TOOLONG', color: 'green', daily_minutes: 0, weekly_minutes: 10, days: [] }),
      422,
      'name',
    );
  });
});

describe('mock API: summaries', () => {
  it('week summary always has 7 days, Monday first', async () => {
    const week = await mockApi.getWeekSummary(todayIso());
    expect(week.days).toHaveLength(7);
    expect(new Date(`${week.start}T00:00:00`).getDay()).toBe(1);
  });

  it('streak counts consecutive days ending today', async () => {
    const streak = await mockApi.getStreak();
    expect(streak.current).toBeGreaterThanOrEqual(1);
    expect(streak.longest).toBeGreaterThanOrEqual(streak.current);
    expect(streak.last_seven_days).toHaveLength(7);
  });
});

describe('mock API: planned days', () => {
  it('a weekday with no planned goal is a rest day and does not break the streak', async () => {
    await mockApi.login({ email: 'ola@przyklad.pl', password: 'haslo1234' });
    const gapDay = addDays(todayIso(), -2);
    const gapWeekday = weekdayIndex(gapDay) as WeekdayIndex;
    for (const entry of await mockApi.getEntries({ date: gapDay })) await mockApi.deleteEntry(entry.id);

    const everyDay: WeekdayIndex[] = [0, 1, 2, 3, 4, 5, 6];
    for (const goal of await mockApi.getGoals()) await mockApi.updateGoal(goal.id, { ...goal, days: everyDay });
    expect((await mockApi.getStreak()).current).toBe(2);

    for (const goal of await mockApi.getGoals()) {
      await mockApi.updateGoal(goal.id, { ...goal, days: everyDay.filter((day) => day !== gapWeekday) });
    }
    expect((await mockApi.getStreak()).current).toBeGreaterThan(2);

    const gapSummary = await mockApi.getDaySummary(gapDay);
    expect(gapSummary.is_rest_day).toBe(true);
    expect(gapSummary.goal_minutes).toBe(0);
  });

  it('the daily goal only counts goals planned for that weekday', async () => {
    const goals = await mockApi.getGoals();
    const today = todayIso();
    const plannedToday = goals.filter((goal) => goal.days.includes(weekdayIndex(today) as WeekdayIndex));
    const expected = plannedToday.reduce((sum, goal) => sum + goal.daily_minutes, 0);
    expect((await mockApi.getDaySummary(today)).goal_minutes).toBe(expected);
  });

  it('a goal needs at least one day', async () => {
    const [goal] = await mockApi.getGoals();
    if (!goal) throw new Error('no sample goal');
    await expectApiError(mockApi.updateGoal(goal.id, { ...goal, days: [] }), 422, 'days');
  });
});

describe('mock API: passwords', () => {
  it('changes the password only with the right current one', async () => {
    await mockApi.register({ email: 'zosia@przyklad.pl', name: 'Zosia', last_name: 'Nowak', password: 'pierwsze1', password_repeat: 'pierwsze1' });
    await expectApiError(
      mockApi.changePassword({ current_password: 'zle-haslo', new_password: 'drugie123', new_password_repeat: 'drugie123' }),
      400,
      'current_password',
    );
    await mockApi.changePassword({ current_password: 'pierwsze1', new_password: 'drugie123', new_password_repeat: 'drugie123' });
  });

  it('reset tokens work once', async () => {
    await mockApi.requestPasswordReset('zosia@przyklad.pl');
    const token = new URLSearchParams(mockOutbox.lastResetLink?.split('?')[1]).get('token') ?? '';
    await mockApi.confirmPasswordReset({ token, new_password: 'trzecie12', new_password_repeat: 'trzecie12' });
    await expectApiError(
      mockApi.confirmPasswordReset({ token, new_password: 'czwarte12', new_password_repeat: 'czwarte12' }),
      400,
    );
  });
});
