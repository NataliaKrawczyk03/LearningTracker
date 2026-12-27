import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, toApiError, type ApiError, type Entry, type Goal } from '../api';
import { ErrorBox, GoalChip } from './ui';

interface EntryListProps {
  entries: Entry[];
  goalById: Map<number, Goal>;
  onChanged: () => void;
  editHref?: (entry: Entry) => string;
  highlightId?: number | null;
  onDeleted?: (entryId: number) => void;
}

export function EntryList({ entries, goalById, onChanged, editHref, highlightId, onDeleted }: EntryListProps) {
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  const handleDelete = async (entryId: number) => {
    try {
      await api.deleteEntry(entryId);
      setConfirmingId(null);
      setError(null);
      onDeleted?.(entryId);
      onChanged();
    } catch (caught) {
      setError(toApiError(caught));
    }
  };

  if (entries.length === 0) {
    return <p className="border-t border-line py-4 text-text-2">Brak wpisów tego dnia.</p>;
  }

  return (
    <>
      <ErrorBox error={error} />
      <ul className="entry-list">
        <AnimatePresence initial={true}>
        {entries.map((entry, position) => {
          const goal = goalById.get(entry.goal_id);
          return (
            <motion.li
              key={entry.id}
              className={`entry-row overflow-hidden ${entry.id === highlightId ? 'is-editing' : ''}`}
              aria-current={entry.id === highlightId ? 'true' : undefined}
              layout
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0, transition: { delay: position * 0.05 } }}
              exit={{ opacity: 0, x: 16, height: 0, paddingTop: 0, paddingBottom: 0, transition: { duration: 0.25 } }}
            >
              {goal && <GoalChip goal={goal} />}
              <div className="entry-body flex min-w-0 flex-1 flex-col gap-0.5">
                <strong className="text-[15px]">{goal?.name ?? 'Usunięty cel'}</strong>
                <span className="mono text-[13px] text-text-3">{entry.minutes} min</span>
                {entry.note && <span className="text-[13px] text-text-2">{entry.note}</span>}
              </div>
              {confirmingId === entry.id ? (
                <div className="entry-actions flex gap-1">
                  <button type="button" className="link-btn danger" onClick={() => handleDelete(entry.id)}>Na pewno usuń</button>
                  <button type="button" className="link-btn" onClick={() => setConfirmingId(null)}>Anuluj</button>
                </div>
              ) : (
                <div className="entry-actions flex gap-1">
                  <Link className="link-btn no-underline"
                    to={editHref ? editHref(entry) : `/wpis?edit=${entry.id}`}>Edytuj</Link>
                  <button type="button" className="link-btn danger" onClick={() => setConfirmingId(entry.id)}>Usuń</button>
                </div>
              )}
            </motion.li>
          );
        })}
        </AnimatePresence>
      </ul>
    </>
  );
}
