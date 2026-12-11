// U6 (US5.3, US5.4; BR13.8, BR13.9): a Cart line whose dish left the Menu, and the words for an order refused
// because of the special. Plain functions, so they are tested without a browser.

/** What the Cart knows of the menu: only a menu that loaded counts (BR13.9). */
export type MenuState = { state: 'loading' } | { state: 'failed' } | { state: 'ok'; items: ReadonlyMap<string, unknown> };

export const NO_LONGER_AVAILABLE = 'No longer available';
export const ENDED_HINT = 'The ended special stays out of your order.';

/** BR13.3: portions left of a running special as the Cart shows them ("★ 2 left"), the live count first. */
export function specialLeftFor(
  special: { runId: string; left: number } | null | undefined,
  live: { runId: string; left: number } | null,
): number | null {
  if (!special) return null;
  return live && live.runId === special.runId ? live.left : special.left;
}

/**
 * BR13.9, as the cart.html "special-ended" mockup: each ended special named "(ended)" with the amount left out of
 * the total, then the total. Null when no line is gone.
 */
export function endedSummary(
  lines: ReadonlyArray<{ cartLineId: string; name: string; gone: boolean; lineTotalCents: number }>,
  totalCents: number,
): { rows: Array<{ id: string; label: string; cents: number }>; totalCents: number } | null {
  const rows = lines.filter((line) => line.gone).map((line) => ({ id: line.cartLineId, label: `${line.name} (ended)`, cents: line.lineTotalCents }));
  return rows.length === 0 ? null : { rows, totalCents };
}

/**
 * BR13.9: true only when the menu has loaded and holds no dish with the line's id. Ordinary dishes never leave the
 * Menu (a sold-out one stays, marked sold out); only a special dish does, when its special ends.
 */
export function missingFromMenu(line: { itemId: string }, menu: MenuState): boolean {
  return menu.state === 'ok' && !menu.items.has(line.itemId);
}

/**
 * BR13.8: the text the Cart shows for an order refused because of the special, or null for any other refusal.
 * NOT_ENOUGH_PORTIONS: the server's message, which names the dish ("Only 2 Truffle Tagliatelle are left.").
 * SPECIAL_NOT_RUNNING: the server's message does not name the dish, so it is named from details.itemId:
 * "Truffle Tagliatelle is no longer available." (the server's message when the dish is not known).
 */
export function specialRefusalText(
  error: { code?: unknown; message?: unknown; details?: Record<string, unknown> },
  items: ReadonlyMap<string, { name: string }>,
): string | null {
  const message = typeof error.message === 'string' ? error.message : 'This special is no longer available.';
  if (error.code === 'NOT_ENOUGH_PORTIONS') return message;
  if (error.code !== 'SPECIAL_NOT_RUNNING') return null;
  const itemId = error.details?.itemId;
  const name = typeof itemId === 'string' ? items.get(itemId)?.name : undefined;
  return name ? `${name} is no longer available.` : message;
}

/**
 * BR13.8, as the approved cart.html "special-refused" mockup lays it out: the refusal text above as the notice's
 * heading, and what to do next under it. Null for any other refusal (U5's notice stays as it is).
 */
export function specialRefusalNotice(
  error: { code?: unknown; message?: unknown; details?: Record<string, unknown> },
  items: ReadonlyMap<string, { name: string }>,
): { title: string; text: string } | null {
  const heading = specialRefusalText(error, items);
  if (heading === null) return null;
  const title = heading.replace(/\.$/, '');
  const left = error.details?.left;
  if (error.code === 'NOT_ENOUGH_PORTIONS' && typeof left === 'number' && left > 0) {
    return { title, text: `Nothing was placed. Lower the quantity to ${left} or fewer and press Place order again.` };
  }
  return { title, text: 'Nothing was placed. Remove it and press Place order again.' };
}
