import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, ApiError, toApiError } from '../api';
import { EntryList } from '../components/EntryList';
import { ErrorBox, FieldError, Loading } from '../components/ui';
import { invalidClass } from '../lib/styleHelpers';
import { LIMITS } from '../config';
import { dayOfMonth, monthShort, todayIso } from '../lib/dates';
import { useGoals } from '../lib/useGoals';
import { dailyGoalOn, isRestDayFor } from '../lib/schedule';
import { useLoad } from '../lib/useLoad';

const QUICK_MINUTES = [15, 25, 30, 45, 60, 90];

export function EntryPage() {
  const today = todayIso();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const editId = searchParams.get('edit') ? Number(searchParams.get('edit')) : null;

  const goals = useGoals();
  const [entryDate, setEntryDate] = useState(searchParams.get('date') ?? today);
  const [goalId, setGoalId] = useState(searchParams.get('goal') ?? '');
  const [minutes, setMinutes] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<ApiError | null>(null);
  const [savedMessage, setSavedMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const dayEntries = useLoad(() => api.getEntries({ date: entryDate }), [entryDate]);

  useEffect(() => {
    if (editId === null) return;
    api.getEntry(editId)
      .then((entry) => {
        setEntryDate(entry.entry_date);
        setGoalId(String(entry.goal_id));
        setMinutes(String(entry.minutes));
        setNote(entry.note);
        setError(null);
      })
      .catch((caught: unknown) => {
        const apiError = toApiError(caught);
        if (apiError.status === 404) {
          setSearchParams({}, { replace: true });
          setSavedMessage('Tego wpisu już nie ma — możesz dodać nowy.');
          setError(null);
        } else {
          setError(apiError);
        }
      });
  }, [editId, setSearchParams]);

  const clearForm = () => {
    setMinutes('');
    setNote('');
    setError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!goalId) {
      setError(new ApiError(422, 'Popraw zaznaczone pola.', { goal_id: 'Wybierz cel' }));
      return;
    }
    const input = { entry_date: entryDate, goal_id: Number(goalId), minutes: Number(minutes), note: note.trim() };
    setSaving(true);
    try {
      if (editId === null) {
        await api.createEntry(input);
        setSavedMessage('Zapisano wpis');
      } else {
        await api.updateEntry(editId, input);
        setSavedMessage('Zapisano zmiany');
        setSearchParams({}, { replace: true });
      }
      clearForm();
      dayEntries.reload();
    } catch (caught) {
      setError(toApiError(caught));
      setSavedMessage('');
    } finally {
      setSaving(false);
    }
  };

  const cancelEditing = () => {
    setSearchParams({}, { replace: true });
    clearForm();
  };

  const listTitle = entryDate === today ? 'Dzisiejsze wpisy' : `Wpisy z ${dayOfMonth(entryDate)} ${monthShort(entryDate)}`;
  const listTotal = (dayEntries.data ?? []).reduce((sum, entry) => sum + entry.minutes, 0);
  const dailyGoal = dailyGoalOn(goals.data ?? [], entryDate);
  const isRestDay = isRestDayFor(goals.data ?? [], entryDate);

  return (
    <main className="wrap flex max-w-[960px] flex-col gap-4 pt-12">
      <header>
        <h1 className="display text-[34px]">{editId === null ? 'Nowy wpis' : 'Edytuj wpis'}</h1>
        <p className="mt-1.5 text-text-2">Co dziś zrobiłaś, ile minut i krótka notatka na później.</p>
      </header>

      <div className="flex flex-wrap items-start gap-4">
        <form className="card flex min-w-0 flex-[999_1_420px] flex-col gap-[18px] p-6" onSubmit={handleSubmit} noValidate>
          <ErrorBox error={error} />
          {savedMessage && (
            <div className="pill ok rounded-sm px-3 py-2 font-body text-[13px]" role="status">
              {savedMessage}
            </div>
          )}

          <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
            <div className="field">
              <label htmlFor="entry-date">Data</label>
              <input id="entry-date" className={invalidClass(error, 'entry_date', 'input mono')} type="date" max={today}
                value={entryDate} onChange={(event) => { setEntryDate(event.target.value); setSavedMessage(''); }} />
              <FieldError error={error} field="entry_date" />
            </div>
            <div className="field">
              <label htmlFor="entry-goal">Cel</label>
              <select id="entry-goal" className={invalidClass(error, 'goal_id')} value={goalId}
                onChange={(event) => setGoalId(event.target.value)}>
                <option value="">Wybierz cel…</option>
                {(goals.data ?? []).map((goal) => <option key={goal.id} value={goal.id}>{goal.name}</option>)}
              </select>
              <FieldError error={error} field="goal_id" />
            </div>
          </div>

          <div className="field">
            <label htmlFor="entry-minutes">Minuty nauki</label>
            <input id="entry-minutes" className={invalidClass(error, 'minutes', 'input mono')} type="number"
              min={LIMITS.minMinutes} max={LIMITS.maxMinutes} placeholder="np. 45"
              value={minutes} onChange={(event) => setMinutes(event.target.value)} />
            <FieldError error={error} field="minutes" />
            <p className="hint">od {LIMITS.minMinutes} do {LIMITS.maxMinutes}</p>
            <div role="group" aria-label="Szybki wybór minut" className="mt-0.5 flex flex-wrap gap-1.5">
              {QUICK_MINUTES.map((value) => {
                const isOn = minutes === String(value);
                return (
                  <button key={value} type="button" className={isOn ? 'toggle is-on' : 'toggle'} aria-pressed={isOn}
                    onClick={() => setMinutes(String(value))}>{value} min</button>
                );
              })}
            </div>
          </div>

          <div className="field">
            <label htmlFor="entry-note">Notatka</label>
            <textarea id="entry-note" className={invalidClass(error, 'note')} maxLength={LIMITS.maxNoteLength}
              placeholder="np. Zrobiłam endpoint POST /entries i dwa testy" value={note} onChange={(event) => setNote(event.target.value)} />
            <FieldError error={error} field="note" />
            <p className="hint mono text-right">{note.length} / {LIMITS.maxNoteLength} znaków</p>
          </div>

          <div className="flex gap-2">
            <button type="submit" className="btn btn-primary" disabled={saving}>{editId === null ? 'Zapisz wpis' : 'Zapisz zmiany'}</button>
            {editId !== null && <button type="button" className="btn btn-ghost" onClick={cancelEditing}>Anuluj</button>}
            {editId === null && savedMessage && (
              <button type="button" className="btn btn-ghost" onClick={() => navigate('/pulpit')}>Wróć na pulpit</button>
            )}
          </div>
        </form>

        <aside className="card min-w-0 flex-[1_1_300px] px-6 py-5">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="display text-lg">{listTitle}</h2>
            <span className="mono text-[13px] text-text-3">{isRestDay ? `${listTotal} min · dzień wolny` : `${listTotal} / ${dailyGoal} min`}</span>
          </div>
          {dayEntries.data ? (
            <EntryList
              entries={dayEntries.data}
              goalById={goals.goalById}
              onChanged={dayEntries.reload}
              highlightId={editId}
              onDeleted={(deletedId) => {
                if (deletedId !== editId) return;
                setSearchParams({}, { replace: true });
                clearForm();
                setSavedMessage('Usunięto edytowany wpis.');
              }}
            />
          ) : (
            <Loading />
          )}
        </aside>
      </div>
    </main>
  );
}
