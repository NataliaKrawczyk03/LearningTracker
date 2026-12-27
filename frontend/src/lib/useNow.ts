import { useEffect, useState } from 'react';

export function useNow(active: boolean, intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const firstTick = window.setTimeout(tick, 0);
    const intervalId = window.setInterval(tick, intervalMs);
    return () => {
      window.clearTimeout(firstTick);
      window.clearInterval(intervalId);
    };
  }, [active, intervalMs]);
  return now;
}
