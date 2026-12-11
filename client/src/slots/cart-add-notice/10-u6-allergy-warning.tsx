// U6 unsafe-dish warning (US4.3; BR12.4, BR12.5) in U5's cart-add-notice gate (C15). The gate calls check() before
// adding or placing; this check answers the warning only at "Place order" when a dish that will be sent holds one
// of this phone's allergens [Q4]. U5's CartAddDialog shows it, with focus on "Go back".
import { allergyWarning } from '../../allergies/allergyMatch.ts';
import { getAllergyStore } from '../../allergies/allergyStore.ts';
import { menuForAllergyCheck } from '../../specials/menuMemory.ts';
import type { CartAddContext, CartAddLine, CartAddNotice } from '../slotRegistry.ts';

export function check(lines: readonly CartAddLine[], context: CartAddContext): CartAddNotice | null {
  return allergyWarning(lines, context, menuForAllergyCheck(), getAllergyStore().get());
}

/** The gate has nothing to draw on its own: U5's dialog shows the notice. */
export default function AllergyWarning() {
  return null;
}
