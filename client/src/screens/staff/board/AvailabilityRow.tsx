// One item in the Menu availability panel (U3; BR3.2): image, name, the sold-out switch and its word.
import { stateWord, switchOn, type AvailabilityItem } from './availability.ts';

export function AvailabilityRow({ item, onToggle }: { item: AvailabilityItem; onToggle: (itemId: string) => void }) {
  const saving = item.saving !== null;
  const on = switchOn(item);
  const errorId = `avail-error-${item.id}`;
  return (
    <div className="avail-item" data-testid={`avail-row-${item.id}`}>
      <div className="avail">
        <span className="nm">
          <span className="e" aria-hidden="true">
            {item.image}
          </span>
          {item.name}
        </span>
        <label className={`switch${saving ? ' saving' : ''}`}>
          <span className={`state ${saving ? 'busy' : on ? 'off' : 'on'}`} data-testid={`avail-state-${item.id}`}>
            {stateWord(item)}
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={on}
            disabled={saving}
            aria-label={`${item.name} sold out`}
            aria-describedby={item.error ? errorId : undefined}
            onChange={() => onToggle(item.id)}
            data-testid={`avail-switch-${item.id}`}
          />
          <span className="track" aria-hidden="true"></span>
        </label>
      </div>
      {item.error && (
        <p className="avail-error" role="alert" id={errorId} data-testid={errorId}>
          {item.error}
        </p>
      )}
    </div>
  );
}
