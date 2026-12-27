import type { CSSProperties } from 'react';
import { FIRE, FIRE_PALETTES } from '../fireConfig';

export const isOnFire = (streakDays: number) => streakDays >= FIRE.minDays;

export function fireCardStyle(): CSSProperties {
  const palette = FIRE_PALETTES[FIRE.palette];
  return {
    background: palette.card,
    color: palette.text,
    borderColor: palette.border,
    boxShadow: palette.glow,
    '--on-ui': palette.text,
    '--fire-text-shadow': palette.textShadow,
    '--flame-light': palette.facetLight,
    '--flame-dark': palette.facetDark,
    '--flame-ember': palette.ember,
  } as CSSProperties;
}

export function fireHeightPercent(streakDays: number): number {
  const reached = FIRE.heightByStreak.filter((step) => streakDays >= step.days);
  return reached.at(-1)?.percent ?? FIRE.heightByStreak[0]?.percent ?? 40;
}
