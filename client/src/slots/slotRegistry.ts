// The slot registry's rules as plain functions (C15; BR11.1), so they are tested without Vite or a browser.
// Each file under client/src/slots/<slot-name>/ default-exports a React component taking the slot's props; the
// fillers of a slot render in file-name order, so each Unit names its files <nn>-<unit>-<what>.tsx.

/** The ten mount points U5 places (C15). */
export const SLOT_NAMES = [
  'menu-top',
  'menu-card',
  'cart-add-notice',
  'app-overlay',
  'my-orders-line',
  'after-close',
  'ticket-header',
  'ticket-line',
  'board-table',
  'board-top',
] as const;

export type SlotName = (typeof SLOT_NAMES)[number];

export interface SlotModule<C = unknown> {
  default?: C;
  /** cart-add-notice only: answers a notice to show before adding or placing, or null to let it through. */
  check?: (lines: readonly CartAddLine[], context: CartAddContext) => CartAddNotice | null;
}

export interface CartAddLine {
  itemId: string;
  quantity: number;
  choiceIds?: string[];
}

export interface CartAddContext {
  tableId: number;
  /** 'add' from the Menu or the options sheet, 'place' from the Cart's Place order. */
  action: 'add' | 'place';
}

export interface CartAddNotice {
  title: string;
  text?: string;
  /** Items to name in the notice, for example "Iced Coffee contains milk". */
  items?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
}

export interface SlotFiller<C = unknown> {
  file: string;
  module: SlotModule<C>;
}

/** "./menu-card/10-u6-allergy-mark.tsx" -> "menu-card"; null for a path outside a slot folder. */
export function slotOf(path: string): string | null {
  const match = /(?:^|\/)([a-z0-9-]+)\/[^/]+\.tsx$/.exec(path);
  return match ? match[1] : null;
}

/** The fillers of one slot from a glob result, in file-name order. */
export function fillersFor<C>(modules: Record<string, SlotModule<C>>, slot: SlotName): Array<SlotFiller<C>> {
  return Object.entries(modules)
    .filter(([path]) => slotOf(path) === slot)
    .map(([path, module]) => ({ file: path.slice(path.lastIndexOf('/') + 1), module }))
    .sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
}

/** BR11.1: the cart-add-notice gate: the first notice any filler answers, or null when every check lets it through. */
export function firstNotice(
  fillers: Array<SlotFiller>,
  lines: readonly CartAddLine[],
  context: CartAddContext,
): CartAddNotice | null {
  for (const filler of fillers) {
    const check = filler.module.check;
    if (typeof check !== 'function') continue;
    try {
      const notice = check(lines, context);
      if (notice) return notice;
    } catch (error) {
      // A broken check never blocks the diner: it is logged and skipped.
      console.error(`The cart-add-notice check in ${filler.file} failed:`, error);
    }
  }
  return null;
}
