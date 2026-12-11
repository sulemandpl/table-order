// U6 (US5.2 to US5.4; BR13.1 to BR13.4, BR13.7): the hook U5's Menu calls once with the menu it holds. It answers the
// running special as the card and the "★ Special" pill show it, or null, ticking each second and following
// special.portions_changed and special.ended through the shell's live stream. U5's Menu reads the menu again on
// special.launched, special.ended and every reconnect, so a new or missed special arrives through `menu`.
// It also records the menu for the Place-order allergy check and the Cart's ended-special lines (menuMemory).
import { useEffect, useMemo, useState } from 'react';
import { useShellEvents } from '../shell/ShellContext.tsx';
import { indexItems, type Menu } from '../screens/diner/parts/menuView.ts';
import { rememberMenu } from './menuMemory.ts';
import { applyPortions, runningSpecial, specialView, type RunningSpecialView } from './specialView.ts';

export function useRunningSpecial(menu: Menu | null): RunningSpecialView | null {
  const [now, setNow] = useState(() => Date.now());
  const [portions, setPortions] = useState<{ runId: string; left: number } | null>(null);
  const [ended, setEnded] = useState<string | null>(null);

  useEffect(() => {
    rememberMenu(menu ? indexItems(menu) : null);
    // a fresh menu carries the current portions, so an earlier event no longer applies
    setPortions(null);
  }, [menu]);

  useShellEvents((message) => {
    if (!('data' in message)) return;
    if (message.type === 'special.portions_changed') {
      const { runId, left } = message.data as { runId?: unknown; left?: unknown };
      if (typeof runId === 'string' && typeof left === 'number') setPortions({ runId, left });
    } else if (message.type === 'special.ended') {
      const { runId } = message.data as { runId?: unknown };
      if (typeof runId === 'string') setEnded(runId);
    }
  });

  const info = useMemo(() => {
    const found = runningSpecial(menu, now);
    if (!found || found.runId === ended) return null;
    return portions ? applyPortions(found, portions) : found;
  }, [menu, now, ended, portions]);

  const running = info !== null;
  useEffect(() => {
    if (!running) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);

  return specialView(info, now);
}
