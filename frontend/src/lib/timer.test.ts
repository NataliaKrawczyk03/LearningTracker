import { describe, expect, it } from 'vitest';
import { elapsedMs, formatClock, minutesForEntry, type TimerState } from './timer';

describe('study timer maths', () => {
  const started = { goal_id: 1, started_on: '2026-11-24' };

  it('adds the running stretch to what was counted before a pause', () => {
    const running: TimerState = { ...started, status: 'running', elapsed_ms: 60_000, running_since: 1_000_000 };
    expect(elapsedMs(running, 1_000_000 + 30_000)).toBe(90_000);
  });

  it('stays still while paused', () => {
    const paused: TimerState = { ...started, status: 'paused', elapsed_ms: 125_000 };
    expect(elapsedMs(paused, 9_999_999)).toBe(125_000);
  });

  it('rounds to whole minutes and caps at the API maximum', () => {
    expect(minutesForEntry(29_000)).toBe(0);
    expect(minutesForEntry(90_000)).toBe(2);
    expect(minutesForEntry(11 * 60 * 60_000)).toBe(600);
  });

  it('formats the clock', () => {
    expect(formatClock(65_000)).toBe('01:05');
    expect(formatClock(3_909_000)).toBe('1:05:09');
  });
});
