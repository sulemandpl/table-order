// U7 chime setting (US7.2; BR18.3 to BR18.5): the mute saved on this browser under table-order:chime-muted and
// read back on load, a browser that refuses to save, and when sound is allowed. Storage is an in-memory stand-in.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChimeSetting, MUTE_KEY, readMuted, type StorageLike } from '../../client/src/kitchen/chimeSetting.ts';
import { BoardExtras } from '../../client/src/kitchen/boardExtras.ts';

class MemoryStorage implements StorageLike {
  readonly items = new Map<string, string>();
  refuse = false;
  getItem(key: string): string | null {
    if (this.refuse) throw new Error('SecurityError: storage refused');
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.refuse) throw new Error('QuotaExceededError: storage refused');
    this.items.set(key, value);
  }
  removeItem(key: string): void {
    if (this.refuse) throw new Error('SecurityError: storage refused');
    this.items.delete(key);
  }
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('U7 chime setting (BR18.3 to BR18.5)', () => {
  it('starts on: "🔔 Chime on" with nothing saved', () => {
    const chime = new ChimeSetting(new MemoryStorage(), true);
    expect(chime.current).toEqual({ muted: false, unlocked: true });
    expect(chime.canPlay).toBe(true);
    expect(new ChimeSetting(null).muted).toBe(false);
  });

  it('the mute is saved as "1", read back by the next board, and removed when turned on (AC7.2.2)', () => {
    const storage = new MemoryStorage();
    const chime = new ChimeSetting(storage, true);
    expect(chime.setMuted(true)).toBe(true);
    expect(storage.items.get(MUTE_KEY)).toBe('1');
    expect(chime.canPlay).toBe(false);
    // a reload: a new board reads it back
    expect(new ChimeSetting(storage).muted).toBe(true);
    chime.setMuted(false);
    expect(storage.items.has(MUTE_KEY)).toBe(false);
    expect(readMuted(storage)).toBe(false);
  });

  it('a browser that refuses storage starts on and keeps the switch working for this page only', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const storage = new MemoryStorage();
    storage.items.set(MUTE_KEY, '1');
    storage.refuse = true;
    const chime = new ChimeSetting(storage, true);
    expect(chime.muted).toBe(false);
    expect(chime.setMuted(true)).toBe(false);
    expect(chime.muted).toBe(true);
    expect(chime.canPlay).toBe(false);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('after a reload sound is not allowed yet: no chime, and the hint shows (but never while muted)', () => {
    const storage = new MemoryStorage();
    const chime = new ChimeSetting(storage, false);
    expect(chime.unlocked).toBe(false);
    expect(chime.canPlay).toBe(false);
    expect(chime.showHint).toBe(true);
    chime.setMuted(true);
    expect(chime.showHint).toBe(false);
  });

  it('the first click or key press allows sound and hides the hint; the store tells React once', () => {
    const chime = new ChimeSetting(new MemoryStorage(), false);
    expect(chime.unlock()).toBe(true);
    expect(chime.unlock()).toBe(false);
    expect(chime.showHint).toBe(false);
    expect(chime.canPlay).toBe(true);

    const store = new BoardExtras();
    const stop = store.start({ storage: new MemoryStorage(), activated: false, read: async () => [] });
    const heard = vi.fn();
    store.subscribe(heard);
    expect(store.chimeState).toEqual({ muted: false, unlocked: false, showHint: true });
    store.unlock();
    store.unlock();
    expect(heard).toHaveBeenCalledTimes(1);
    expect(store.chimeState.showHint).toBe(false);
    stop();
  });

  it('a board reached by signing in on this page allows sound at once', () => {
    const storage = new MemoryStorage();
    const chime = new ChimeSetting(storage, true);
    expect(chime.unlocked).toBe(true);
    expect(chime.showHint).toBe(false);
    const store = new BoardExtras();
    const stop = store.start({ storage, activated: true, read: async () => [] });
    expect(store.chimeState).toEqual({ muted: false, unlocked: true, showHint: false });
    stop();
  });
});
