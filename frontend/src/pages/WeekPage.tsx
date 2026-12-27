import { motion } from 'motion/react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { CountUp, Stagger, StaggerItem } from '../components/motion';
import { EASE_OUT, useDuration } from '../lib/animation';
import { ErrorBox, GoalChip, Loading, ProgressBar } from '../components/ui';
import { goalColorStyle } from '../lib/styleHelpers';
import { addDays, dayOfMonth, formatLongDate, formatMinutes, formatWeekRange, startOfWeek, todayIso, weekdayShort } from '../lib/dates';
import { useGoals } from '../lib/useGoals';
import { useLoad } from '../lib/useLoad';

const CHART_MAX_MINUTES = 180;
const Y_TICKS = [0, 60, 120, 180];

export function WeekPage() {
  const today = todayIso();
  const currentWeek = startOfWeek(today);
  const [searchParams, setSearchParams] = useSearchParams();
  const weekStart = startOfWeek(searchParams.get('start') ?? currentWeek);
  const goals = useGoals();
  const week = useLoad(() => api.getWeekSummary(weekStart), [weekStart]);
  const streak = useLoad(() => api.getStreak(), []);
  const growDuration = useDuration(0.7);

  const goToWeek = (start: string) => setSearchParams({ start }, { replace: true });

  if (week.error) return <main className="wrap flex flex-col gap-4 pt-10"><ErrorBox error={week.error} /></main>;
  if (!week.data || !goals.data) return <main className="wrap flex flex-col gap-4 pt-10"><Loading /></main>;

  const summary = week.data;
  const goalList = goals.data;
  const percentOfGoal = summary.goal_minutes ? Math.round((summary.total_minutes / summary.goal_minutes) * 100) : 0;
  const change = summary.previous_total_minutes
    ? Math.round(((summary.total_minutes - summary.previous_total_minutes) / summary.previous_total_minutes) * 100)
    : null;
  const heightPercent = (minutes: number) => Math.min(100, (minutes / CHART_MAX_MINUTES) * 100);

  return (
    <main className="wrap flex flex-col gap-4 pt-10">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Podsumowanie tygodnia</p>
          <h1 className="display mt-1.5 text-[34px]">{formatWeekRange(summary.start, summary.end)}</h1>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => goToWeek(addDays(weekStart, -7))}>‹ poprzedni</button>
          <button type="button" className="btn btn-ghost" disabled={weekStart >= currentWeek}
            onClick={() => goToWeek(addDays(weekStart, 7))}>następny ›</button>
        </div>
      </header>

      <Stagger as="section" className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3" aria-label="Liczby tygodnia">
        <StatTile label="Łącznie" value={formatMinutes(summary.total_minutes)} hint={`${percentOfGoal}% z ${summary.goal_minutes} min celu`} />
        <StatTile label="Aktywne dni" value={`${summary.active_days} / ${summary.days_so_far}`} hint="dni z co najmniej jednym wpisem" />
        <StatTile label="Seria" value={streak.data ? `${streak.data.current} dni` : '—'}
          hint={streak.data ? `najdłuższa: ${streak.data.longest} dni` : ''} />
        <StatTile label="Najlepszy dzień"
          value={summary.best_day ? `${weekdayShort(summary.best_day.date)} ${dayOfMonth(summary.best_day.date)}` : '—'}
          hint={summary.best_day ? formatMinutes(summary.best_day.minutes) : 'brak wpisów'} />
        <StatTile label="Do poprzedniego"
          value={change === null ? '—' : `${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(change)}%`}
          negative={change !== null && change < 0}
          hint={`poprzedni: ${formatMinutes(summary.previous_total_minutes)}`} />
      </Stagger>

      <section className="card px-6 pt-5 pb-6">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="display text-xl">Minuty dzień po dniu</h2>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-text-2">
            {goalList.map((goal) => (
              <span key={goal.id} className="inline-flex items-center gap-1.5">
                <span className="dot size-2.5 rounded-[3px]" style={goalColorStyle(goal.color)} />{goal.name}
              </span>
            ))}
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-text-2" />cel dnia
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-[36px_1fr] gap-x-2" role="img"
          aria-label="Wykres słupkowy minut nauki od poniedziałku do niedzieli, z podziałem na cele i z celem każdego dnia">
          <div className="relative h-[260px]" aria-hidden="true">
            {Y_TICKS.map((tick) => (
              <span key={tick} className="mono absolute right-0 translate-y-1/2 text-[11px] text-text-3" style={{ bottom: `${heightPercent(tick)}%` }}>
                {tick === 0 ? '0' : `${tick / 60} h`}
              </span>
            ))}
          </div>
          <div className="relative h-[260px]">
            {Y_TICKS.map((tick) => (
              <div key={tick} className={`absolute inset-x-0 border-t ${tick === 0 ? 'border-text-3' : 'border-line'}`} style={{ bottom: `${heightPercent(tick)}%` }} />
            ))}
            <div className="absolute inset-0 grid grid-cols-7 gap-4 px-2">
              {summary.days.map((day, position) => (
                <div key={day.date} className="relative flex h-full flex-col items-center justify-end">
                  {day.goal_minutes > 0 && (
                    <div className="pointer-events-none absolute -inset-x-1.5 z-10 border-t-2 border-dashed border-text-2"
                      style={{ bottom: `${heightPercent(day.goal_minutes)}%` }} title={`cel: ${day.goal_minutes} min`} />
                  )}
                  <span className="mono mb-1.5 text-xs text-text-2">
                    {day.total_minutes ? <CountUp value={day.total_minutes} /> : ''}
                  </span>
                  <motion.div
                    className="flex w-full max-w-14 flex-col-reverse gap-0.5"
                    initial={{ height: 0 }}
                    animate={{ height: `${heightPercent(day.total_minutes)}%` }}
                    transition={{ duration: growDuration, delay: growDuration ? 0.25 + position * 0.07 : 0, ease: EASE_OUT }}
                  >
                    {goalList
                      .filter((goal) => day.by_goal.some((item) => item.goal_id === goal.id))
                      .map((goal) => {
                        const minutes = day.by_goal.find((item) => item.goal_id === goal.id)?.minutes ?? 0;
                        return (
                          <span key={goal.id} className="chart-segment" title={`${goal.name}: ${minutes} min`}
                            style={{ ...goalColorStyle(goal.color), flex: `${minutes} 1 0` }} />
                        );
                      })}
                  </motion.div>
                </div>
              ))}
            </div>
          </div>
          <div />
          <div className="grid grid-cols-7 gap-4 px-2 pt-2.5">
            {summary.days.map((day) => (
              <span key={day.date} className={`mono text-center text-xs ${day.date === today ? 'font-extrabold text-text' : 'text-text-2'}`}>
                {weekdayShort(day.date)} {dayOfMonth(day.date)}
                <br />
                <span className="rest-tag">{day.is_rest_day ? 'wolne' : `cel ${day.goal_minutes}`}</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-start gap-4">
        <section className="card min-w-0 flex-[999_1_480px] px-6 pt-5 pb-6">
          <h2 className="display mb-4 text-xl">Cele w tym tygodniu</h2>
          <div className="flex flex-col gap-4">
            {summary.goals.map((item, position) => {
              const goal = goals.goalById.get(item.goal_id);
              if (!goal) return null;
              const isDone = item.minutes >= item.weekly_minutes;
              return (
                <div key={goal.id} className="flex items-center gap-3" style={goalColorStyle(goal.color)}>
                  <GoalChip goal={goal} />
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="mr-auto text-sm font-semibold">{goal.name}</span>
                      <span className="mono text-[13px] text-text-2">{item.minutes} / {item.weekly_minutes} min</span>
                      <span className={isDone ? 'pill ok' : 'pill'}>{isDone ? 'zrobione' : `brakuje ${item.weekly_minutes - item.minutes}`}</span>
                    </div>
                    <ProgressBar tone="goal" value={item.minutes} max={item.weekly_minutes} delay={0.5 + position * 0.07} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card min-w-0 flex-[1_1_340px] px-6 pt-5 pb-6">
          <h2 className="display mb-2 text-xl">Notatki z tygodnia</h2>
          {summary.notes.length === 0 && <p className="text-text-2">Brak notatek w tym tygodniu.</p>}
          <ul>
            {summary.notes.map((note, position) => {
              const goal = goals.goalById.get(note.goal_id);
              return (
                <li key={`${note.date}-${position}`} className="grid grid-cols-[44px_36px_1fr] items-center gap-3 border-b border-line py-2.5"
                  title={formatLongDate(note.date)}>
                  <span className="mono text-[13px] text-text-3">{weekdayShort(note.date)} {dayOfMonth(note.date)}</span>
                  {goal ? <GoalChip goal={goal} /> : <span />}
                  <span className="text-sm">{note.note}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </main>
  );
}

function StatTile({ label, value, hint, negative = false }: { label: string; value: string; hint: string; negative?: boolean }) {
  return (
    <StaggerItem className="card flex flex-col gap-1 px-[18px] py-4">
      <span className="text-[13px] text-text-2">{label}</span>
      <span className={`display text-[26px] ${negative ? 'text-danger' : ''}`}>{value}</span>
      <span className="text-xs text-text-3">{hint}</span>
    </StaggerItem>
  );
}
