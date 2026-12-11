// U6 (US5.2 to US5.4, staff side of US5.1; BR13.1 to BR13.4, BR15.5): the running special as the Menu's card and
// the Specials screen show it. Plain functions with the clock passed in, so tests use fixed numbers.
import type { Menu, MenuItem } from '../screens/diner/parts/menuView.ts';

/** The running special as one phone shows it (entities: SpecialCardView). */
export interface RunningSpecialInfo {
  item: MenuItem;
  runId: string;
  endsAt: string;
  left: number;
}

export interface RunningSpecialView extends RunningSpecialInfo {
  remainingSeconds: number;
  /** "24:12", or "1:00:00" from an hour */
  countdownText: string;
  /** "24 minutes left", for screen readers (changes once a minute) */
  countdownLabel: string;
  /** "🍽 7 left" */
  leftText: string;
}

/** BR13.2: whole seconds from the phone's clock to endsAt, never below 0. */
/**
 * BR13.6: the highlighted pill when the "★ Special" pill is added in front (index + 1) or taken away (index − 1),
 * so the same category stays highlighted. A highlighted "★ Special" pill that goes away hands over to the first
 * category (0).
 */
export function shiftForSpecialPill(index: number, hadSpecial: boolean, hasSpecial: boolean): number {
  if (hadSpecial === hasSpecial) return index;
  return hasSpecial ? index + 1 : Math.max(0, index - 1);
}

export function remainingSeconds(endsAt: string, nowMs: number): number {
  const endsMs = Date.parse(endsAt);
  if (Number.isNaN(endsMs)) return 0;
  return Math.max(0, Math.ceil((endsMs - nowMs) / 1000));
}

/**
 * BR13.1, BR13.4: the dish whose special is set, with portions left and its end still ahead of the phone's clock,
 * or null. Only one special runs at a time (FR7.5); the first found is the one.
 */
export function runningSpecial(menu: Menu | null, nowMs: number): RunningSpecialInfo | null {
  if (!menu) return null;
  for (const category of menu.categories) {
    for (const item of category.items) {
      const special = item.special;
      if (!special) continue;
      if (special.left > 0 && remainingSeconds(special.endsAt, nowMs) > 0) {
        return { item, runId: special.runId, endsAt: special.endsAt, left: special.left };
      }
    }
  }
  return null;
}

const two = (n: number) => String(n).padStart(2, '0');

/** BR13.2: "m:ss" under an hour, "h:mm:ss" from an hour. */
export function countdownText(secondsLeft: number): string {
  const total = Math.max(0, Math.floor(secondsLeft));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return hours > 0 ? `${hours}:${two(minutes)}:${two(seconds)}` : `${minutes}:${two(seconds)}`;
}

/** BR13.2: the countdown's screen-reader label, whole minutes rounded up, so it changes once a minute. */
export function countdownLabel(secondsLeft: number): string {
  const minutes = Math.ceil(Math.max(0, secondsLeft) / 60);
  return minutes === 1 ? '1 minute left' : `${minutes} minutes left`;
}

/** BR13.3: a live portions change applies only to the run it names; an older run's event is ignored. */
export function applyPortions<T extends { runId: string; left: number }>(special: T, event: { runId?: unknown; left?: unknown }): T {
  if (event.runId !== special.runId || typeof event.left !== 'number' || !Number.isInteger(event.left) || event.left < 0) return special;
  return event.left === special.left ? special : { ...special, left: event.left };
}

/** BR13.2: "🍽 7 left" */
export function portionsText(left: number): string {
  return `🍽 ${left} left`;
}

/** BR13.1 to BR13.4: the view the card renders, or null once the time or the portions have run out. */
export function specialView(info: RunningSpecialInfo | null, nowMs: number): RunningSpecialView | null {
  if (!info || info.left <= 0) return null;
  const seconds = remainingSeconds(info.endsAt, nowMs);
  if (seconds <= 0) return null;
  return {
    ...info,
    remainingSeconds: seconds,
    countdownText: countdownText(seconds),
    countdownLabel: countdownLabel(seconds),
    leftText: portionsText(info.left),
  };
}

/** BR15.5: the Specials screen's numbers for a run: "Portions left of 10" and how many were ordered. */
export function runStats(run: { portions: number; left: number }): { portionsLabel: string; ordered: number } {
  return { portionsLabel: `Portions left of ${run.portions}`, ordered: Math.max(0, run.portions - run.left) };
}
