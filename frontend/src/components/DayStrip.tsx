import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { addDays, dayOfMonth, monthShort, todayIso, weekdayShort } from '../lib/dates';
import { useOnEntriesChanged } from '../lib/dataEvents';
import { progressColor } from '../lib/progressColor';
import { useLoad } from '../lib/useLoad';
import { EASE_OUT, useDuration } from '../lib/animation';

const DAYS_BACK = 13;
const DAYS_AHEAD = 28;
const CELL_WIDTH = 64;
const HISTORY_SHOWN = 6;

export function DayStrip() {
  const today = todayIso();
  const firstDay = addDays(today, -DAYS_BACK);
  const lastDay = addDays(today, DAYS_AHEAD);
  const days = useLoad(() => api.getDaysSummary(firstDay, lastDay), [firstDay, lastDay]);
  const scrollerRef = useRef<HTMLDivElement>(null);
  useOnEntriesChanged(days.reload);
  const growDuration = useDuration(0.6);

  const scrollToToday = (behavior: ScrollBehavior) => {
    scrollerRef.current?.scrollTo({ left: (DAYS_BACK - HISTORY_SHOWN) * CELL_WIDTH, behavior });
  };
  const scrollByWeek = (direction: 1 | -1) => {
    scrollerRef.current?.scrollBy({ left: direction * 7 * CELL_WIDTH, behavior: 'smooth' });
  };

  const hasData = Boolean(days.data);
  useEffect(() => {
    if (hasData) scrollToToday('auto');
  }, [hasData]);

  return (
    <section className="card px-3 pt-3 pb-2" aria-label="Dni: dwa tygodnie wstecz i cztery naprzód">
      <div className="flex items-center justify-between gap-3 px-1 pb-2.5">
        <span className="text-sm font-semibold text-text-2">Dni</span>
        <div className="flex gap-1.5">
          <button type="button" className="toggle" aria-label="Tydzień wstecz" onClick={() => scrollByWeek(-1)}>‹</button>
          <button type="button" className="toggle font-body" onClick={() => scrollToToday('smooth')}>Dziś</button>
          <button type="button" className="toggle" aria-label="Tydzień naprzód" onClick={() => scrollByWeek(1)}>›</button>
        </div>
      </div>

      <div className="relative snap-x snap-proximity overflow-x-auto pb-2 [scrollbar-color:var(--line)_transparent] [scrollbar-width:thin]" ref={scrollerRef}>
        <div className="grid w-max auto-cols-[56px] grid-flow-col gap-2">
          {(days.data ?? []).map((day, position) => {
            const isToday = day.date === today;
            const isFuture = day.date > today;
            const percent = day.goal_minutes > 0 ? (day.total_minutes / day.goal_minutes) * 100 : day.total_minutes > 0 ? 100 : 0;
            const fill = Math.min(100, Math.round(percent));
            const showMonth = position === 0 || dayOfMonth(day.date) === 1;
            const isRest = day.is_rest_day && day.total_minutes === 0;
            const content = (
              <>
                <span className="mono h-4 text-[13px] leading-4 font-extrabold text-ui uppercase">{showMonth ? monthShort(day.date) : ''}</span>
                <span className="mono text-[11px] text-text-3 uppercase">{weekdayShort(day.date)}</span>
                <span className="mono text-[15px]">{dayOfMonth(day.date)}</span>
                {isRest ? <span className="rest-tag grid h-7 place-items-center">wolne</span> : (
                <span className={`flex h-7 w-2 items-end overflow-hidden rounded-full ${isFuture ? '' : 'bg-surface-2'}`}>
                  <motion.span
                    className="block w-full rounded-full"
                    style={{ background: progressColor(percent) }}
                    initial={{ height: 0 }}
                    animate={{ height: `${fill}%` }}
                    transition={{ duration: growDuration, delay: growDuration ? 0.3 + position * 0.03 : 0, ease: EASE_OUT }}
                  />
                </span>
                )}
              </>
            );
            const className = `strip-cell${isToday ? ' is-today' : ''}${isFuture ? ' is-future' : ''}${isRest ? ' is-rest' : ''}`;

            return isFuture ? (
              <div key={day.date} className={className} title={isRest ? 'Dzień wolny' : 'Jeszcze przed tobą'}>{content}</div>
            ) : (
              <Link
                key={day.date}
                to={`/kalendarz?date=${day.date}`}
                className={className}
                title={isRest ? `Dzień wolny · ${day.total_minutes} min` : `${day.total_minutes} z ${day.goal_minutes} min`}
                aria-current={isToday ? 'date' : undefined}
              >
                {content}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
