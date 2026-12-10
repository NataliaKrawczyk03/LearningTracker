// Shapes of the JSON the API sends and receives.
// Field names are snake_case on purpose: they match the backend 1:1,
// so there is no mapping layer to keep in sync.

export type GoalColor = 'green' | 'blue' | 'yellow' | 'pink' | 'purple';

export const GOAL_COLORS: { value: GoalColor; label: string }[] = [
  { value: 'green', label: 'zielony' },
  { value: 'blue', label: 'niebieski' },
  { value: 'yellow', label: 'żółty' },
  { value: 'pink', label: 'różowy' },
  { value: 'purple', label: 'fioletowy' },
];

/** ISO date string, e.g. "2026-11-07". */
export type IsoDate = string;

/** 0 = Monday … 6 = Sunday (same as Python's date.weekday()). */
export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Goal {
  id: number;
  name: string;
  code: string; // up to 3 characters, shown on the icon
  color: GoalColor;
  daily_minutes: number;
  weekly_minutes: number;
  /** weekdays this goal is planned for; a day with no planned goal is a rest day */
  days: WeekdayIndex[];
  entry_count: number;
}

export type GoalInput = Omit<Goal, 'id' | 'entry_count'>;

export interface Entry {
  id: number;
  goal_id: number;
  entry_date: IsoDate;
  minutes: number;
  note: string;
}

export type EntryInput = Omit<Entry, 'id'>;

export interface GoalMinutes {
  goal_id: number;
  minutes: number;
}

/** GET /api/summary/day?date=… */
export interface DaySummary {
  date: IsoDate;
  total_minutes: number;
  goal_minutes: number; // sum of daily_minutes of the goals planned for this weekday
  is_rest_day: boolean; // no goal is planned for this weekday
  by_goal: GoalMinutes[];
}

/** One item of GET /api/summary/days?from=…&to=… */
export interface DayTotal {
  date: IsoDate;
  total_minutes: number;
  goal_minutes: number;
  is_rest_day: boolean;
}

/** GET /api/summary/week?start=… (start is a Monday) */
export interface WeekSummary {
  start: IsoDate;
  end: IsoDate;
  total_minutes: number;
  goal_minutes: number; // sum of all goals' weekly_minutes
  active_days: number;
  days_so_far: number; // days of this week that are not in the future
  best_day: { date: IsoDate; minutes: number } | null;
  previous_total_minutes: number;
  days: DaySummary[]; // always 7, Monday → Sunday
  goals: { goal_id: number; minutes: number; weekly_minutes: number }[];
  notes: { date: IsoDate; goal_id: number; note: string }[];
}

/** GET /api/streak — an empty rest day (no goal planned) neither counts nor breaks the streak. */
export interface Streak {
  current: number;
  longest: number;
  last_seven_days: { date: IsoDate; has_entry: boolean }[];
}

/** PUT /api/auth/password */
export interface ChangePasswordInput {
  current_password: string;
  new_password: string;
  new_password_repeat: string;
}

/** POST /api/auth/password-reset/confirm */
export interface ResetPasswordInput {
  token: string;
  new_password: string;
  new_password_repeat: string;
}

export interface User {
  id: number;
  login: string;
  email: string;
}

export interface LoginInput {
  login: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  login: string;
  password: string;
  password_repeat: string;
}

/** Everything the app can ask the backend. The real client and the mock both implement it. */
export interface LearningApi {
  getGoals(): Promise<Goal[]>;
  createGoal(input: GoalInput): Promise<Goal>;
  updateGoal(goalId: number, input: GoalInput): Promise<Goal>;
  deleteGoal(goalId: number): Promise<void>;

  getEntries(query: { date: IsoDate } | { from: IsoDate; to: IsoDate }): Promise<Entry[]>;
  getEntry(entryId: number): Promise<Entry>;
  createEntry(input: EntryInput): Promise<Entry>;
  updateEntry(entryId: number, input: EntryInput): Promise<Entry>;
  deleteEntry(entryId: number): Promise<void>;

  getDaySummary(date: IsoDate): Promise<DaySummary>;
  getDaysSummary(from: IsoDate, to: IsoDate): Promise<DayTotal[]>;
  getWeekSummary(start: IsoDate): Promise<WeekSummary>;
  getStreak(): Promise<Streak>;

  login(input: LoginInput): Promise<User>;
  register(input: RegisterInput): Promise<User>;
  logout(): Promise<void>;
  me(): Promise<User | null>;

  changePassword(input: ChangePasswordInput): Promise<void>;
  /** needs the current password, so a stolen session can't delete the account */
  deleteAccount(password: string): Promise<void>;
  /** always succeeds (202), so nobody can probe which emails have accounts */
  requestPasswordReset(email: string): Promise<void>;
  confirmPasswordReset(input: ResetPasswordInput): Promise<void>;
}
