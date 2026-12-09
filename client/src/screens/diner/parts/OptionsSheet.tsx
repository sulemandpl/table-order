// The options sheet (mockup menu "options"; US3.1, US3.2; BR3.1, BR3.2, BR3.7): one-choice groups start on their
// first choice, several-choice groups start empty, a quantity stepper, and "Add <n> to cart" with the live price.
import { useState } from 'react';
import { MAX_QUANTITY } from '../../../cart/cartStore.ts';
import {
  addButtonText,
  choicePriceText,
  initialSelection,
  ruleText,
  toggleChoice,
  unitPriceCents,
} from '../../../menu/optionsView.ts';
import { money } from './format.ts';
import type { MenuItem } from './menuView.ts';
import { Sheet } from './Sheet.tsx';

export function OptionsSheet({
  item,
  onAdd,
  onClose,
}: {
  item: MenuItem;
  onAdd: (choiceIds: string[], quantity: number) => void;
  onClose: () => void;
}) {
  const groups = item.optionGroups ?? [];
  const [selected, setSelected] = useState<string[]>(() => initialSelection(groups));
  const [quantity, setQuantity] = useState(1);
  const totalCents = unitPriceCents(item, selected) * quantity;
  const titleId = `opt-title-${item.id}`;

  return (
    <Sheet
      labelledBy={titleId}
      testId="options-sheet"
      onClose={onClose}
      head={
        <div className="opt-hero">
          <div className={`art ${item.categoryId}`} aria-hidden="true">
            {item.image}
          </div>
          <div>
            <h2 id={titleId}>{item.name}</h2>
            <p>{item.description}</p>
            <p className="num opt-price">{money(item.priceCents)}</p>
          </div>
        </div>
      }
      foot={
        <button
          className="btn btn-primary btn-block add-to-cart"
          type="button"
          data-testid="options-add"
          onClick={() => onAdd(selected, quantity)}
        >
          <span>{addButtonText(quantity)}</span>
          <span className="num" aria-live="polite" data-testid="options-price">
            {money(totalCents)}
          </span>
        </button>
      }
    >
      {groups.map((group) => (
        <fieldset className="group" key={group.optionGroupId} data-testid={`group-${group.optionGroupId}`}>
          <legend>
            {group.name} <span className="rule">{ruleText(group)}</span>
          </legend>
          {group.choices.map((choice) => {
            const on = selected.includes(choice.choiceId);
            return (
              <label className={`choice${on ? ' on' : ''}`} key={choice.choiceId}>
                <input
                  type={group.kind === 'one' ? 'radio' : 'checkbox'}
                  name={`${item.id}-${group.optionGroupId}`}
                  checked={on}
                  onChange={() => setSelected((current) => toggleChoice(groups, current, choice.choiceId))}
                  data-testid={`choice-${choice.choiceId}`}
                />
                <span className="nm">{choice.name}</span>
                <span className="pr">{choicePriceText(choice.priceCents)}</span>
              </label>
            );
          })}
        </fieldset>
      ))}
      <div className="qty-row">
        <strong id={`qty-label-${item.id}`}>Quantity</strong>
        <div className="stepper" role="group" aria-labelledby={`qty-label-${item.id}`}>
          <button type="button" aria-label="One fewer" disabled={quantity <= 1} data-testid="options-minus" onClick={() => setQuantity((n) => Math.max(1, n - 1))}>
            −
          </button>
          <output aria-live="polite" data-testid="options-qty">
            {quantity}
          </output>
          <button
            type="button"
            aria-label="One more"
            disabled={quantity >= MAX_QUANTITY}
            data-testid="options-plus"
            onClick={() => setQuantity((n) => Math.min(MAX_QUANTITY, n + 1))}
          >
            +
          </button>
        </div>
      </div>
    </Sheet>
  );
}
