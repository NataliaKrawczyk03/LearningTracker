import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, formatMinutes, formatWeekRange, startOfWeek, weekdayShort } from './dates';

describe('dates', () => {
  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('finds the Monday of a week', () => {
    expect(startOfWeek('2026-11-07')).toBe('2026-11-02'); // Saturday
    expect(startOfWeek('2026-11-08')).toBe('2026-11-02'); // Sunday belongs to the same week
    expect(startOfWeek('2026-11-02')).toBe('2026-11-02'); // Monday itself
  });

  it('lists every day in a range', () => {
    expect(daysBetween('2026-10-30', '2026-11-02')).toEqual(['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02']);
  });

  it('formats minutes and weekdays in Polish', () => {
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(120)).toBe('2 h');
    expect(formatMinutes(150)).toBe('2 h 30 min');
    expect(weekdayShort('2026-11-07')).toBe('sb');
  });

  it('formats week ranges', () => {
    expect(formatWeekRange('2026-11-02', '2026-11-08')).toBe('2–8 listopada 2026');
    expect(formatWeekRange('2026-10-26', '2026-11-01')).toBe('26 paź – 1 lis 2026');
  });
});
