import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, toApiError, type ApiError, type Entry, type IsoDate } from '../api';
import { EntryList } from '../components/EntryList';
import { ErrorBox, FieldError, GoalChip, Loading } from '../components/ui';
import { goalColorStyle, invalidClass } from '../lib/styleHelpers';
import {
  addDays, dayOfMonth, formatLongDate, formatMinutesCompact, formatMinutes, formatMonthTitle,
  formatWeekRange, fromIsoDate, startOfWeek, toIsoDate, todayIso,
} from '../lib/dates';
import { dailyGoalOn, goalsPlannedOn, isRestDayFor } from '../lib/schedule';
import { useGoals } from '../lib/useGoals';
import { useLoad } from '../lib/useLoad';

const WEEKDAY_HEADERS = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd'];

function heatPercent(minutes: number, dailyGoal: number): number {
  if (!minutes || !dailyGoal) return 0;
  const ratio = minutes / dailyGoal;
  if (ratio < 0.5) return 12;
  if (ratio < 0.9) return 24;
  if (ratio < 1.2) return 34;
  return 44;
}

export function CalendarPage() {
  const today = todayIso();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedDate = searchParams.get('date') ?? today;
  const [view, setView] = useState<'month' | 'week'>('month');
  const [shownMonth, setShownMonth] = useState(() => {
    const date = fromIsoDate(selectedDate);
    return { year: date.getFullYear(), monthIndex: date.getMonth() };
  });

  const firstOfMonth = toIsoDate(new Date(shownMonth.year, shownMonth.monthIndex, 1));
  const gridStart = startOfWeek(firstOfMonth);
  const gridDays = Array.from({ length: 42 }, (_unused, offset) => addDays(gridStart, offset));
  const weekStart = startOfWeek(selectedDate);
  const weekDays = Array.from({ length: 7 }, (_unused, offset) => addDays(weekStart, offset));

  const rangeFrom = weekStart < gridStart ? weekStart : gridStart;
  const rangeTo = addDays(weekStart, 6) > addDays(gridStart, 41) ? addDays(weekStart, 6) : addDays(gridStart, 41);

  const goals = useGoals();
  const entries = useLoad(() => api.getEntries({ from: rangeFrom, to: rangeTo }), [rangeFrom, rangeTo]);

  const entriesByDate = new Map<IsoDate, Entry[]>();
  for (const entry of entries.data ?? []) {
    entriesByDate.set(entry.entry_date, [...(entriesByDate.get(entry.entry_date) ?? []), entry]);
  }
  const goalList = goals.data ?? [];
  const selectedEntries = entriesByDate.get(selectedDate) ?? [];
  const selectedTotal = selectedEntries.reduce((sum, entry) => sum + entry.minutes, 0);

  const selectDate = (date: IsoDate) => setSearchParams({ date }, { replace: true });
  const moveMonth = (step: number) => {
    const moved = new Date(shownMonth.year, shownMonth.monthIndex + step, 1);
    setShownMonth({ year: moved.getFullYear(), monthIndex: moved.getMonth() });
  };
  const jumpToToday = () => {
    const now = fromIsoDate(today);
    setShownMonth({ year: now.getFullYear(), monthIndex: now.getMonth() });
    selectDate(today);
  };

  const renderCell = (date: IsoDate, isWeekCell: boolean, position: number) => {
    const dayEntries = entriesByDate.get(date) ?? [];
    const total = dayEntries.reduce((sum, entry) => sum + entry.minutes, 0);
    const isFuture = date > today;
    const isRest = isRestDayFor(goalList, date) && total === 0;
    const isOutside = !isWeekCell && fromIsoDate(date).getMonth() !== shownMonth.monthIndex;
    const heat = heatPercent(total, dailyGoalOn(goalList, date) || total);
    const classNames = ['calendar-cell'];
    if (isWeekCell) classNames.push('min-h-[200px] gap-1 px-3 py-2.5');
    if (isOutside) classNames.push('is-outside');
    if (date === selectedDate) classNames.push('is-selected');

    return (
      <motion.button
        key={date}
        type="button"
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        whileHover={isFuture ? undefined : { y: -2 }}
        transition={{ duration: 0.3, delay: position * (isWeekCell ? 0.04 : 0.008) }}
        className={classNames.join(' ')}
        disabled={isFuture}
        title={isFuture ? 'Dni z przyszłości są zablokowane do wpisów' : undefined}
        aria-pressed={date === selectedDate}
        aria-label={`${formatLongDate(date)}, ${total ? formatMinutes(total) : 'brak wpisów'}`}
        onClick={() => selectDate(date)}
        style={heat ? { background: `color-mix(in oklch, var(--ui) ${heat}%, var(--surface))` } : undefined}
      >
        <span className="flex w-full items-center justify-between">
          <span className={`mono ${isWeekCell ? 'text-lg' : 'text-sm'}`}>{dayOfMonth(date)}</span>
          {date === today && <span className="mono rounded-full bg-ui px-1.5 py-0.5 text-[10px] text-on-ui">dziś</span>}
          {date !== today && isRest && <span className="rest-tag">wolne</span>}
        </span>
        <span className="mono text-xs text-text-2">{total ? formatMinutesCompact(total) : ''}</span>
        {isWeekCell ? (
          <span className="mt-1 flex flex-col gap-1.5">
            {dayEntries.map((entry) => {
              const goal = goals.goalById.get(entry.goal_id);
              return goal ? (
                <span key={entry.id} className="flex items-center gap-2 text-xs">
                  <GoalChip goal={goal} size="small" />
                  <span className="mono text-text-2">{entry.minutes} min</span>
                </span>
              ) : null;
            })}
          </span>
        ) : (
          <span className="mt-auto flex flex-wrap gap-1">
            {dayEntries.map((entry) => {
              const goal = goals.goalById.get(entry.goal_id);
              return goal ? <span key={entry.id} className="dot" style={goalColorStyle(goal.color)} /> : null;
            })}
          </span>
        )}
      </motion.button>
    );
  };

  return (
    <main className="wrap flex flex-col gap-4 pt-10">
      <section className="card p-6">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="display text-[34px]">Kalendarz</h1>
            <p className="mt-1.5 text-text-2">Kliknij dzień, żeby zobaczyć wpisy, dopisać albo usunąć.</p>
          </div>
          <div className="flex gap-1 rounded-[10px] border border-line bg-bg p-1" role="group" aria-label="Widok">
            {(['month', 'week'] as const).map((option) => (
              <button key={option} type="button" aria-pressed={view === option} onClick={() => setView(option)}
                className={`toggle min-h-9 px-3.5 font-body text-sm ${view === option ? 'is-on' : 'border-transparent bg-transparent'}`}>
                {option === 'month' ? 'Miesiąc' : 'Tydzień'}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-ghost w-11 px-0" aria-label="Wstecz"
              onClick={() => (view === 'month' ? moveMonth(-1) : selectDate(addDays(selectedDate, -7)))}>‹</button>
            <h2 className="display min-w-[210px] text-center text-[22px]">
              {view === 'month'
                ? formatMonthTitle(shownMonth.year, shownMonth.monthIndex)
                : formatWeekRange(weekStart, addDays(weekStart, 6))}
            </h2>
            <button type="button" className="btn btn-ghost w-11 px-0" aria-label="Dalej"
              onClick={() => (view === 'month' ? moveMonth(1) : selectDate(addDays(selectedDate, 7) > today ? today : addDays(selectedDate, 7)))}>›</button>
          </div>
          <button type="button" className="btn btn-ghost" onClick={jumpToToday}>Dziś</button>
        </div>

        {entries.error && <ErrorBox error={entries.error} />}

        {view === 'month' ? (
          <>
            <div className="mb-2 grid grid-cols-7 gap-2">
              {WEEKDAY_HEADERS.map((header) => <span key={header} className="mono text-center text-xs text-text-3 uppercase">{header}</span>)}
            </div>
            <div key={`${shownMonth.year}-${shownMonth.monthIndex}`} className="grid grid-cols-7 gap-2">
              {gridDays.map((date, position) => renderCell(date, false, position))}
            </div>
          </>
        ) : (
          <div className="overflow-x-auto pb-1.5">
            <div key={weekStart} className="grid min-w-[900px] grid-cols-[repeat(7,minmax(120px,1fr))] gap-2">{weekDays.map((date, position) => renderCell(date, true, position))}</div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-[13px] text-text-2">
          <span className="inline-flex items-center gap-1">
            {[12, 24, 34, 44].map((heat) => (
              <span key={heat} className="h-3 w-4 rounded-[3px]" style={{ background: `color-mix(in oklch, var(--ui) ${heat}%, var(--surface))` }} />
            ))}
            <span className="ml-1">mniej → cel dnia</span>
          </span>
          {goalList.map((goal) => (
            <span key={goal.id} className="inline-flex items-center gap-1.5">
              <span className="dot size-2.5" style={goalColorStyle(goal.color)} />
              {goal.name}
            </span>
          ))}
        </div>
      </section>

      <section className="card p-6" aria-live="polite">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">{selectedDate === today ? 'Dziś' : 'Wybrany dzień'}</p>
            <h2 className="display mt-1 text-[26px]">{formatLongDate(selectedDate)}</h2>
            <p className="mono mt-1.5 text-[13px] text-text-3">
              {isRestDayFor(goalList, selectedDate)
                ? `Dzień wolny — ${formatMinutes(selectedTotal)}`
                : `${formatMinutes(selectedTotal)} z ${dailyGoalOn(goalList, selectedDate)} min dziennego celu`}
            </p>
          </div>
          {selectedDate <= today && goals.data && (
            <QuickAdd
              key={selectedDate}
              date={selectedDate}
              goalIds={[...goalsPlannedOn(goals.data, selectedDate), ...goals.data.filter((goal) => !goalsPlannedOn(goals.data ?? [], selectedDate).includes(goal))]
                .map((goal) => ({ id: goal.id, name: goal.name }))}
              onSaved={entries.reload}
            />
          )}
        </div>

        {entries.loading && !entries.data ? <Loading /> : (
          <EntryList entries={selectedEntries} goalById={goals.goalById} onChanged={entries.reload} />
        )}
      </section>
    </main>
  );
}

function QuickAdd({ date, goalIds, onSaved }: { date: IsoDate; goalIds: { id: number; name: string }[]; onSaved: () => void }) {
  const [goalId, setGoalId] = useState(goalIds[0]?.id ?? 0);
  const [minutes, setMinutes] = useState('');
  const [error, setError] = useState<ApiError | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await api.createEntry({ goal_id: goalId, entry_date: date, minutes: Number(minutes), note: '' });
      setMinutes('');
      setError(null);
      onSaved();
    } catch (caught) {
      setError(toApiError(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="flex flex-wrap items-center gap-2" onSubmit={handleSubmit} noValidate aria-label="Szybki wpis">
      <label htmlFor="quick-goal" className="sr-only">Cel</label>
      <select id="quick-goal" className="input w-[200px]" value={goalId}
        onChange={(event) => setGoalId(Number(event.target.value))}>
        {goalIds.map((goal) => <option key={goal.id} value={goal.id}>{goal.name}</option>)}
      </select>
      <label htmlFor="quick-minutes" className="sr-only">Minuty</label>
      <input id="quick-minutes" className={invalidClass(error, 'minutes', 'input mono w-24')} type="number" min={1} max={600}
        placeholder="min" value={minutes} onChange={(event) => setMinutes(event.target.value)} />
      <button type="submit" className="btn btn-primary" disabled={saving}>Dodaj</button>
      {error && (
        <div className="basis-full">
          {Object.keys(error.fieldErrors).length > 0 ? <FieldError error={error} field="minutes" /> : <ErrorBox error={error} />}
        </div>
      )}
    </form>
  );
}
