// The options sheet's rules as plain functions (US3.1, US3.2; BR3.1, BR3.2, BR3.4, BR3.7, BR3.8), so they are
// tested without a browser. The server prices every line again; these only show the same price before it is sent.

export interface OptionChoice {
  choiceId: string;
  name: string;
  priceCents: number;
}

export interface OptionGroup {
  optionGroupId: string;
  name: string;
  kind: 'one' | 'several';
  choices: OptionChoice[];
}

export interface PricedDish {
  priceCents: number;
  optionGroups?: OptionGroup[];
}

/** BR3.4: a dish with option groups opens the sheet; one without adds at once. */
export function hasOptions(dish: Pick<PricedDish, 'optionGroups'>): boolean {
  return (dish.optionGroups ?? []).length > 0;
}

/** BR3.1, BR3.7: each one-choice group starts on its first choice; several-choice groups start empty. */
export function initialSelection(groups: OptionGroup[] = []): string[] {
  return groups.filter((group) => group.kind === 'one' && group.choices.length > 0).map((group) => group.choices[0].choiceId);
}

/** BR3.7: picking a choice: a one-choice group swaps its choice, a several-choice group toggles it. */
export function toggleChoice(groups: OptionGroup[], selected: string[], choiceId: string): string[] {
  const group = groups.find((candidate) => candidate.choices.some((choice) => choice.choiceId === choiceId));
  if (!group) return selected;
  if (group.kind === 'one') {
    const others = new Set(group.choices.map((choice) => choice.choiceId));
    return [...selected.filter((id) => !others.has(id)), choiceId];
  }
  return selected.includes(choiceId) ? selected.filter((id) => id !== choiceId) : [...selected, choiceId];
}

/** The chosen ids in menu order (group by group, choice by choice), unknown ids dropped (BR3.8). */
export function inMenuOrder(groups: OptionGroup[] = [], selected: readonly string[]): string[] {
  const chosen = new Set(selected);
  return groups.flatMap((group) => group.choices.filter((choice) => chosen.has(choice.choiceId)).map((choice) => choice.choiceId));
}

/** The choices a line uses: its own, or the defaults when it has none (a plain or v1 line, BR3.1). */
export function effectiveChoices(groups: OptionGroup[] = [], choiceIds: readonly string[] | undefined): string[] {
  return choiceIds === undefined ? initialSelection(groups) : inMenuOrder(groups, choiceIds);
}

/** BR3.2: dish price plus the chosen options, in whole cents. */
export function unitPriceCents(dish: PricedDish, choiceIds: readonly string[] | undefined): number {
  const groups = dish.optionGroups ?? [];
  const chosen = new Set(effectiveChoices(groups, choiceIds));
  const extra = groups.flatMap((group) => group.choices).reduce((sum, choice) => (chosen.has(choice.choiceId) ? sum + choice.priceCents : sum), 0);
  return dish.priceCents + extra;
}

/** "Hot · No onions" for a cart line (BR3.8); '' when there is nothing to show. */
export function choiceNames(groups: OptionGroup[] = [], choiceIds: readonly string[] | undefined): string {
  const chosen = new Set(effectiveChoices(groups, choiceIds));
  return groups
    .flatMap((group) => group.choices)
    .filter((choice) => chosen.has(choice.choiceId))
    .map((choice) => choice.name)
    .join(' · ');
}

/** The rule beside a group's name (mockup: "Choose 1", "Choose any"). */
export function ruleText(group: Pick<OptionGroup, 'kind'>): string {
  return group.kind === 'one' ? 'Choose 1' : 'Choose any';
}

/** "+$1.50" beside a choice. */
export function choicePriceText(priceCents: number): string {
  return `+$${(priceCents / 100).toFixed(2)}`;
}

/** The sheet's button: "Add 2 to cart". */
export function addButtonText(quantity: number): string {
  return `Add ${quantity} to cart`;
}

/** The hint on a Menu card for a dish with options (mockup: "Choose a size", "Choose spice · options available"). */
export function optionsHint(groups: OptionGroup[] = []): string | null {
  if (groups.length === 0) return null;
  const parts: string[] = [];
  for (const group of groups) {
    if (group.kind !== 'one') continue;
    if (group.optionGroupId === 'size') parts.push('Choose a size');
    else if (group.optionGroupId === 'spice') parts.push('Choose spice');
    else parts.push(`Choose ${group.name.toLowerCase()}`);
  }
  if (groups.some((group) => group.kind === 'several')) parts.push(parts.length > 0 ? 'options available' : 'Options available');
  return parts.join(' · ');
}

/** The two arrays hold the same choices, whatever their order. */
export function sameChoices(a: readonly string[] | undefined, b: readonly string[] | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((id) => set.has(id));
}
