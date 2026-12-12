export const APP_NAME = 'LearningTracker';

export const LOGO_URL = `${import.meta.env.BASE_URL}logo.png`;

export const API_MODE: 'mock' | 'real' =
  import.meta.env.VITE_API_MODE === 'real' ? 'real' : 'mock';

export const API_URL: string = import.meta.env.VITE_API_URL ?? '';

export const PROGRESS_COLORS = {
  steps: [
    { fromPercent: 0, color: 'var(--progress-low)' },
    { fromPercent: 40, color: 'var(--progress-mid)' },
    { fromPercent: 80, color: 'var(--progress-done)' },
  ],
  goalBarsToo: false,
} as const;

export const LIMITS = {
  minMinutes: 1,
  maxMinutes: 600,
  maxNoteLength: 500,
  maxCodeLength: 3,
} as const;
