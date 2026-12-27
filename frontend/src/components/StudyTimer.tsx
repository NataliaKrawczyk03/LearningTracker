import { AnimatePresence, motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, toApiError, type ApiError, type Goal } from '../api';
import { LIMITS } from '../config';
import { notifyEntriesChanged } from '../lib/dataEvents';
import { formatLongDate } from '../lib/dates';
import {
  changeTimerGoal, elapsedMs, finishTimer, formatClock, minutesForEntry, pauseTimer,
  resetTimer, resumeTimer, startTimer, useTimer,
} from '../lib/timer';
import { useGoals } from '../lib/useGoals';
import { useNow } from '../lib/useNow';
import { ErrorBox, FieldError, GoalChip } from './ui';
import { invalidClass } from '../lib/styleHelpers';

export function TimerCard({ goals }: { goals: Goal[] }) {
  const timer = useTimer();
  const now = useNow(timer.status === 'running');
  const [pickedGoalId, setPickedGoalId] = useState<number | null>(null);
  const goalId = pickedGoalId ?? goals[0]?.id ?? 0;

  if (goals.length === 0) return null;

  if (timer.status === 'idle') {
    return (
      <section className="card timer-card mb-4 flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4" aria-label="Timer nauki">
        <div className="mr-auto flex items-center gap-3">
          <TimerIcon />
          <span className="display text-lg">Sesja nauki</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="timer-goal" className="sr-only">Cel</label>
          <select id="timer-goal" className="input w-[220px]" value={goalId}
            onChange={(event) => setPickedGoalId(Number(event.target.value))}>
            {goals.map((goal) => <option key={goal.id} value={goal.id}>{goal.name}</option>)}
          </select>
          <motion.button type="button" className="btn btn-primary" whileTap={{ scale: 0.96 }} onClick={() => startTimer(goalId)}>
            ▶ Start
          </motion.button>
        </div>
      </section>
    );
  }

  const goal = goals.find((candidate) => candidate.id === timer.goal_id);
  const elapsed = elapsedMs(timer, now);

  if (timer.status === 'finished') {
    return <FinishForm goals={goals} goal={goal} startedOn={timer.started_on} elapsed={elapsed} />;
  }

  const isRunning = timer.status === 'running';
  return (
    <section className={`card timer-card mb-4 flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 ${isRunning ? 'is-running' : ''}`} aria-label="Timer nauki">
      <div className="mr-auto flex items-center gap-3">
        {goal && <GoalChip goal={goal} />}
        <div className="flex flex-col">
          <span className="text-xs text-text-3">{isRunning ? 'Uczysz się' : 'Pauza'}</span>
          <select className="timer-goal-select" aria-label="Zmień cel" value={timer.goal_id}
            onChange={(event) => changeTimerGoal(Number(event.target.value))}>
            {goals.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
          </select>
        </div>
      </div>
      <motion.span
        className="mono min-w-[5ch] text-right text-[40px] font-extrabold tracking-wide"
        role="timer"
        aria-live="off"
        animate={isRunning ? { opacity: 1 } : { opacity: [1, 0.35, 1] }}
        transition={isRunning ? { duration: 0.2 } : { duration: 1.6, repeat: Infinity }}
      >
        {formatClock(elapsed)}
      </motion.span>
      <div className="flex flex-wrap items-center gap-2">
        {isRunning ? (
          <button type="button" className="btn btn-ghost" onClick={pauseTimer}>❚❚ Pauza</button>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={resumeTimer}>▶ Wznów</button>
        )}
        <button type="button" className="btn btn-primary" onClick={finishTimer}>■ Zakończ</button>
      </div>
    </section>
  );
}

function FinishForm({ goals, goal, startedOn, elapsed }: { goals: Goal[]; goal: Goal | undefined; startedOn: string; elapsed: number }) {
  const timer = useTimer();
  const counted = minutesForEntry(elapsed);
  const [minutes, setMinutes] = useState(String(Math.max(counted, LIMITS.minMinutes)));
  const [note, setNote] = useState('');
  const [error, setError] = useState<ApiError | null>(null);
  const [saving, setSaving] = useState(false);
  const goalId = timer.status === 'finished' ? timer.goal_id : goal?.id ?? 0;

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await api.createEntry({ goal_id: goalId, entry_date: startedOn, minutes: Number(minutes), note: note.trim() });
      resetTimer();
      notifyEntriesChanged();
    } catch (caught) {
      setError(toApiError(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card timer-card mb-4 flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4" onSubmit={handleSave} noValidate aria-label="Zapisz sesję">
      <div className="basis-full">
        <p className="eyebrow">Koniec sesji · {formatLongDate(startedOn)}</p>
        <p className="mt-1.5">
          Zmierzony czas: <strong className="mono">{formatClock(elapsed)}</strong>
          {counted < LIMITS.minMinutes && <span className="text-text-3"> — krócej niż minuta, możesz to odrzucić</span>}
          {elapsed / 60000 > LIMITS.maxMinutes && <span className="text-text-3"> — wpis może mieć najwyżej {LIMITS.maxMinutes} min</span>}
        </p>
      </div>
      <ErrorBox error={error} />
      <div className="flex flex-1 basis-full flex-wrap gap-3">
        <div className="field flex-[1_1_160px]">
          <label htmlFor="finish-goal">Cel</label>
          <select id="finish-goal" className="input" value={goalId} onChange={(event) => changeTimerGoal(Number(event.target.value))}>
            {goals.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
          </select>
        </div>
        <div className="field flex-[1_1_160px]">
          <label htmlFor="finish-minutes">Minuty</label>
          <input id="finish-minutes" className={invalidClass(error, 'minutes', 'input mono')} type="number"
            min={LIMITS.minMinutes} max={LIMITS.maxMinutes} value={minutes} onChange={(event) => setMinutes(event.target.value)} />
          <FieldError error={error} field="minutes" />
        </div>
        <div className="field flex-[2_1_240px]">
          <label htmlFor="finish-note">Notatka</label>
          <input id="finish-note" className="input" maxLength={LIMITS.maxNoteLength} placeholder="Co udało się zrobić?"
            value={note} onChange={(event) => setNote(event.target.value)} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="btn btn-primary" disabled={saving}>Zapisz wpis</button>
        <button type="button" className="btn btn-ghost" onClick={resetTimer}>Odrzuć</button>
      </div>
    </form>
  );
}

export function TimerPill() {
  const timer = useTimer();
  const now = useNow(timer.status === 'running');
  const location = useLocation();
  const navigate = useNavigate();
  const goals = useGoals();
  const visible = (timer.status === 'running' || timer.status === 'paused') && location.pathname !== '/pulpit';
  const goal = timer.status !== 'idle' ? goals.goalById.get(timer.goal_id) : undefined;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="card fixed right-5 bottom-5 z-20 flex items-center gap-2.5 border-ui py-2 pr-2.5 pl-3 shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
          role="region"
          aria-label="Trwa sesja nauki"
          initial={{ opacity: 0, y: 30, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 30, scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 380, damping: 26 }}
        >
          {goal && <GoalChip goal={goal} size="small" />}
          <span className="mono min-w-[5ch] text-lg font-extrabold">{formatClock(elapsedMs(timer, now))}</span>
          {timer.status === 'running' ? (
            <button type="button" className="toggle" aria-label="Pauza" onClick={pauseTimer}>❚❚</button>
          ) : (
            <button type="button" className="toggle" aria-label="Wznów" onClick={resumeTimer}>▶</button>
          )}
          <button type="button" className="toggle is-on font-body"
            onClick={() => { finishTimer(); navigate('/pulpit'); }}>Zakończ</button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function TimerIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--ui)" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2.5 2.5M9 2h6" />
    </svg>
  );
}
