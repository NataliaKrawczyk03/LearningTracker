export type FireMode = 'flames' | 'embers' | 'both';

export interface FirePalette {
  /** card background (any CSS background: color or gradient) */
  card: string;
  /** text and the 7 day-squares on the card */
  text: string;
  /** card border */
  border: string;
  /** glow around the card (CSS box-shadow), 'none' = no glow */
  glow: string;
  /** shadow behind the text, so it stays readable over the flames ('none' = off) */
  textShadow: string;
  /** lit side of each low-poly flame */
  facetLight: string;
  /** shaded side of each flame */
  facetDark: string;
  /** square sparks, and the lit side of the small "core" flames at the bottom */
  ember: string;
}

/**
 * Ready-made looks. Pick one with FIRE.palette below, or add your own.
 * Colors use oklch(lightness chroma hue / opacity): lightness 0–1, chroma 0–0.37 (how colorful),
 * hue 0–360 (30 = red, 60 = orange, 85 = yellow, 160 = green, 250 = blue, 300 = purple).
 */
export const FIRE_PALETTES = {
  /** Dark warm card, orange low-poly flames, gold sparks. Stands out from the green accent. */
  amber: {
    card: 'linear-gradient(180deg, oklch(0.2 0.02 50), oklch(0.24 0.04 45))',
    text: 'oklch(0.97 0.02 80)',
    border: 'oklch(0.55 0.12 55 / 0.5)',
    glow: 'none',
    textShadow: '0 1px 4px rgba(0, 0, 0, 0.5)',
    facetLight: 'oklch(0.56 0.15 55)',
    facetDark: 'oklch(0.42 0.13 42)',
    ember: 'oklch(0.82 0.15 80)',
  },
  /** Like amber, but cooler: blue-violet "gas flame". */
  plasma: {
    card: 'linear-gradient(180deg, oklch(0.19 0.03 280), oklch(0.23 0.05 285))',
    text: 'oklch(0.97 0.02 280)',
    border: 'oklch(0.55 0.13 285 / 0.5)',
    glow: 'none',
    textShadow: '0 1px 4px rgba(0, 0, 0, 0.5)',
    facetLight: 'oklch(0.55 0.15 268)',
    facetDark: 'oklch(0.4 0.14 288)',
    ember: 'oklch(0.86 0.09 230)',
  },
  /** The app's normal dark card with quiet flames in the accent color. */
  ghost: {
    card: 'var(--surface)',
    text: 'var(--text)',
    border: 'oklch(from var(--ui) l c h / 0.45)',
    glow: 'none',
    textShadow: 'none',
    facetLight: 'oklch(from var(--ui) 0.34 0.06 h)',
    facetDark: 'oklch(from var(--ui) 0.27 0.04 h)',
    ember: 'var(--ui)',
  },
  /** Accent-colored card with darker accent flames (the first version). */
  accent: {
    card: 'var(--ui)',
    text: 'oklch(from var(--ui) 0.2 0.04 h)',
    border: 'transparent',
    glow: 'none',
    textShadow: 'none',
    facetLight: 'oklch(from var(--ui) calc(l - 0.07) c h)',
    facetDark: 'oklch(from var(--ui) calc(l - 0.14) c h)',
    ember: 'oklch(from var(--ui) 0.97 0.04 h)',
  },
} satisfies Record<string, FirePalette>;

export interface FireConfig {
  /** From how many days in a row the fire shows. Infinity = never. */
  minDays: number;
  /** 'flames' = only flames, 'embers' = only floating squares, 'both' */
  mode: FireMode;
  palette: keyof typeof FIRE_PALETTES;
  /** How much of the card's height the flames fill, by streak length (the highest reached wins). */
  heightByStreak: { days: number; percent: number }[];
  flames: {
    /** flames in the front row (the back row gets one more); fewer = wider flames */
    count: number;
    /** 0 = smooth-ish outline, 1 = very spiky, broken outline */
    jaggedness: number;
    /** 0 = blunt tips, 1 = needle tips */
    sharpness: number;
    /** how see-through the back row is (0–1); the front row is solid */
    backRowOpacity: number;
    /** small bright flames at the very bottom; 0 = off */
    coreOpacity: number;
    /**
     * Seconds for one flame to change shape. Every flame gets a slightly different
     * time, so the whole fire never visibly repeats. Higher = calmer.
     */
    shapeChangeSeconds: number;
    /** how much the corners move when a flame changes shape: 0 = still, 1 = normal, 2 = wild */
    movement: number;
    /**
     * 0 = smooth movement. Any other number = choppy, stop-motion style at that many
     * frames per second (e.g. 8) — fits the low-poly look.
     */
    framesPerSecond: number;
  };
  embers: {
    count: number;
    /** average seconds for one square to rise and fade (each one varies a bit) */
    riseSeconds: number;
    /** how far a square flies up, in pixels */
    risePixels: number;
    /** smallest and largest square, in pixels */
    size: [number, number];
  };
}

export const FIRE: FireConfig = {
  minDays: 7,
  mode: 'embers',
  palette: 'amber',
  heightByStreak: [
    { days: 7, percent: 50 },
    { days: 14, percent: 62 },
    { days: 30, percent: 75 },
  ],
  flames: {
    count: 6,
    jaggedness: 0.6,
    sharpness: 0.8,
    backRowOpacity: 0.5,
    coreOpacity: 0.7,
    shapeChangeSeconds: 2.2,
    movement: 0.8,
    framesPerSecond: 0,
  },
  embers: {
    count: 7,
    riseSeconds: 3,
    risePixels: 70,
    size: [3, 6],
  },
};
