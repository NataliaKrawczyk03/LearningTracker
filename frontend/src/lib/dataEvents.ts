import { useEffect, useEffectEvent } from 'react';

const bus = new EventTarget();
const ENTRIES_CHANGED = 'entries-changed';

export function notifyEntriesChanged() {
  bus.dispatchEvent(new Event(ENTRIES_CHANGED));
}

export function useOnEntriesChanged(onChange: () => void) {
  const handleChange = useEffectEvent(onChange);
  useEffect(() => {
    const listener = () => handleChange();
    bus.addEventListener(ENTRIES_CHANGED, listener);
    return () => bus.removeEventListener(ENTRIES_CHANGED, listener);
  }, []);
}
