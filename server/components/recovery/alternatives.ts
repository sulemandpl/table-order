// Which dishes may replace a marked one (U8; BR22.1; AC6.2.1, AC6.2.2, AC6.3.4). Pure, so every rule is tested
// without a database: the caller passes the dish facts and a price function (Menu's priceWithChoices, C14).
import type { ItemFacts, LineOptionView } from '../../context.ts';
import type { Alternative } from './repository.ts';

export const MAX_ALTERNATIVES = 10;

/** What a priced candidate looks like (Menu's priceWithChoices with fillMissing). */
export interface PricedChoices {
  unitPriceCents: number;
  options: LineOptionView[];
}

export interface AlternativesInput {
  /** The marked dish's facts. */
  marked: ItemFacts;
  /** The affected line: its unit price with its options, and the options it carries. */
  line: { unitPriceCents: number; options: Array<Pick<LineOptionView, 'choiceId'>> };
  /** The dishes of the marked dish's category (it may be among them; it is left out). */
  candidates: ItemFacts[];
  /** Prices a candidate with the carried choices and its own defaults for every other group. */
  price: (itemId: string, choiceIds: string[]) => PricedChoices;
  /** The dish's picture, when known. */
  imageOf?: (itemId: string) => string;
}

/** AC6.3.4: the line's chosen options the candidate also offers carry over; other groups take its defaults. */
export function carriedChoiceIds(candidate: ItemFacts, lineOptions: Array<Pick<LineOptionView, 'choiceId'>>): string[] {
  const offered = new Set(candidate.optionGroups.flatMap((group) => group.choices.map((choice) => choice.choiceId)));
  return lineOptions.map((option) => option.choiceId).filter((choiceId) => offered.has(choiceId));
}

/**
 * BR22.1: same category, not the marked dish, not a special, not sold out, no slower than the marked dish, and
 * not dearer than the line's unit price with the options it would actually get. Quickest, then cheapest, then by
 * name; at most 10.
 */
export function pickAlternatives(input: AlternativesInput): Alternative[] {
  const { marked, line } = input;
  const kept: Alternative[] = [];
  for (const candidate of input.candidates) {
    if (candidate.itemId === marked.itemId) continue;
    if (candidate.categoryId !== marked.categoryId) continue;
    if (candidate.isSpecial || candidate.soldOut) continue;
    if (candidate.prepMinutes > marked.prepMinutes) continue;
    const carried = carriedChoiceIds(candidate, line.options);
    let priced: PricedChoices;
    try {
      priced = input.price(candidate.itemId, carried);
    } catch (error) {
      // A candidate that cannot be priced with these choices is never offered; the others still are.
      console.warn(`Recovery left out ${candidate.itemId}: it could not be priced (${error instanceof Error ? error.message : String(error)}).`);
      continue;
    }
    if (priced.unitPriceCents > line.unitPriceCents) continue;
    kept.push({
      itemId: candidate.itemId,
      name: candidate.name,
      prepMinutes: candidate.prepMinutes,
      unitPriceCents: priced.unitPriceCents,
      allergens: [...candidate.allergens],
      carriedChoiceIds: carried,
      options: priced.options.map((option) => option.choiceName),
      image: input.imageOf?.(candidate.itemId) ?? '',
    });
  }
  kept.sort(
    (a, b) => a.prepMinutes - b.prepMinutes || a.unitPriceCents - b.unitPriceCents || a.name.localeCompare(b.name),
  );
  return kept.slice(0, MAX_ALTERNATIVES);
}
