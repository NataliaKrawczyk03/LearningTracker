import { PROGRESS_COLORS } from '../config';

export function progressColor(percent: number): string {
  let color: string = PROGRESS_COLORS.steps[0]?.color ?? 'var(--ui)';
  for (const step of PROGRESS_COLORS.steps) {
    if (percent >= step.fromPercent) color = step.color;
  }
  return color;
}
