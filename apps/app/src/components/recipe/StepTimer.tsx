import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BellRing, Pause, Timer } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

function alarm() {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { vibrate?: (p: number[]) => boolean }) : undefined;
  try { nav?.vibrate?.([300, 150, 300, 150, 300]); } catch { /* unsupported */ }
  try {
    const Ctx = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [0, 0.4, 0.8].forEach((t) => {
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.frequency.value = 880; gain.gain.value = 0.2;
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(ctx.currentTime + t); osc.stop(ctx.currentTime + t + 0.25);
    });
  } catch { /* audio unavailable */ }
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function StepTimer({ minutes }: { minutes: number }) {
  const { t } = useTranslation();
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [left, setLeft] = useState(0);
  const [done, setDone] = useState(false);
  const fired = useRef(false);

  useEffect(() => {
    if (endsAt === null) return;
    const tick = () => {
      const s = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
      setLeft(s);
      if (s === 0 && !fired.current) { fired.current = true; setDone(true); setEndsAt(null); alarm(); }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endsAt]);

  const start = () => { fired.current = false; setDone(false); setEndsAt(Date.now() + minutes * 60_000); };
  const label = endsAt !== null ? t('recipe.timerRunning', { time: mmss(left) }) : done ? t('recipe.timerDone') : t('recipe.startTimer', { count: minutes });
  const running = endsAt !== null;
  return (
    <Button variant={done ? 'destructive' : 'outline'} size="sm" onPress={running ? () => setEndsAt(null) : start}
      className={cn('mt-1.5 self-start', !done && 'border-ring')}>
      <Icon as={running ? Pause : done ? BellRing : Timer} className={done ? undefined : 'text-ring'} />
      <Text className={done ? undefined : 'text-ring'}>{label}</Text>
    </Button>
  );
}
