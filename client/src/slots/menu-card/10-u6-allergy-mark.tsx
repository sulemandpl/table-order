// U6 allergy mark (US4.2; BR12.1 to BR12.3, BR12.6) in U5's menu-card mount point (C15): "🛡 Contains eggs, milk"
// for a dish holding one of this phone's allergens, nothing otherwise. The special card draws the same mark.
// The words carry the meaning; the shield is hidden from screen readers and the red edge only adds to it.
import { useAllergies } from '../../allergies/allergyStore.ts';
import { allergyMatches, markText } from '../../allergies/allergyMatch.ts';
import '../../specials/diner-extras.css';

export default function AllergyMark({ item }: { tableId?: number; item?: { id: string; allergens?: string[] } }) {
  const { allergens } = useAllergies();
  if (!item) return null;
  const text = markText(allergyMatches(item.allergens, allergens));
  if (!text) return null;
  return (
    <span className="allergy u6-allergy" data-testid={`allergy-mark-${item.id}`}>
      <span className="ico" aria-hidden="true">
        🛡
      </span>
      {text}
    </span>
  );
}
