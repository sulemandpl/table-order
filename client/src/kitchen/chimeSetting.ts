// U7 chime setting (US7.2; BR18.3 to BR18.5): whether the new-order chime is muted (saved on this browser under
// table-order:chime-muted, "1" when muted, removed when on) and whether the browser lets the board play sound yet.
// Sound is allowed once someone has clicked or typed on the page; a board reached by signing in counts at once,
// because the PIN screen's key presses happened on the same page. Storage is passed in, so tests can refuse it.

export const MUTE_KEY = 'table-order:chime-muted';

/** The part of the browser's localStorage this setting uses. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** The ChimeSetting of entities.md. */
export interface ChimeState {
  muted: boolean;
  /** True once someone clicked or typed on the page (signing in counts). */
  unlocked: boolean;
}

export class ChimeSetting {
  private state: ChimeState;

  /**
   * Reads the saved mute back (BR18.5). `activated` is true when the page has already been clicked or typed on
   * (after a sign-in on this page), so sound is allowed at once (BR18.4); after a reload it is false.
   */
  constructor(
    private readonly storage: StorageLike | null,
    activated = false,
  ) {
    this.state = { muted: readMuted(storage), unlocked: activated };
  }

  get current(): ChimeState {
    return this.state;
  }

  get muted(): boolean {
    return this.state.muted;
  }

  get unlocked(): boolean {
    return this.state.unlocked;
  }

  /** BR18.4: "Click anywhere to turn the chime on" shows until sound is allowed, and never while muted. */
  get showHint(): boolean {
    return !this.state.muted && !this.state.unlocked;
  }

  /** BR18.3: a chime plays only when not muted and sound is allowed. */
  get canPlay(): boolean {
    return !this.state.muted && this.state.unlocked;
  }

  /**
   * BR18.5: applies at once and saves it. A browser that refuses to save keeps the choice for this page only.
   * Answers false when the choice could not be saved.
   */
  setMuted(muted: boolean): boolean {
    this.state = { ...this.state, muted };
    if (!this.storage) return false;
    try {
      if (muted) this.storage.setItem(MUTE_KEY, '1');
      else this.storage.removeItem(MUTE_KEY);
      return true;
    } catch (error) {
      console.warn('The chime setting could not be saved on this browser; it works for this page only.', error);
      return false;
    }
  }

  /** BR18.4: the first click or key press on the page. Answers true when this changed anything. */
  unlock(): boolean {
    if (this.state.unlocked) return false;
    this.state = { ...this.state, unlocked: true };
    return true;
  }
}

/** BR18.5: "1" means muted; anything else, or a browser that refuses to read, means on. */
export function readMuted(storage: StorageLike | null): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(MUTE_KEY) === '1';
  } catch (error) {
    console.warn('The chime setting could not be read on this browser; the chime starts on.', error);
    return false;
  }
}
