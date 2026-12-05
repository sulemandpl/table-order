// What a shell offers the screen inside it (additive to contract C6):
// - <HeaderSlot name="actions" | "below" | "dock"> puts a screen's own controls into the shell's header
//   (right side, or under the title row) or into the dock just above the diner tab bar;
// - useShellEvents(onEvent) hears the shell's live stream, so a screen needs no second connection.
//   Screens may still call useLiveEvents themselves.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { LiveMessage, LiveStatus } from '../live/liveClient.ts';

export type SlotName = 'actions' | 'below' | 'dock';

export interface ShellContextValue {
  slots: Partial<Record<SlotName, HTMLElement | null>>;
  live: LiveStatus;
  subscribe(listener: (message: LiveMessage) => void): () => void;
}

export const ShellContext = createContext<ShellContextValue | null>(null);

export function HeaderSlot({ name, children }: { name: SlotName; children: ReactNode }) {
  const shell = useContext(ShellContext);
  const target = shell?.slots[name];
  return target ? createPortal(children, target) : null;
}

export function useShellLive(): LiveStatus | null {
  return useContext(ShellContext)?.live ?? null;
}

export function useShellEvents(onEvent: (message: LiveMessage) => void): void {
  const shell = useContext(ShellContext);
  const handler = useRef(onEvent);
  handler.current = onEvent;
  useEffect(() => shell?.subscribe((message) => handler.current(message)), [shell]);
}

/**
 * The shell's slot elements and one stable callback ref per slot. The refs must keep their identity across
 * renders: a new ref function each render makes React detach and re-attach the element, and each call sets
 * state, which renders again, without end (React error #185).
 */
export function useSlotRefs(): {
  slots: Partial<Record<SlotName, HTMLElement | null>>;
  refs: Record<SlotName, (element: HTMLElement | null) => void>;
} {
  const [slots, setSlots] = useState<Partial<Record<SlotName, HTMLElement | null>>>({});
  const refs = useMemo(() => {
    const make = (name: SlotName) => (element: HTMLElement | null) =>
      setSlots((current) => (current[name] === element ? current : { ...current, [name]: element }));
    return { actions: make('actions'), below: make('below'), dock: make('dock') };
  }, []);
  return { slots, refs };
}

/** A tiny listener list the shells use to pass their stream on. */
export function createListeners() {
  const listeners = new Set<(message: LiveMessage) => void>();
  return {
    subscribe(listener: (message: LiveMessage) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    emit(message: LiveMessage) {
      listeners.forEach((listener) => {
        try {
          listener(message);
        } catch (error) {
          console.error('A screen failed to handle a live event:', error);
        }
      });
    },
  };
}
