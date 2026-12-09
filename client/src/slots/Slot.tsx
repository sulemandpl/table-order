// <Slot name="..." {...props} /> (C15; BR11.1): renders every filler of a mount point in file-name order. Vite
// finds the fillers at build time (import.meta.glob), so a later Unit adds a file and edits nothing of U5's.
// An empty slot renders nothing. In app-overlay the newest filler (last by file name) sits on top.
import { Component, type ComponentType, type ReactNode } from 'react';
import {
  fillersFor,
  firstNotice,
  type CartAddContext,
  type CartAddLine,
  type CartAddNotice,
  type SlotFiller,
  type SlotModule,
  type SlotName,
} from './slotRegistry.ts';

type AnyProps = Record<string, unknown>;

const modules = import.meta.glob<SlotModule<ComponentType<AnyProps>>>('./*/*.tsx', { eager: true });

/** A filler that throws shows nothing; the screen around it keeps working. */
class FillerBoundary extends Component<{ file: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: unknown): void {
    console.error(`The slot filler ${this.props.file} failed:`, error);
  }

  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

export function slotFillers(name: SlotName): Array<SlotFiller<ComponentType<AnyProps>>> {
  return fillersFor(modules, name);
}

export function Slot({ name, ...props }: { name: SlotName } & AnyProps) {
  const fillers = slotFillers(name);
  if (fillers.length === 0) return null;
  return (
    <>
      {fillers.map(({ file, module }) => {
        const Filler = module.default;
        if (!Filler) return null;
        return (
          <FillerBoundary key={file} file={file}>
            <Filler {...props} />
          </FillerBoundary>
        );
      })}
    </>
  );
}

/** BR11.1: the cart-add-notice gate (empty in U5, so everything adds at once). */
export function cartAddNotice(lines: readonly CartAddLine[], context: CartAddContext): CartAddNotice | null {
  return firstNotice(fillersFor(modules, 'cart-add-notice') as Array<SlotFiller>, lines, context);
}
