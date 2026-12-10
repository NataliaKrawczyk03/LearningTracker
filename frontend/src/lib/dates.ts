import type { IsoDate } from '../api/types';

// All dates are handled as local calendar days ("2026-11-07"), never as
// timestamps, so time zones can't shift an entry to the wrong day.

export function toIsoDate(date: Date): IsoDate {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function fromIsoDate(isoDate: IsoDate): Date {
  const [year = 1970, month = 1, day = 1] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function todayIso(): IsoDate {
  return toIsoDate(new Date());
}

export function addDays(isoDate: IsoDate, dayCount: number): IsoDate {
  const date = fromIsoDate(isoDate);
  date.setDate(date.getDate() + dayCount);
  return toIsoDate(date);
}

/** Monday of the week that contains the date. */
export function startOfWeek(isoDate: IsoDate): IsoDate {
  const weekdayFromMonday = (fromIsoDate(isoDate).getDay() + 6) % 7;
  return addDays(isoDate, -weekdayFromMonday);
}

export function daysBetween(fromDate: IsoDate, toDate: IsoDate): IsoDate[] {
  const days: IsoDate[] = [];
  for (let current = fromDate; current <= toDate; current = addDays(current, 1)) {
    days.push(current);
  }
  return days;
}

const WEEKDAY_SHORT = ['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'sb'];
const MONTH_SHORT = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
const MONTH_GENITIVE = [
  'stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca',
  'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia',
];
const MONTH_NOMINATIVE = [
  'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec',
  'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień',
];

/** 0 = Monday … 6 = Sunday, like Python's date.weekday() */
export const weekdayIndex = (isoDate: IsoDate) => (fromIsoDate(isoDate).getDay() + 6) % 7;

/** Monday-first short names, indexed by weekdayIndex */
export const WEEKDAYS_FROM_MONDAY = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd'] as const;

export const weekdayShort = (isoDate: IsoDate) => WEEKDAY_SHORT[fromIsoDate(isoDate).getDay()] ?? '';
export const monthShort = (isoDate: IsoDate) => MONTH_SHORT[fromIsoDate(isoDate).getMonth()] ?? '';
export const dayOfMonth = (isoDate: IsoDate) => fromIsoDate(isoDate).getDate();

/** "7 listopada 2026" */
export function formatLongDate(isoDate: IsoDate): string {
  const date = fromIsoDate(isoDate);
  return `${date.getDate()} ${MONTH_GENITIVE[date.getMonth()]} ${date.getFullYear()}`;
}

/** "sobota, 7 listopada 2026" */
export function formatDayHeading(isoDate: IsoDate): string {
  const weekday = new Intl.DateTimeFormat('pl-PL', { weekday: 'long' }).format(fromIsoDate(isoDate));
  return `${weekday}, ${formatLongDate(isoDate)}`;
}

/** "Listopad 2026" */
export function formatMonthTitle(year: number, monthIndex: number): string {
  return `${MONTH_NOMINATIVE[monthIndex]} ${year}`;
}

/** "2–8 listopada 2026" or "26 paź – 1 lis 2026" */
export function formatWeekRange(start: IsoDate, end: IsoDate): string {
  const startDate = fromIsoDate(start);
  const endDate = fromIsoDate(end);
  if (startDate.getMonth() === endDate.getMonth()) {
    return `${startDate.getDate()}–${formatLongDate(end)}`;
  }
  return `${startDate.getDate()} ${monthShort(start)} – ${endDate.getDate()} ${monthShort(end)} ${endDate.getFullYear()}`;
}

/** 150 → "2 h 30 min", 45 → "45 min" */
export function formatMinutes(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

/** 150 → "2h 30m" (compact, for calendar cells) */
export function formatMinutesCompact(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}
