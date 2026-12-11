// The rating card's states and words (U9; BR27.4, functional-spec "Rating card on one phone"): Loading, Offered
// (with dishes being saved), Gone. A tap shows the choice at once; a failed save puts the earlier choice back with
// the error's message; RATING_NOT_ALLOWED hides the smileys. Pure functions, so the card is tested without a browser.

export type Smiley = 'happy' | 'neutral' | 'unhappy';

export interface DishToRate {
  itemId: string;
  name: string;
  rating: Smiley | null;
}

export const SMILEY_BUTTONS: ReadonlyArray<{ rating: Smiley; face: string; word: string }> = [
  { rating: 'happy', face: '😊', word: 'Happy' },
  { rating: 'neutral', face: '😐', word: 'Neutral' },
  { rating: 'unhappy', face: '☹️', word: 'Unhappy' },
];

export type CardState =
  | { kind: 'loading' }
  | { kind: 'gone' }
  | {
      kind: 'offered';
      dishes: DishToRate[];
      /** The dishes being saved, each with the choice it had before the first unsaved tap. */
      saving: Record<string, Smiley | null>;
      message: string | null;
    };

export type Offered = Extract<CardState, { kind: 'offered' }>;

export const LOADING: CardState = { kind: 'loading' };
export const GONE: CardState = { kind: 'gone' };

/** The list was read. */
export function offered(dishes: DishToRate[]): Offered {
  return { kind: 'offered', dishes, saving: {}, message: null };
}

/** A tap: the choice shows at once; the earlier choice is remembered until the save answers. */
export function tap(state: Offered, itemId: string, rating: Smiley): Offered {
  const dish = state.dishes.find((d) => d.itemId === itemId);
  if (!dish) return state;
  const previous = itemId in state.saving ? state.saving[itemId] : dish.rating;
  return {
    ...state,
    dishes: state.dishes.map((d) => (d.itemId === itemId ? { ...d, rating } : d)),
    saving: { ...state.saving, [itemId]: previous },
    message: null,
  };
}

/** The save of `rating` answered 200. A later tap on the same dish still being saved keeps it marked as saving. */
export function saved(state: Offered, itemId: string, rating: Smiley): Offered {
  const dish = state.dishes.find((d) => d.itemId === itemId);
  if (!dish || dish.rating !== rating) return state;
  const { [itemId]: _done, ...rest } = state.saving;
  return { ...state, saving: rest };
}

/** The save of `rating` failed: the earlier choice comes back (unless a newer tap replaced it) with the message. */
export function failed(state: Offered, itemId: string, rating: Smiley, message: string): Offered {
  const dish = state.dishes.find((d) => d.itemId === itemId);
  if (!dish) return state;
  if (dish.rating !== rating) return { ...state, message };
  const previous = itemId in state.saving ? state.saving[itemId] : null;
  const { [itemId]: _done, ...rest } = state.saving;
  return {
    ...state,
    dishes: state.dishes.map((d) => (d.itemId === itemId ? { ...d, rating: previous } : d)),
    saving: rest,
    message,
  };
}

/** How many dishes have a smiley, of how many. */
export function ratedCount(dishes: DishToRate[]): { rated: number; of: number } {
  return { rated: dishes.filter((dish) => dish.rating !== null).length, of: dishes.length };
}

/** "Thanks! <n> of <m> dishes rated." once at least one dish has a smiley; null before that. */
export function thanksText(dishes: DishToRate[]): string | null {
  const { rated, of } = ratedCount(dishes);
  if (rated === 0) return null;
  return `Thanks! ${rated} of ${of} ${of === 1 ? 'dish' : 'dishes'} rated.`;
}

/** BR30.4: a score from -1 to 1 as a whole percentage: "+100%", "−50%" (a true minus sign), "0%". */
export function scorePercent(score: number): string {
  const percent = Math.round(score * 100);
  if (percent > 0) return `+${percent}%`;
  if (percent < 0) return `−${Math.abs(percent)}%`;
  return '0%';
}
