import { useSyncExternalStore } from 'react';
import type { IsoDate } from '../api';
import { LIMITS } from '../config';
import { todayIso } from './dates';

export type TimerState =
  | { status: 'idle' }
  | { status: 'running'; goal_id: number; started_on: IsoDate; elapsed_ms: number; running_since: number }
  | { status: 'paused'; goal_id: number; started_on: IsoDate; elapsed_ms: number }
  | { status: 'finished'; goal_id: number; started_on: IsoDate; elapsed_ms: number };

const STORAGE_KEY = 'learning-tracker.timer';
const IDLE: TimerState = { status: 'idle' };

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedState: TimerState = IDLE;

function readState(): TimerState {
  let raw: string | null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return cachedState;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedState = raw ? (JSON.parse(raw) as TimerState) : IDLE;
    } catch {
      cachedState = IDLE;
    }
  }
  return cachedState;
}

function writeState(next: TimerState) {
  cachedState = next;
  cachedRaw = next.status === 'idle' ? null : JSON.stringify(next);
  try {
    if (cachedRaw) localStorage.setItem(STORAGE_KEY, cachedRaw);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore: the timer still works for this tab
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function useTimer(): TimerState {
  return useSyncExternalStore(subscribe, readState, () => IDLE);
}

export function elapsedMs(state: TimerState, now: number): number {
  if (state.status === 'idle') return 0;
  if (state.status === 'running') return state.elapsed_ms + Math.max(0, now - state.running_since);
  return state.elapsed_ms;
}

export function minutesForEntry(milliseconds: number): number {
  return Math.min(LIMITS.maxMinutes, Math.round(milliseconds / 60000));
}

export function formatClock(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const twoDigits = (value: number) => String(value).padStart(2, '0');
  return hours > 0 ? `${hours}:${twoDigits(minutes)}:${twoDigits(seconds)}` : `${twoDigits(minutes)}:${twoDigits(seconds)}`;
}

export function startTimer(goalId: number) {
  writeState({ status: 'running', goal_id: goalId, started_on: todayIso(), elapsed_ms: 0, running_since: Date.now() });
}

export function pauseTimer() {
  const state = readState();
  if (state.status !== 'running') return;
  writeState({ status: 'paused', goal_id: state.goal_id, started_on: state.started_on, elapsed_ms: elapsedMs(state, Date.now()) });
}

export function resumeTimer() {
  const state = readState();
  if (state.status !== 'paused') return;
  writeState({ ...state, status: 'running', running_since: Date.now() });
}

export function finishTimer() {
  const state = readState();
  if (state.status !== 'running' && state.status !== 'paused') return;
  writeState({ status: 'finished', goal_id: state.goal_id, started_on: state.started_on, elapsed_ms: elapsedMs(state, Date.now()) });
}

export function changeTimerGoal(goalId: number) {
  const state = readState();
  if (state.status === 'idle') return;
  writeState({ ...state, goal_id: goalId });
}

export function resetTimer() {
  writeState(IDLE);
}
