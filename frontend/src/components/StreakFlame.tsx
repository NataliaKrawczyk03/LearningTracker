import { motion, useReducedMotion } from 'motion/react';
import { FIRE } from '../fireConfig';
import { fireHeightPercent, isOnFire } from '../lib/fire';

const VIEW_WIDTH = 100;
const VIEW_HEIGHT = 50;
const SHAPE_VARIANTS = 4;
const GOLDEN_RATIO_FRACTION = 0.618034;

type Point = [number, number];

interface Flame {
  center: number;
  halfWidth: number;
  height: number;
  lean: number;
  seed: number;
}

function noise(...parts: number[]): number {
  const value = Math.sin(parts.reduce((sum, part, index) => sum + part * (12.9898 + index * 78.233), 0)) * 43758.5453;
  return (value - Math.floor(value)) * 2 - 1;
}

function makeRow(count: number, rowSeed: number, heightScale: number): Flame[] {
  const spacing = VIEW_WIDTH / count;
  return Array.from({ length: count }, (_unused, flameIndex) => {
    const seed = rowSeed * 100 + flameIndex;
    return {
      center: (flameIndex + 0.5) * spacing + noise(seed, 1) * spacing * 0.2,
      halfWidth: spacing * (0.7 + 0.15 * noise(seed, 2)),
      height: (0.72 + 0.28 * noise(seed, 3)) * heightScale,
      lean: noise(seed, 4) * spacing * 0.45,
      seed,
    };
  });
}

function flameFacets(flame: Flame, variant: number): [Point[], Point[]] {
  const { center, halfWidth, height, lean, seed } = flame;
  const { jaggedness, sharpness, movement } = FIRE.flames;
  const base = VIEW_HEIGHT;
  const rise = height * VIEW_HEIGHT;
  const wobble = (pointIndex: number, scale: number) =>
    variant === 0 ? 0 : noise(seed, pointIndex, variant) * scale * movement;
  const jag = (pointIndex: number) => noise(seed, pointIndex, 99) * halfWidth * 0.35 * jaggedness;
  const neck = halfWidth * (0.42 - 0.3 * sharpness);

  const tip: Point = [center + lean + wobble(0, halfWidth * 0.35), base - rise + wobble(1, rise * 0.12)];
  const left: Point[] = [
    [center - halfWidth, base],
    [center - halfWidth * 1.05 + jag(2) + wobble(2, halfWidth * 0.12), base - rise * 0.32],
    [center - halfWidth * 0.62 + lean * 0.25 + jag(3) + wobble(3, halfWidth * 0.15), base - rise * 0.55],
    [center - neck + lean * 0.65 + wobble(4, halfWidth * 0.18), base - rise * 0.78 + wobble(5, rise * 0.05)],
  ];
  const right: Point[] = [
    [center + neck * 0.8 + lean * 0.6 + wobble(6, halfWidth * 0.18), base - rise * 0.7 + wobble(7, rise * 0.05)],
    [center + halfWidth * 0.66 + lean * 0.2 + jag(8) + wobble(8, halfWidth * 0.15), base - rise * 0.48],
    [center + halfWidth * 1.05 + jag(9) + wobble(9, halfWidth * 0.12), base - rise * 0.26],
    [center + halfWidth, base],
  ];
  const spine: Point = [center + lean * 0.15, base];
  return [
    [spine, ...left, tip],
    [spine, tip, ...right],
  ];
}

const toPath = (points: Point[]) =>
  `M ${points.map(([pointX, pointY]) => `${pointX.toFixed(2)} ${pointY.toFixed(2)}`).join(' L ')} Z`;

function steppedEase(segmentSeconds: number) {
  const steps = Math.max(1, Math.round(FIRE.flames.framesPerSecond * segmentSeconds));
  return (progress: number) => Math.round(progress * steps) / steps;
}

interface FlameRowProps {
  flames: Flame[];
  opacity: number;
  lightColor: string;
  darkColor: string;
  baseHeight: number;
  timeScale: number;
}

function FlameRow({ flames, opacity, lightColor, darkColor, baseHeight, timeScale }: FlameRowProps) {
  const stayStill = useReducedMotion();
  return (
    <svg viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`} preserveAspectRatio="none" width="100%" height="100%"
      style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity }}>
      {baseHeight > 0 && (
        <rect x="-5" y={VIEW_HEIGHT - baseHeight} width={VIEW_WIDTH + 10} height={baseHeight + 1} style={{ fill: darkColor }} />
      )}
      {flames.map((flame, flameIndex) => {
        const spread = (flame.seed * GOLDEN_RATIO_FRACTION) % 1;
        const duration = FIRE.flames.shapeChangeSeconds * timeScale * (0.75 + spread * 0.6) * SHAPE_VARIANTS;
        const variants = Array.from({ length: SHAPE_VARIANTS }, (_unused, variant) => flameFacets(flame, variant));
        const order = [...variants, variants[0]!];
        const transition = {
          duration,
          delay: -spread * duration,
          repeat: Infinity,
          ease: FIRE.flames.framesPerSecond > 0 ? steppedEase(duration / SHAPE_VARIANTS) : ('easeInOut' as const),
        };
        return (
          <g key={flameIndex}>
            <motion.path
              d={toPath(variants[0]![0])}
              style={{ fill: lightColor }}
              animate={stayStill ? undefined : { d: order.map(([leftFacet]) => toPath(leftFacet)) }}
              transition={transition}
            />
            <motion.path
              d={toPath(variants[0]![1])}
              style={{ fill: darkColor }}
              animate={stayStill ? undefined : { d: order.map(([, rightFacet]) => toPath(rightFacet)) }}
              transition={transition}
            />
          </g>
        );
      })}
    </svg>
  );
}

function Embers({ startFromBottom }: { startFromBottom: boolean }) {
  const { count, riseSeconds, risePixels, size } = FIRE.embers;
  const [smallest, largest] = size;
  return (
    <>
      {Array.from({ length: count }, (_unused, emberIndex) => {
        const spread = ((emberIndex + 1) * GOLDEN_RATIO_FRACTION) % 1;
        const emberSize = Math.round(smallest + spread * (largest - smallest));
        const duration = riseSeconds * (0.7 + spread * 0.6);
        const drift = noise(emberIndex, 7) * 14;
        return (
          <motion.span
            key={emberIndex}
            style={{
              position: 'absolute', left: `${Math.round(((emberIndex * 0.3819 + 0.1) % 1) * 100)}%`,
              bottom: startFromBottom ? '4%' : '40%',
              width: emberSize, height: emberSize, background: 'var(--flame-ember)',
            }}
            animate={{
              y: [0, -risePixels * (0.7 + spread * 0.5)], x: [0, drift], opacity: [0, 1, 0], scale: [1, 0.4],
              rotate: [0, noise(emberIndex, 3) * 180],
            }}
            transition={{ duration, delay: spread * duration, repeat: Infinity, ease: 'easeOut' }}
          />
        );
      })}
    </>
  );
}

export function StreakFlame({ days }: { days: number }) {
  if (!isOnFire(days)) return null;
  const showFlames = FIRE.mode !== 'embers';
  const showEmbers = FIRE.mode !== 'flames';
  const frontCount = Math.max(2, Math.round(FIRE.flames.count));

  return (
    <motion.div
      className="streak-flames"
      aria-hidden="true"
      style={{ height: `${fireHeightPercent(days)}%` }}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.9, delay: 0.4, ease: 'easeOut' }}
    >
      {showFlames && (
        <>
          <FlameRow flames={makeRow(frontCount + 1, 1, 1)} opacity={FIRE.flames.backRowOpacity}
            lightColor="var(--flame-light)" darkColor="var(--flame-dark)" baseHeight={6} timeScale={1.3} />
          <FlameRow flames={makeRow(frontCount, 2, 0.75)} opacity={1}
            lightColor="var(--flame-light)" darkColor="var(--flame-dark)" baseHeight={8} timeScale={1} />
          {FIRE.flames.coreOpacity > 0 && (
            <FlameRow flames={makeRow(frontCount + 2, 3, 0.36)} opacity={FIRE.flames.coreOpacity}
              lightColor="var(--flame-ember)" darkColor="var(--flame-light)" baseHeight={0} timeScale={0.8} />
          )}
        </>
      )}
      {showEmbers && <Embers startFromBottom={!showFlames} />}
    </motion.div>
  );
}
