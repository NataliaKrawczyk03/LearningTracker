import { AnimatePresence, motion } from 'motion/react';
import type { ReactNode } from 'react';
import type { ApiError, Goal, GoalColor } from '../api';
import { APP_NAME, LOGO_URL } from '../config';
import { EASE_OUT, useDuration } from '../lib/animation';
import { progressColor } from '../lib/progressColor';
import { goalColorStyle } from '../lib/styleHelpers';
import { PROGRESS_COLORS } from '../config';

export function GoalChip({ goal, size }: { goal: Pick<Goal, 'code' | 'color'>; size?: 'small' }) {
  return (
    <span className={size === 'small' ? 'chip h-6 w-7 rounded-[7px] text-[10px]' : 'chip'} style={goalColorStyle(goal.color)}>
      {goal.code}
    </span>
  );
}

interface ProgressBarProps {
  value: number;
  max: number;
  color?: GoalColor;
  tone?: 'goal' | 'progress';
  delay?: number;
}

export function ProgressBar({ value, max, color, tone = 'progress', delay = 0.15 }: ProgressBarProps) {
  const rawPercent = max > 0 ? Math.round((value / max) * 100) : 0;
  const percent = Math.min(100, rawPercent);
  const duration = useDuration(0.9);
  const useGoalColor = tone === 'goal' && !PROGRESS_COLORS.goalBarsToo;
  const fillColor = useGoalColor ? undefined : progressColor(rawPercent);
  return (
    <div
      className="bar"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      style={color ? goalColorStyle(color) : undefined}
    >
      <motion.span
        style={fillColor ? { background: fillColor } : undefined}
        initial={{ width: 0 }}
        animate={{ width: `${percent}%` }}
        transition={{ duration, delay: duration ? delay : 0, ease: EASE_OUT }}
      />
    </div>
  );
}

export function ProgressRing({ ratio, label }: { ratio: number; label: string }) {
  const strokeColor = progressColor(ratio * 100);
  const radius = 34;
  const duration = useDuration(1.1);
  const clamped = Math.min(Math.max(ratio, 0), 1);
  return (
    <svg width="88" height="88" viewBox="0 0 88 88" role="img" aria-label={label}>
      <circle cx="44" cy="44" r={radius} fill="none" stroke="var(--surface-2)" strokeWidth="10" />
      <motion.circle
        cx="44" cy="44" r={radius} fill="none" stroke={strokeColor} strokeWidth="10" strokeLinecap="round"
        transform="rotate(-90 44 44)"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: clamped, opacity: clamped > 0 ? 1 : 0 }}
        transition={{ duration, delay: duration ? 0.2 : 0, ease: EASE_OUT }}
      />
    </svg>
  );
}

export function Brand({ size }: { size: number }) {
  return (
    <>
      <img className="shrink-0 object-contain" src={LOGO_URL} alt="" width={size} height={size} />
      <span className="display" style={{ fontSize: Math.round(size * 0.78) }}>{APP_NAME}</span>
    </>
  );
}

export function ErrorBox({ error }: { error: ApiError | null }) {
  return (
    <AnimatePresence>
      {error && (
        <motion.div
          key={`${error.status}-${error.message}`}
          className="error-box"
          role="alert"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0, x: [0, -6, 6, -3, 3, 0] }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.4 }}
        >
          {error.status > 0 && <span className="code">{error.status}</span>}
          <span>{error.message}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function FieldError({ error, field }: { error: ApiError | null; field: string }) {
  const message = error?.fieldErrors[field];
  return (
    <AnimatePresence>
      {message && (
        <motion.p key={message} className="error" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
          {message}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

export function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12l5 5L20 7" />
    </svg>
  );
}

export function StarIcon({ label }: { label: string }) {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="var(--star)" role="img" aria-label={label}>
      <path d="M12 2l3 7 7 .6-5.3 4.7 1.6 7.2L12 17.8 5.7 21.5l1.6-7.2L2 9.6 9 9z" />
    </svg>
  );
}

export function Loading({ children }: { children?: ReactNode }) {
  return <p className="py-6 text-text-2">{children ?? 'Ładowanie…'}</p>;
}
