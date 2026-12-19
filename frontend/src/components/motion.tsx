import { animate, motion, useMotionValue, useTransform, type Variants } from 'motion/react';
import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { EASE_OUT, fadeUp, useDuration } from '../lib/animation';

interface StaggerProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  interval?: number;
  delay?: number;
  as?: 'div' | 'section' | 'ul';
  'aria-label'?: string;
}

export function Stagger({ children, className, style, interval = 0.06, delay = 0, as = 'div', ...rest }: StaggerProps) {
  const variants: Variants = {
    hidden: {},
    shown: { transition: { staggerChildren: interval, delayChildren: delay } },
  };
  const Component = motion[as];
  return (
    <Component className={className} style={style} variants={variants} initial="hidden" animate="shown" {...rest}>
      {children}
    </Component>
  );
}

export function StaggerItem({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <motion.div className={className} style={style} variants={fadeUp}>
      {children}
    </motion.div>
  );
}

export function CountUp({ value, suffix = '' }: { value: number; suffix?: string }) {
  const count = useMotionValue(0);
  const text = useTransform(count, (latest) => `${Math.round(latest)}${suffix}`);
  const duration = useDuration(1.1);

  useEffect(() => {
    const controls = animate(count, value, { duration, ease: EASE_OUT });
    return () => controls.stop();
  }, [count, value, duration]);

  return <motion.span>{text}</motion.span>;
}
