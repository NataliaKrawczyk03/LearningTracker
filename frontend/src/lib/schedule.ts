import type { Goal, IsoDate, WeekdayIndex } from '../api';
import { WEEKDAYS_FROM_MONDAY, weekdayIndex } from './dates';

export const ALL_DAYS: WeekdayIndex[] = [0, 1, 2, 3, 4, 5, 6];

export const isPlannedOn = (goal: Pick<Goal, 'days'>, date: IsoDate) =>
  goal.days.includes(weekdayIndex(date) as WeekdayIndex);

export const goalsPlannedOn = <GoalType extends Pick<Goal, 'days'>>(goals: GoalType[], date: IsoDate) =>
  goals.filter((goal) => isPlannedOn(goal, date));

export const dailyGoalOn = (goals: Pick<Goal, 'days' | 'daily_minutes'>[], date: IsoDate) =>
  goalsPlannedOn(goals, date).reduce((sum, goal) => sum + goal.daily_minutes, 0);

export const isRestDayFor = (goals: Pick<Goal, 'days'>[], date: IsoDate) =>
  goals.length > 0 && goalsPlannedOn(goals, date).length === 0;

export function formatDays(days: WeekdayIndex[]): string {
  const sorted = [...days].sort();
  if (sorted.length === 7) return 'codziennie';
  if (sorted.length === 0) return 'brak dni';
  const isRun = sorted.every((day, position) => position === 0 || day === (sorted[position - 1] ?? 0) + 1);
  if (isRun && sorted.length >= 3) {
    return `${WEEKDAYS_FROM_MONDAY[sorted[0]!]}–${WEEKDAYS_FROM_MONDAY[sorted.at(-1)!]}`;
  }
  return sorted.map((day) => WEEKDAYS_FROM_MONDAY[day]).join(', ');
}
