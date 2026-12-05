import { useEffect, useState } from 'react';

/**
 * Tick only while a timer is running. The tick is used for rendering;
 * countdown values are always derived from a wall-clock target.
 */
export function useNow(active, intervalMs = 250) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return undefined;
    setNow(Date.now());
    const tick = () => setNow(Date.now());
    const id = window.setInterval(tick, intervalMs);
    const sync = () => setNow(Date.now());
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('focus', sync);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('focus', sync);
    };
  }, [active, intervalMs]);

  return now;
}
