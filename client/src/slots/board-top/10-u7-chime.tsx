// U7 chime switch (US7.2; BR18.3 to BR18.6, BR19.1, BR20.1) in U5's board-top mount point (C15), in the kitchen
// board header. It starts the board store once when the board opens and stops it when the board closes, passes the
// shell's live stream on to it, and shows the switch (role=switch, checked = chime on) "🔔 Chime on" / "🔕 Chime
// muted" (remembered on this browser),
// the hint "Click anywhere to turn the chime on" until the browser allows sound, and the one polite live region
// that announces calls (new orders keep v1's own announcement). The chime is a two-note Web Audio tone, no file.
import { useEffect } from 'react';
import { boardExtras, useBoardExtras } from '../../kitchen/boardExtras.ts';
import type { StorageLike } from '../../kitchen/chimeSetting.ts';
import { useShellEvents } from '../../shell/ShellContext.tsx';
import '../../kitchen/kitchen-extras.css';
// This file is loaded eagerly at app start by Slot.tsx (`import.meta.glob(..., { eager: true })`); the "page had
// input" listeners below rely on that (see pageHadInput).

type AudioContextClass = typeof AudioContext;

/** This browser's localStorage, or null where reading it is refused (the switch then works for this page only). */
function browserStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch (error) {
    console.warn('This browser refuses local storage; the chime setting works for this page only.', error);
    return null;
  }
}

/**
 * BR18.4: whether someone already clicked or typed on this page before the board opened (the PIN screen's key
 * presses and click count). Heard from the moment the app loads, and reset by every reload. Bug fix (caught by the chime spec): the browser's own "page was activated" flag is not used, as it is
 * also set without any click or key press (by scripts run with a user gesture), which hid the hint after a reload.
 *
 * Depends on eager loading: these listeners are added when this file is first evaluated. That happens at app start
 * only because client/src/slots/Slot.tsx loads every slot filler with `import.meta.glob(..., { eager: true })`. If the
 * fillers were ever loaded lazily (eager: false, or a dynamic import when the board opens), this code would run only
 * when the board first renders, after the PIN screen, so the PIN key presses would no longer count as input and the
 * hint would show after every sign-in (BR18.4). Keep the eager glob, or move these listeners into the app's start-up.
 */
let pageHadInput = false;
if (typeof window !== 'undefined') {
  const mark = () => {
    pageHadInput = true;
    window.removeEventListener('pointerdown', mark, true);
    window.removeEventListener('keydown', mark, true);
  };
  window.addEventListener('pointerdown', mark, true);
  window.addEventListener('keydown', mark, true);
}

function pageWasActivated(): boolean {
  return pageHadInput;
}

/**
 * BR18.3: the two-note tone, made by the browser. The audio context is made only once sound is allowed (the first
 * click or key press, or at once after a sign-in), so the browser never warns about a blocked context.
 */
function createTone() {
  let context: AudioContext | null = null;
  const Ctor: AudioContextClass | undefined =
    typeof window === 'undefined' ? undefined : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextClass }).webkitAudioContext);

  function ensure(): AudioContext | null {
    if (!Ctor) return null;
    if (!context) {
      try {
        context = new Ctor();
      } catch (error) {
        console.warn('This browser cannot play the chime:', error);
        return null;
      }
    }
    return context;
  }

  function resume(): void {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch((error: unknown) => console.warn('The chime could not start:', error));
  }

  function note(ctx: AudioContext, frequency: number, start: number, length: number): void {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + length + 0.02);
  }

  /** Two short notes, well under one second in all. */
  function play(): void {
    const ctx = ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t = ctx.currentTime + 0.01;
    note(ctx, 880, t, 0.22);
    note(ctx, 1318.5, t + 0.24, 0.3);
  }

  function close(): void {
    context?.close().catch(() => {});
    context = null;
  }

  return { resume, play, close };
}

export default function ChimeSwitch() {
  const store = useBoardExtras();

  // BR20.1: one store for the whole board, started when the board opens and stopped when it closes
  useEffect(() => {
    const tone = createTone();
    const stop = boardExtras.start({ storage: browserStorage(), activated: pageWasActivated(), play: tone.play });
    if (boardExtras.chimeState.unlocked) tone.resume();
    // BR18.4: the first click or key press anywhere on the page allows sound
    const onInput = () => {
      boardExtras.unlock();
      tone.resume();
      window.removeEventListener('pointerdown', onInput, true);
      window.removeEventListener('keydown', onInput, true);
    };
    window.addEventListener('pointerdown', onInput, true);
    window.addEventListener('keydown', onInput, true);
    return () => {
      window.removeEventListener('pointerdown', onInput, true);
      window.removeEventListener('keydown', onInput, true);
      stop();
      tone.close();
    };
  }, []);

  // BR20.4: every event the shell's stream delivers, applied at once
  useShellEvents((message) => boardExtras.handle(message));

  const chime = store.chimeState;
  return (
    <span className="u7-chime-wrap" data-testid="chime">
      {/* A switch (interaction spec): checked means the chime is on. Its name is its visible words ("Chime on" /
          "Chime muted"); the icon is hidden from screen readers so the name and the text agree. */}
      <button
        type="button"
        role="switch"
        className="u7-chime"
        aria-checked={!chime.muted}
        onClick={() => boardExtras.setMuted(!chime.muted)}
        data-testid="chime-switch"
      >
        <span data-testid="chime-label">
          <span aria-hidden="true">{chime.muted ? '🔕' : '🔔'}</span> {chime.muted ? 'Chime muted' : 'Chime on'}
        </span>
        <span className="track" aria-hidden="true" />
      </button>
      {chime.showHint && (
        <span className="u7-chime-hint" data-testid="chime-hint">
          Click anywhere to turn the chime on
        </span>
      )}
      <span className="sr-only" role="status" aria-live="polite" data-testid="call-announcer">
        {store.announcement}
      </span>
    </span>
  );
}
