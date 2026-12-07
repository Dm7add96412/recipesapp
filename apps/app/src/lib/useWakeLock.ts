import { useEffect } from 'react';

interface WakeLockSentinelLike { release(): Promise<void> }
interface WakeLockNavigator { wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> } }

/** Keeps the screen awake while `active` (Screen Wake Lock API); a no-op where unsupported. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    const nav = (typeof navigator !== 'undefined' ? navigator : undefined) as WakeLockNavigator | undefined;
    if (!active || !nav?.wakeLock || typeof document === 'undefined') return;
    let sentinel: WakeLockSentinelLike | null = null;
    let disposed = false;
    const acquire = async () => {
      try {
        const s = await nav.wakeLock!.request('screen');
        if (disposed) void s.release(); else sentinel = s;
      } catch { /* denied, e.g. low battery */ }
    };
    const onVisible = () => { if (document.visibilityState === 'visible') void acquire(); };
    void acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisible);
      void sentinel?.release().catch(() => {});
    };
  }, [active]);
}
