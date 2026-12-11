// Today's ranking (U9; BR28.1, BR28.2): each dish's counts and score, and the best and worst 3 among the dishes
// with 2 or more ratings today. Pure functions, so the rules are tested without a database.

/** A dish's counts for the day, with its current menu name. */
export interface DishCounts {
  itemId: string;
  name: string;
  happy: number;
  neutral: number;
  unhappy: number;
}

/** entities: DishScore. score = happy/total - unhappy/total, from -1 to 1; ranked = total >= 2. */
export interface DishScore extends DishCounts {
  total: number;
  score: number;
  ranked: boolean;
}

export interface Ranking {
  dishes: DishScore[];
  best: DishScore[];
  worst: DishScore[];
  enoughRatings: boolean;
}

export const MIN_RATINGS = 2;
export const LIST_SIZE = 3;

export function scoreOf(counts: DishCounts): DishScore {
  const total = counts.happy + counts.neutral + counts.unhappy;
  // (happy - unhappy) / total is the same score in one division, so equal scores compare equal (no float noise).
  const score = total === 0 ? 0 : (counts.happy - counts.unhappy) / total;
  return { ...counts, total, score, ranked: total >= MIN_RATINGS };
}

const byName = (a: DishScore, b: DishScore) => a.name.localeCompare(b.name) || a.itemId.localeCompare(b.itemId);

/**
 * BR28.2: best = ranked by score high to low, then more ratings, then name; worst = score low to high, then more
 * ratings, then name; 3 each. With fewer than 2 ranked dishes both lists are empty and enoughRatings is false.
 * `dishes` lists every rated dish: the ranked ones first, each group by name.
 */
export function rank(counts: DishCounts[]): Ranking {
  const scored = counts.map(scoreOf).filter((dish) => dish.total > 0);
  const ranked = scored.filter((dish) => dish.ranked);
  const dishes = [...ranked.sort(byName), ...scored.filter((dish) => !dish.ranked).sort(byName)];
  if (ranked.length < MIN_RATINGS) return { dishes, best: [], worst: [], enoughRatings: false };
  const best = [...ranked].sort((a, b) => b.score - a.score || b.total - a.total || byName(a, b)).slice(0, LIST_SIZE);
  const worst = [...ranked].sort((a, b) => a.score - b.score || b.total - a.total || byName(a, b)).slice(0, LIST_SIZE);
  return { dishes, best, worst, enoughRatings: true };
}
