import type { CSSProperties } from 'react';
import type { ApiError, GoalColor } from '../api';

export const goalColorStyle = (color: GoalColor) =>
  ({ '--goal': `var(--goal-${color})` }) as CSSProperties;

export const invalidClass = (error: ApiError | null, field: string, baseClass = 'input') =>
  error?.fieldErrors[field] ? `${baseClass} is-invalid` : baseClass;
