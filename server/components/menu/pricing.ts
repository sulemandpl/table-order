// Pricing a dish with its chosen options (C14 priceWithChoices; BR3.1, BR3.2). Pure, so it is tested directly.
import type { ItemFacts, LineOptionView } from '../../context.ts';
import { AppError } from '../../errors.ts';

export interface PricedChoices {
  unitPriceCents: number;
  /** In menu order: group by group, choice by choice (BR3.8). */
  options: LineOptionView[];
}

function optionsInvalid(message: string, details: Record<string, unknown>): AppError {
  return new AppError('OPTIONS_INVALID', message, 400, details);
}

/**
 * BR3.1: no choiceIds at all means the first choice of each one-choice group and nothing else. Sent choiceIds
 * must each belong to the dish, once; each one-choice group then needs exactly one. With fillMissing (a swap,
 * BR8.2) an empty one-choice group takes its first choice instead of being refused.
 * BR3.2: unitPriceCents = dish price + chosen options, in whole cents.
 */
export function priceFor(dish: ItemFacts, choiceIds: unknown, options: { fillMissing?: boolean } = {}): PricedChoices {
  const chosen = new Set<string>();
  if (choiceIds === undefined || choiceIds === null) {
    for (const group of dish.optionGroups) {
      if (group.kind === 'one' && group.choices.length > 0) chosen.add(group.choices[0].choiceId);
    }
  } else {
    if (!Array.isArray(choiceIds)) {
      throw optionsInvalid(`The options for ${dish.name} must be a list.`, { itemId: dish.itemId, field: 'choiceIds' });
    }
    const known = new Set(dish.optionGroups.flatMap((group) => group.choices.map((choice) => choice.choiceId)));
    for (const choiceId of choiceIds) {
      if (typeof choiceId !== 'string' || !known.has(choiceId)) {
        throw optionsInvalid(`${dish.name} has no option "${String(choiceId)}".`, { itemId: dish.itemId, choiceId });
      }
      if (chosen.has(choiceId)) {
        throw optionsInvalid(`The option "${choiceId}" was chosen twice for ${dish.name}.`, { itemId: dish.itemId, choiceId });
      }
      chosen.add(choiceId);
    }
    for (const group of dish.optionGroups) {
      if (group.kind !== 'one') continue;
      const picked = group.choices.filter((choice) => chosen.has(choice.choiceId));
      if (picked.length === 0 && options.fillMissing && group.choices.length > 0) {
        chosen.add(group.choices[0].choiceId);
        continue;
      }
      if (picked.length !== 1) {
        throw optionsInvalid(`Choose exactly one ${group.name.toLowerCase()} for ${dish.name}.`, {
          itemId: dish.itemId,
          optionGroupId: group.optionGroupId,
          group: group.name,
        });
      }
    }
  }

  const lineOptions: LineOptionView[] = [];
  for (const group of dish.optionGroups) {
    for (const choice of group.choices) {
      if (!chosen.has(choice.choiceId)) continue;
      lineOptions.push({ choiceId: choice.choiceId, groupName: group.name, choiceName: choice.name, priceCents: choice.priceCents });
    }
  }
  return {
    unitPriceCents: dish.priceCents + lineOptions.reduce((sum, option) => sum + option.priceCents, 0),
    options: lineOptions,
  };
}
