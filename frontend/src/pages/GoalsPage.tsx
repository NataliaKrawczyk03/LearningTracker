import { AnimatePresence, motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { api, GOAL_COLORS, toApiError, type ApiError, type Goal, type GoalInput, type WeekdayIndex } from '../api';
import { ErrorBox, FieldError, GoalChip, Loading, ProgressBar } from '../components/ui';
import { LIMITS } from '../config';
import { notifyEntriesChanged } from '../lib/dataEvents';
import { startOfWeek, todayIso, WEEKDAYS_FROM_MONDAY } from '../lib/dates';
import { ALL_DAYS, formatDays } from '../lib/schedule';
import { goalColorStyle, invalidClass } from '../lib/styleHelpers';
import { useGoals } from '../lib/useGoals';
import { useLoad } from '../lib/useLoad';

type GoalForm = {
  name: string;
  code: string;
  color: GoalInput['color'];
  daily_minutes: string;
  weekly_minutes: string;
  days: WeekdayIndex[];
};
const emptyForm = (): GoalForm => ({
  name: '', code: '', color: 'green', daily_minutes: '20', weekly_minutes: '120', days: [...ALL_DAYS],
});

export function GoalsPage() {
  const goals = useGoals();
  const week = useLoad(() => api.getWeekSummary(startOfWeek(todayIso())), []);
  const [form, setForm] = useState<GoalForm>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [saving, setSaving] = useState(false);

  const goalList = goals.data ?? [];
  const weekMinutes = new Map((week.data?.goals ?? []).map((item) => [item.goal_id, item.minutes]));
  const weeklyTotal = goalList.reduce((sum, goal) => sum + goal.weekly_minutes, 0);
  const minutesPerWeekday = WEEKDAYS_FROM_MONDAY.map((_label, dayIndex) =>
    goalList.filter((goal) => goal.days.includes(dayIndex as WeekdayIndex)).reduce((sum, goal) => sum + goal.daily_minutes, 0));

  const updateField = <FieldName extends keyof GoalForm>(field: FieldName, value: GoalForm[FieldName]) =>
    setForm((current) => ({ ...current, [field]: value }));

  const toggleDay = (day: WeekdayIndex) =>
    updateField('days', form.days.includes(day) ? form.days.filter((existing) => existing !== day) : [...form.days, day].sort());

  const startEditing = (goal: Goal) => {
    setEditingId(goal.id);
    setError(null);
    setForm({
      name: goal.name, code: goal.code, color: goal.color, days: [...goal.days],
      daily_minutes: String(goal.daily_minutes), weekly_minutes: String(goal.weekly_minutes),
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setError(null);
    setForm(emptyForm());
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const input: GoalInput = {
      name: form.name.trim(),
      code: form.code.trim(),
      color: form.color,
      daily_minutes: Number(form.daily_minutes),
      weekly_minutes: Number(form.weekly_minutes),
      days: form.days,
    };
    setSaving(true);
    try {
      if (editingId === null) await api.createGoal(input);
      else await api.updateGoal(editingId, input);
      resetForm();
      goals.reload();
      notifyEntriesChanged();
    } catch (caught) {
      setError(toApiError(caught));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (goalId: number) => {
    try {
      await api.deleteGoal(goalId);
      setConfirmingId(null);
      if (editingId === goalId) resetForm();
      goals.reload();
      week.reload();
    } catch (caught) {
      setError(toApiError(caught));
    }
  };

  return (
    <main className="wrap flex flex-col gap-4 pt-10">
      <header className="max-w-[640px]">
        <h1 className="display text-[34px]">Cele</h1>
        <p className="mt-1.5 text-text-2">
          Czego się uczysz, ile minut chcesz na to dawać i w które dni. Dzień, w którym żaden cel nie jest
          zaplanowany, jest wolny i nie przerywa serii.
        </p>
        <div className="mono mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-text-3" aria-label="Cel dzienny w poszczególne dni">
          {WEEKDAYS_FROM_MONDAY.map((label, dayIndex) => (
            <span key={label} className={minutesPerWeekday[dayIndex] ? '' : 'opacity-60'}>
              {label} {minutesPerWeekday[dayIndex] ? `${minutesPerWeekday[dayIndex]} min` : 'wolne'}
            </span>
          ))}
          <span>· {weeklyTotal} min tygodniowo</span>
        </div>
      </header>

      <div className="flex flex-wrap items-start gap-4">
        <section aria-label="Twoje cele" className="grid min-w-0 flex-[999_1_560px] grid-cols-[repeat(auto-fit,minmax(320px,1fr))] items-start gap-3">
          {!goals.data && <Loading />}
          <AnimatePresence>
          {goalList.map((goal, position) => (
            <motion.article
              key={goal.id}
              className={`card goal-card flex flex-col gap-3.5 px-[18px] py-4 ${goal.id === editingId ? 'is-editing' : ''}`}
              aria-current={goal.id === editingId ? 'true' : undefined}
              style={goalColorStyle(goal.color)}
              layout
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0, transition: { delay: position * 0.06 } }}
              exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
            >
              <div className="flex items-start gap-3">
                <GoalChip goal={goal} />
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold">{goal.name}</h2>
                  <p className="mt-0.5 text-[13px] text-text-3">
                    {goal.daily_minutes} min · {formatDays(goal.days)} · {goal.weekly_minutes} min tygodniowo · {goal.entry_count} wpisów
                  </p>
                </div>
                <div className="flex gap-0.5">
                  <button type="button" className="link-btn" onClick={() => startEditing(goal)}>Edytuj</button>
                  <button type="button" className="link-btn danger" onClick={() => setConfirmingId(goal.id)}>Usuń</button>
                </div>
              </div>

              <AnimatePresence>
              {confirmingId === goal.id && (
                <motion.div className="error-box flex-col gap-2.5 overflow-hidden" role="alertdialog" aria-label="Potwierdź usunięcie"
                  initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                  <span>Usunąć cel <strong>{goal.name}</strong>? Skasuje to też jego {goal.entry_count} wpisów.</span>
                  <div className="flex gap-2">
                    <button type="button" className="btn btn-danger min-h-9 text-[13px]" onClick={() => handleDelete(goal.id)}>Usuń cel i wpisy</button>
                    <button type="button" className="btn btn-ghost min-h-9 text-[13px]" onClick={() => setConfirmingId(null)}>Anuluj</button>
                  </div>
                </motion.div>
              )}
              </AnimatePresence>

              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <ProgressBar tone="goal" value={weekMinutes.get(goal.id) ?? 0} max={goal.weekly_minutes} delay={0.3 + position * 0.06} />
                </div>
                <span className="mono min-w-[72px] text-right text-xs text-text-2">
                  {weekMinutes.get(goal.id) ?? 0}/{goal.weekly_minutes} min
                </span>
              </div>
            </motion.article>
          ))}
          </AnimatePresence>
        </section>

        <aside className="card min-w-0 flex-[1_1_300px] p-5">
          <h2 className="display mb-4 text-xl">{editingId === null ? 'Nowy cel' : 'Edytuj cel'}</h2>
          <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
            <ErrorBox error={error} />
            <div className="field">
              <label htmlFor="goal-name">Nazwa</label>
              <input id="goal-name" className={invalidClass(error, 'name')} placeholder="np. Docker i CI"
                value={form.name} onChange={(event) => updateField('name', event.target.value)} />
              <FieldError error={error} field="name" />
            </div>
            <div className="grid grid-cols-[112px_1fr] gap-3">
              <div className="field">
                <label htmlFor="goal-code">Skrót</label>
                <input id="goal-code" className={invalidClass(error, 'code', 'input mono')} maxLength={LIMITS.maxCodeLength}
                  placeholder="np. CI" value={form.code} onChange={(event) => updateField('code', event.target.value)} />
                <FieldError error={error} field="code" />
                <p className="hint">do {LIMITS.maxCodeLength} znaków</p>
              </div>
              <fieldset className="field">
                <legend className="mb-1.5 text-[13px] font-semibold text-text-2">Kolor</legend>
                <div className="flex flex-wrap gap-1.5">
                  {GOAL_COLORS.map((color) => (
                    <button key={color.value} type="button" aria-label={`Kolor ${color.label}`}
                      aria-pressed={form.color === color.value}
                      className={form.color === color.value ? 'swatch is-on' : 'swatch'}
                      style={goalColorStyle(color.value)} onClick={() => updateField('color', color.value)} />
                  ))}
                </div>
              </fieldset>
            </div>

            <fieldset className="field">
              <legend className="mb-1.5 text-[13px] font-semibold text-text-2">Dni</legend>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Dni, w które obowiązuje cel">
                {WEEKDAYS_FROM_MONDAY.map((label, dayIndex) => {
                  const day = dayIndex as WeekdayIndex;
                  const isOn = form.days.includes(day);
                  return (
                    <button key={label} type="button" aria-pressed={isOn} onClick={() => toggleDay(day)}
                      className={`toggle min-h-10 min-w-10 text-[13px] ${isOn ? 'is-on' : ''}`}>
                      {label}
                    </button>
                  );
                })}
              </div>
              <FieldError error={error} field="days" />
              <p className="hint">{form.days.length ? formatDays(form.days) : 'wybierz przynajmniej jeden dzień'}</p>
            </fieldset>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3">
              <div className="field">
                <label htmlFor="goal-daily">Minut dziennie</label>
                <input id="goal-daily" className={invalidClass(error, 'daily_minutes', 'input mono')} type="number" min={1}
                  value={form.daily_minutes} onChange={(event) => updateField('daily_minutes', event.target.value)} />
                <FieldError error={error} field="daily_minutes" />
              </div>
              <div className="field">
                <label htmlFor="goal-weekly">Minut tygodniowo</label>
                <input id="goal-weekly" className={invalidClass(error, 'weekly_minutes', 'input mono')} type="number" min={1}
                  value={form.weekly_minutes} onChange={(event) => updateField('weekly_minutes', event.target.value)} />
                <FieldError error={error} field="weekly_minutes" />
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-sm bg-bg px-3 py-2.5" style={goalColorStyle(form.color)}>
              <GoalChip goal={{ code: form.code || '?', color: form.color }} />
              <span className="text-[13px] text-text-3">Tak będzie wyglądać ikona</span>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="btn btn-primary" disabled={saving}>{editingId === null ? 'Dodaj cel' : 'Zapisz zmiany'}</button>
              {editingId !== null && <button type="button" className="btn btn-ghost" onClick={resetForm}>Anuluj</button>}
            </div>
          </form>
        </aside>
      </div>
    </main>
  );
}
