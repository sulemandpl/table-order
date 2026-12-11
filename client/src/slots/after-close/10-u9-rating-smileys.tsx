// U9 rating smileys (US10.1; BR27.1 to BR27.5, BR31.2) in U5's after-close mount point (C15): inside the "This
// table was closed" card, one row per billed dish with "😊 Happy", "😐 Neutral" and "☹️ Unhappy" as buttons with
// aria-pressed. A tap shows at once and is saved with PUT (C17); a failed save puts the earlier choice back and
// shows the message. "Thanks! <n> of <m> dishes rated." follows the first tap. When rating is no longer allowed (a
// new visit opened at the table), the smileys go. Arrow keys move between a dish's smileys; Space or Enter picks.
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ApiError, apiGet, apiSend } from '../../api/client.ts';
import { getPhoneId } from '../../ratings/phoneId.ts';
import {
  GONE,
  LOADING,
  SMILEY_BUTTONS,
  failed,
  offered,
  saved,
  tap,
  thanksText,
  type CardState,
  type DishToRate,
  type Smiley,
} from '../../ratings/ratingCard.ts';
import '../../ratings/ratings.css';

const NOT_ALLOWED = 'RATING_NOT_ALLOWED';

function ratingsPath(tableId: number, visitId: string): string {
  return `/api/tables/${tableId}/visits/${encodeURIComponent(visitId)}/ratings`;
}

/** Arrow keys move focus between the smileys of one dish (interaction spec: SmileyRating). */
function onArrows(event: KeyboardEvent<HTMLDivElement>): void {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
  const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button'));
  const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (index < 0) return;
  event.preventDefault();
  const next =
    event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? (index + buttons.length - 1) % buttons.length : (index + 1) % buttons.length;
  buttons[next].focus();
}

export default function RatingSmileys({ tableId, closedVisitId }: { tableId: number; closedVisitId: string | null }) {
  const [card, setCard] = useState<CardState>(LOADING);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const phoneId = useRef<string | null>(null);
  phoneId.current ??= getPhoneId().id;
  const mounted = useRef(true);
  useEffect(() => {
    // Set back to true on every mount: StrictMode mounts, unmounts and mounts again in development.
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!closedVisitId) return undefined;
    let cancelled = false;
    setCard(LOADING);
    setLoadError(null);
    apiGet<{ dishes: DishToRate[] }>(`${ratingsPath(tableId, closedVisitId)}?phoneId=${encodeURIComponent(phoneId.current ?? '')}`)
      .then((answer) => {
        if (!cancelled) setCard(offered(answer.dishes));
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.code === NOT_ALLOWED) {
          setCard(GONE);
          return;
        }
        console.error('The dishes to rate could not be read:', error);
        setCard(GONE);
        setLoadError(error instanceof ApiError ? error.message : "We couldn't load the dishes to rate.");
      });
    return () => {
      cancelled = true;
    };
  }, [tableId, closedVisitId, attempt]);

  const rate = useCallback(
    (itemId: string, rating: Smiley) => {
      if (!closedVisitId) return;
      setCard((current) => (current.kind === 'offered' ? tap(current, itemId, rating) : current));
      apiSend('PUT', `${ratingsPath(tableId, closedVisitId)}/${encodeURIComponent(itemId)}`, { phoneId: phoneId.current, rating })
        .then(() => {
          if (mounted.current) setCard((current) => (current.kind === 'offered' ? saved(current, itemId, rating) : current));
        })
        .catch((error: unknown) => {
          if (!mounted.current) return;
          // Not allowed for the visit (a new visit opened): the smileys go. Not allowed for this dish or this
          // phone (details say which): the earlier choice comes back with the message.
          if (error instanceof ApiError && error.code === NOT_ALLOWED && !error.details) {
            setCard(GONE);
            return;
          }
          const message = error instanceof Error ? error.message : 'Your rating was not saved. Please try again.';
          setCard((current) => (current.kind === 'offered' ? failed(current, itemId, rating, message) : current));
        });
    },
    [tableId, closedVisitId],
  );

  if (!closedVisitId) return null;
  if (loadError) {
    return (
      <section className="u9-rate" data-testid="rating-card-failed">
        <p className="u9-rate-error" role="alert">
          {loadError}
        </p>
        <button className="btn btn-secondary" type="button" data-testid="rating-retry" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </button>
      </section>
    );
  }
  if (card.kind !== 'offered' || card.dishes.length === 0) return null;

  const thanks = thanksText(card.dishes);
  return (
    <section className="u9-rate" aria-labelledby="u9-rate-h" data-testid="rating-card">
      <h3 id="u9-rate-h">How was your meal?</h3>
      <p className="u9-rate-hint" role="status" data-testid="rating-thanks">
        {thanks ?? 'One tap per dish. You can change your mind.'}
      </p>
      {card.message && (
        <p className="u9-rate-error" role="alert" data-testid="rating-error">
          {card.message}
        </p>
      )}
      {card.dishes.map((dish) => (
        <div className="u9-rate-row" key={dish.itemId} data-testid={`rate-row-${dish.itemId}`}>
          <span className="u9-rate-name">{dish.name}</span>
          <div className="u9-smileys" role="group" aria-label={`Rate ${dish.name}`} onKeyDown={onArrows}>
            {SMILEY_BUTTONS.map((button) => (
              <button
                key={button.rating}
                type="button"
                className="u9-smiley"
                aria-pressed={dish.rating === button.rating}
                aria-label={`${dish.name}, ${button.word}`}
                data-testid={`rate-${dish.itemId}-${button.rating}`}
                onClick={() => rate(dish.itemId, button.rating)}
              >
                <span aria-hidden="true">{button.face}</span>
                <span className="lbl" aria-hidden="true">
                  {button.word}
                </span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
