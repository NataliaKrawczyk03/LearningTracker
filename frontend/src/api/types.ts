export type GoalColor = 'green' | 'blue' | 'yellow' | 'pink' | 'purple';

export const GOAL_COLORS: { value: GoalColor; label: string }[] = [
  { value: 'green', label: 'zielony' },
  { value: 'blue', label: 'niebieski' },
  { value: 'yellow', label: 'żółty' },
  { value: 'pink', label: 'różowy' },
  { value: 'purple', label: 'fioletowy' },
];

export type IsoDate = string;

export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Goal {
  id: number;
  name: string;
  code: string;
  color: GoalColor;
  daily_minutes: number;
  weekly_minutes: number;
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

export interface DaySummary {
  date: IsoDate;
  total_minutes: number;
  goal_minutes: number;
  is_rest_day: boolean;
  by_goal: GoalMinutes[];
}

export interface DayTotal {
  date: IsoDate;
  total_minutes: number;
  goal_minutes: number;
  is_rest_day: boolean;
}

export interface WeekSummary {
  start: IsoDate;
  end: IsoDate;
  total_minutes: number;
  goal_minutes: number;
  active_days: number;
  days_so_far: number;
  best_day: { date: IsoDate; minutes: number } | null;
  previous_total_minutes: number;
  days: DaySummary[];
  goals: { goal_id: number; minutes: number; weekly_minutes: number }[];
  notes: { date: IsoDate; goal_id: number; note: string }[];
}

export interface Streak {
  current: number;
  longest: number;
  last_seven_days: { date: IsoDate; has_entry: boolean }[];
}

export interface ChangePasswordInput {
  current_password: string;
  new_password: string;
  new_password_repeat: string;
}

export interface ResetPasswordInput {
  token: string;
  new_password: string;
  new_password_repeat: string;
}

export interface User {
  id: number;
  email: string;
  name: string;
  last_name: string;
  active: boolean;
  daily_goal_minutes: number;
  created_at: IsoDate;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  name: string;
  last_name: string;
  password: string;
  password_repeat: string;
}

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
  deleteAccount(password: string): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  confirmPasswordReset(input: ResetPasswordInput): Promise<void>;
}
