import { LIMITS } from '../config';
import { addDays, daysBetween, startOfWeek, todayIso, weekdayIndex } from '../lib/dates';
import { ApiError } from './errors';
import type {
  DaySummary, DayTotal, Entry, EntryInput, Goal, GoalInput, IsoDate,
  LearningApi, Streak, User, WeekdayIndex, WeekSummary,
} from './types';

const MOCK_DELAY_MS = 150;
const wait = () => new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));

const MON_TO_SAT: WeekdayIndex[] = [0, 1, 2, 3, 4, 5];
const goals: Omit<Goal, 'entry_count'>[] = [
  { id: 1, name: 'Python i FastAPI', code: 'Py', color: 'green', daily_minutes: 45, weekly_minutes: 300, days: MON_TO_SAT },
  { id: 2, name: 'JavaScript', code: 'JS', color: 'blue', daily_minutes: 35, weekly_minutes: 240, days: [0, 1, 2, 3, 4] },
  { id: 3, name: 'SQL i Postgres', code: 'SQL', color: 'yellow', daily_minutes: 20, weekly_minutes: 120, days: [0, 2, 4] },
  { id: 4, name: 'Angielski', code: 'EN', color: 'pink', daily_minutes: 20, weekly_minutes: 150, days: MON_TO_SAT },
  { id: 5, name: 'Matematyka dyskretna', code: 'MD', color: 'purple', daily_minutes: 25, weekly_minutes: 180, days: [1, 3, 5] },
];

const SAMPLE_HISTORY: [number, number, number, string][] = [
  [16, 1, 60, ''], [15, 4, 45, ''], [15, 5, 30, ''], [14, 2, 40, ''],
  [13, 1, 45, ''], [13, 4, 50, ''],
  [12, 1, 60, ''], [12, 2, 50, ''], [12, 5, 60, ''],
  [11, 1, 45, ''], [11, 4, 60, ''],
  [10, 1, 60, ''], [10, 2, 45, ''], [10, 3, 30, ''], [10, 4, 45, ''], [10, 5, 45, ''],
  [9, 1, 60, ''], [9, 2, 50, ''], [9, 3, 30, ''], [9, 4, 40, ''], [9, 5, 40, ''],
  [8, 2, 50, ''], [8, 4, 60, ''],
  [7, 1, 45, ''], [7, 2, 40, ''], [7, 4, 45, ''], [7, 5, 40, ''],
  [6, 2, 35, ''], [6, 4, 40, ''], [6, 5, 30, ''],
  [5, 3, 60, ''], [5, 4, 15, ''], [5, 5, 45, ''],
  [4, 4, 60, ''], [4, 5, 90, 'Relacje i ich własności'],
  [3, 1, 45, ''],
  [2, 3, 20, ''], [2, 5, 30, ''],
  [1, 1, 75, 'Połączenie z Neon przez psycopg'], [1, 4, 60, ''],
  [0, 1, 45, ''], [0, 3, 30, 'Indeks na entries(entry_date)'], [0, 4, 45, 'Rozdział 7, słówka z IT'],
];

let entries: Entry[] = SAMPLE_HISTORY.map(([daysAgo, goalId, minutes, note], position) => ({
  id: position + 1,
  goal_id: goalId,
  entry_date: addDays(todayIso(), -daysAgo),
  minutes,
  note,
}));

let nextGoalId = goals.length + 1;
let nextEntryId = entries.length + 1;
let signedInUser: User | null = null;

const passwords = new Map<string, string>();
const resetTokens = new Map<string, { email: string; expiresAt: number }>();

export const mockOutbox: { lastResetLink: string | null } = { lastResetLink: null };

const goalsPlannedOn = (date: IsoDate) => goals.filter((goal) => goal.days.includes(weekdayIndex(date) as WeekdayIndex));
const isRestDay = (date: IsoDate) => goals.length > 0 && goalsPlannedOn(date).length === 0;
const dailyGoalOn = (date: IsoDate) => goalsPlannedOn(date).reduce((sum, goal) => sum + goal.daily_minutes, 0);

function validateNewPassword(newPassword: string, repeat: string, fieldName = 'new_password') {
  failIfInvalid({
    [fieldName]: newPassword.length < 8 && 'Co najmniej 8 znaków',
    [`${fieldName}_repeat`]: newPassword !== repeat && 'Hasła się różnią',
  });
}

function requireUser(): User {
  if (!signedInUser) throw new ApiError(401, 'Zaloguj się ponownie');
  return signedInUser;
}

const withCount = (goal: Omit<Goal, 'entry_count'>): Goal => ({
  ...goal,
  entry_count: entries.filter((entry) => entry.goal_id === goal.id).length,
});

function failIfInvalid(problems: Record<string, string | false>) {
  const detail = Object.entries(problems)
    .filter((problem): problem is [string, string] => Boolean(problem[1]))
    .map(([field, message]) => ({ loc: ['body', field], msg: message }));
  if (detail.length > 0) throw ApiError.fromBody(422, { detail });
}

function validateGoal(input: GoalInput) {
  failIfInvalid({
    name: !input.name.trim() && 'Pole wymagane',
    code: (!input.code.trim() || input.code.length > LIMITS.maxCodeLength)
      && `Od 1 do ${LIMITS.maxCodeLength} znaków`,
    daily_minutes: !(Number.isInteger(input.daily_minutes) && input.daily_minutes >= 1) && 'Musi być większe od 0',
    weekly_minutes: !(Number.isInteger(input.weekly_minutes) && input.weekly_minutes >= 1) && 'Musi być większe od 0',
    days: (input.days.length === 0 && 'Wybierz przynajmniej jeden dzień')
      || (!input.days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) && 'Dni od 0 (pn) do 6 (nd)'),
  });
}

function validateEntry(input: EntryInput) {
  failIfInvalid({
    entry_date: !input.entry_date ? 'Pole wymagane'
      : input.entry_date > todayIso() && 'Data nie może być z przyszłości',
    minutes: !(Number.isInteger(input.minutes) && input.minutes >= LIMITS.minMinutes && input.minutes <= LIMITS.maxMinutes)
      && `Liczba od ${LIMITS.minMinutes} do ${LIMITS.maxMinutes}`,
    note: input.note.length > LIMITS.maxNoteLength && `Najwyżej ${LIMITS.maxNoteLength} znaków`,
  });
  if (!goals.some((goal) => goal.id === input.goal_id)) {
    throw new ApiError(400, 'goal_id: taki cel nie istnieje');
  }
}

const normalizeDays = (days: WeekdayIndex[]) => [...new Set(days)].sort() as WeekdayIndex[];

function findGoalIndex(goalId: number) {
  const index = goals.findIndex((goal) => goal.id === goalId);
  if (index === -1) throw new ApiError(404, 'Nie znaleziono celu');
  return index;
}

function findEntryIndex(entryId: number) {
  const index = entries.findIndex((entry) => entry.id === entryId);
  if (index === -1) throw new ApiError(404, 'Nie znaleziono wpisu');
  return index;
}

const weeklyGoalTotal = () => goals.reduce((sum, goal) => sum + goal.weekly_minutes, 0);

function summarizeDay(date: IsoDate): DaySummary {
  const dayEntries = entries.filter((entry) => entry.entry_date === date);
  const minutesByGoal = new Map<number, number>();
  for (const entry of dayEntries) {
    minutesByGoal.set(entry.goal_id, (minutesByGoal.get(entry.goal_id) ?? 0) + entry.minutes);
  }
  const restDay = isRestDay(date);
  return {
    date,
    total_minutes: dayEntries.reduce((sum, entry) => sum + entry.minutes, 0),
    goal_minutes: dailyGoalOn(date),
    is_rest_day: restDay,
    by_goal: [...minutesByGoal].map(([goalId, minutes]) => ({ goal_id: goalId, minutes })),
  };
}

const sumBetween = (fromDate: IsoDate, toDate: IsoDate) =>
  entries
    .filter((entry) => entry.entry_date >= fromDate && entry.entry_date <= toDate)
    .reduce((sum, entry) => sum + entry.minutes, 0);

export const mockApi: LearningApi = {
  async getGoals() {
    await wait();
    return goals.map(withCount);
  },

  async createGoal(input) {
    await wait();
    validateGoal(input);
    const goal = { ...input, days: normalizeDays(input.days), id: nextGoalId++ };
    goals.push(goal);
    return withCount(goal);
  },

  async updateGoal(goalId, input) {
    await wait();
    const index = findGoalIndex(goalId);
    validateGoal(input);
    goals[index] = { ...input, days: normalizeDays(input.days), id: goalId };
    return withCount(goals[index]!);
  },

  async deleteGoal(goalId) {
    await wait();
    goals.splice(findGoalIndex(goalId), 1);
    entries = entries.filter((entry) => entry.goal_id !== goalId);
  },

  async getEntries(filter) {
    await wait();
    const matches = 'date' in filter
      ? entries.filter((entry) => entry.entry_date === filter.date)
      : entries.filter((entry) => entry.entry_date >= filter.from && entry.entry_date <= filter.to);
    return [...matches].sort((first, second) => first.entry_date.localeCompare(second.entry_date) || first.id - second.id);
  },

  async getEntry(entryId) {
    await wait();
    return { ...entries[findEntryIndex(entryId)]! };
  },

  async createEntry(input) {
    await wait();
    validateEntry(input);
    const entry = { ...input, id: nextEntryId++ };
    entries.push(entry);
    return entry;
  },

  async updateEntry(entryId, input) {
    await wait();
    const index = findEntryIndex(entryId);
    validateEntry(input);
    entries[index] = { ...input, id: entryId };
    return entries[index]!;
  },

  async deleteEntry(entryId) {
    await wait();
    entries.splice(findEntryIndex(entryId), 1);
  },

  async getDaySummary(date) {
    await wait();
    return summarizeDay(date);
  },

  async getDaysSummary(fromDate, toDate): Promise<DayTotal[]> {
    await wait();
    return daysBetween(fromDate, toDate).map((date) => ({
      date,
      total_minutes: sumBetween(date, date),
      goal_minutes: dailyGoalOn(date),
      is_rest_day: isRestDay(date),
    }));
  },

  async getWeekSummary(start): Promise<WeekSummary> {
    await wait();
    const monday = startOfWeek(start);
    const sunday = addDays(monday, 6);
    const today = todayIso();
    const days = daysBetween(monday, sunday).map(summarizeDay);
    const pastDays = days.filter((day) => day.date <= today);
    const bestDay = [...days].sort((first, second) => second.total_minutes - first.total_minutes)[0];
    const weekEntries = entries.filter((entry) => entry.entry_date >= monday && entry.entry_date <= sunday);

    return {
      start: monday,
      end: sunday,
      total_minutes: sumBetween(monday, sunday),
      goal_minutes: weeklyGoalTotal(),
      active_days: pastDays.filter((day) => day.total_minutes > 0).length,
      days_so_far: pastDays.length,
      best_day: bestDay && bestDay.total_minutes > 0 ? { date: bestDay.date, minutes: bestDay.total_minutes } : null,
      previous_total_minutes: sumBetween(addDays(monday, -7), addDays(monday, -1)),
      days,
      goals: goals.map((goal) => ({
        goal_id: goal.id,
        weekly_minutes: goal.weekly_minutes,
        minutes: weekEntries
          .filter((entry) => entry.goal_id === goal.id)
          .reduce((sum, entry) => sum + entry.minutes, 0),
      })),
      notes: weekEntries
        .filter((entry) => entry.note)
        .sort((first, second) => second.entry_date.localeCompare(first.entry_date))
        .map((entry) => ({ date: entry.entry_date, goal_id: entry.goal_id, note: entry.note })),
    };
  },

  async getStreak(): Promise<Streak> {
    await wait();
    const daysWithEntries = new Set(entries.map((entry) => entry.entry_date));
    const today = todayIso();

    let current = 0;
    for (let cursor = today; ; cursor = addDays(cursor, -1)) {
      if (daysWithEntries.has(cursor)) current += 1;
      else if (cursor === today || isRestDay(cursor)) continue;
      else break;
      if (current > 3650) break;
    }

    let longest = 0;
    let run = 0;
    const firstDay = [...daysWithEntries].sort()[0];
    if (firstDay) {
      for (const day of daysBetween(firstDay, today)) {
        if (daysWithEntries.has(day)) run += 1;
        else if (!isRestDay(day) && day !== today) run = 0;
        longest = Math.max(longest, run);
      }
    }

    return {
      current,
      longest,
      last_seven_days: daysBetween(addDays(today, -6), today).map((date) => ({
        date,
        has_entry: daysWithEntries.has(date),
      })),
    };
  },

  async login(input) {
    await wait();
    failIfInvalid({
      login: !input.login.trim() && 'Pole wymagane',
      password: !input.password && 'Pole wymagane',
    });
    signedInUser = { id: 1, login: input.login.trim(), email: `${input.login.trim()}@przyklad.pl` };
    if (!passwords.has(signedInUser.email)) passwords.set(signedInUser.email, input.password);
    return signedInUser;
  },

  async register(input) {
    await wait();
    failIfInvalid({
      email: !/^\S+@\S+\.\S+$/.test(input.email) && 'Niepoprawny adres e-mail',
      login: !input.login.trim() && 'Pole wymagane',
      password: input.password.length < 8 && 'Co najmniej 8 znaków',
      password_repeat: input.password !== input.password_repeat && 'Hasła się różnią',
    });
    signedInUser = { id: 1, login: input.login.trim(), email: input.email };
    passwords.set(input.email, input.password);
    return signedInUser;
  },

  async logout() {
    await wait();
    signedInUser = null;
  },

  async me() {
    await wait();
    return signedInUser;
  },

  async changePassword(input) {
    await wait();
    const user = requireUser();
    if (passwords.get(user.email) !== input.current_password) {
      throw ApiError.fromBody(400, { detail: [{ loc: ['body', 'current_password'], msg: 'Niepoprawne hasło' }] });
    }
    validateNewPassword(input.new_password, input.new_password_repeat);
    passwords.set(user.email, input.new_password);
  },

  async deleteAccount(password) {
    await wait();
    const user = requireUser();
    if (passwords.get(user.email) !== password) {
      throw ApiError.fromBody(400, { detail: [{ loc: ['body', 'password'], msg: 'Niepoprawne hasło' }] });
    }
    passwords.delete(user.email);
    signedInUser = null;
  },

  async requestPasswordReset(email) {
    await wait();
    const token = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    resetTokens.set(token, { email: email.trim(), expiresAt: Date.now() + 30 * 60 * 1000 });
    mockOutbox.lastResetLink = `#/reset-hasla?token=${token}`;
  },

  async confirmPasswordReset(input) {
    await wait();
    const stored = resetTokens.get(input.token);
    if (!stored || stored.expiresAt < Date.now()) {
      throw new ApiError(400, 'Link wygasł albo został już użyty. Poproś o nowy.');
    }
    validateNewPassword(input.new_password, input.new_password_repeat);
    passwords.set(stored.email, input.new_password);
    resetTokens.delete(input.token);
  },
};
