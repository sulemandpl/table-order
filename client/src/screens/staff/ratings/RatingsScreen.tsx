// U9 Ratings screen (US10.2; BR28, BR30.1, BR30.4): the "Ratings" staff tab, behind U5's sign-in. "Today's
// ratings": "👍 Best today" and "👎 Worst today" (3 each, with each dish's score as a percentage) among the dishes
// rated at least twice today, or "Not enough ratings yet", then "Every rated dish today" with its counts. It reads
// GET /api/ratings/today on open, on ratings.saved for today's date and when the stream catches up (stream.reload),
// so a rating anywhere shows within 2 seconds (NFR1).
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, apiGet } from '../../../api/client.ts';
import { useShellEvents } from '../../../shell/ShellContext.tsx';
import { scorePercent } from '../../../ratings/ratingCard.ts';
import { dayLabel } from '../../../sales/salesView.ts';
import '../../../sales/sales.css';

interface DishScore {
  itemId: string;
  name: string;
  happy: number;
  neutral: number;
  unhappy: number;
  total: number;
  score: number;
  ranked: boolean;
}

interface TodayRatings {
  date: string;
  dishes: DishScore[];
  best: DishScore[];
  worst: DishScore[];
  enoughRatings: boolean;
}

type View = { state: 'loading' } | { state: 'ready'; today: TodayRatings } | { state: 'failed'; message: string };

const ratingsWord = (total: number) => `${total} ${total === 1 ? 'rating' : 'ratings'}`;

function RankList({ kind, dishes }: { kind: 'best' | 'worst'; dishes: DishScore[] }) {
  return (
    <ol className={`rank ${kind}`} data-testid={`ratings-${kind}`}>
      {dishes.map((dish, index) => (
        <li key={dish.itemId}>
          <span className="pos" aria-hidden="true">
            {index + 1}
          </span>
          <span>
            <strong>{dish.name}</strong>
            <br />
            <span className="age">{ratingsWord(dish.total)}</span>
          </span>
          <span className="score" aria-label={`score ${scorePercent(dish.score)}`}>
            {scorePercent(dish.score)}
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function RatingsScreen() {
  const [view, setView] = useState<View>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const request = useRef(0);
  const shownDate = useRef<string | null>(null);

  const load = useCallback((showLoading: boolean) => {
    request.current += 1;
    const mine = request.current;
    if (showLoading) setView({ state: 'loading' });
    apiGet<TodayRatings>('/api/ratings/today')
      .then((today) => {
        if (request.current !== mine) return;
        shownDate.current = today.date;
        setView({ state: 'ready', today });
      })
      .catch((error: unknown) => {
        if (request.current !== mine) return;
        console.error("Today's ratings could not be read:", error);
        setView({ state: 'failed', message: error instanceof ApiError ? error.message : "We couldn't load today's ratings." });
      });
  }, []);

  useEffect(() => {
    load(true);
  }, [load, attempt]);

  // BR30.4: a rating saved today, or the stream catching up, reads today's figures again.
  useShellEvents((message) => {
    if (message.type === 'stream.reload') {
      load(false);
      return;
    }
    if (message.type !== 'ratings.saved') return;
    // Only a rating for an earlier day than the one shown is ignored; one for a later day means the day has just
    // turned, and reading again moves the screen to it.
    const date = (message as { data?: { date?: unknown } }).data?.date;
    const earlier = typeof date === 'string' && shownDate.current !== null && date < shownDate.current;
    if (!earlier) load(false);
  });

  if (view.state === 'loading') {
    return (
      <div className="u9-staff u9-ratings" data-testid="ratings-screen" data-state="loading">
        <p className="sr-only" role="status">
          Loading…
        </p>
      </div>
    );
  }
  if (view.state === 'failed') {
    return (
      <div className="u9-staff u9-ratings" data-testid="ratings-screen" data-state="failed">
        <div className="notice notice-error" role="alert" data-testid="ratings-error">
          <span className="ico" aria-hidden="true">⚠️</span>
          <div>
            <strong>We couldn't load today's ratings</strong>
            <p>{view.message}</p>
            <button className="btn btn-secondary" type="button" data-testid="ratings-retry" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { today } = view;
  return (
    <div className="u9-staff u9-ratings" data-testid="ratings-screen" data-state="ready" data-enough={today.enoughRatings ? 'yes' : 'no'}>
      <div className="page-head">
        <div>
          <h2>Today's ratings · {dayLabel(today.date)}</h2>
          <p>Score = share of 😊 happy − share of ☹️ unhappy. Only dishes with at least 2 ratings today are ranked.</p>
        </div>
      </div>
      {today.enoughRatings ? (
        <div className="rank-wrap">
          <section className="panel" aria-labelledby="u9-best-h">
            <h3 id="u9-best-h">👍 Best today</h3>
            <p className="sub">Keep these going</p>
            <RankList kind="best" dishes={today.best} />
          </section>
          <section className="panel" aria-labelledby="u9-worst-h">
            <h3 id="u9-worst-h">👎 Worst today</h3>
            <p className="sub">Worth a look in the kitchen</p>
            <RankList kind="worst" dishes={today.worst} />
          </section>
        </div>
      ) : (
        <div className="notice notice-info" role="status" data-testid="ratings-not-enough">
          <span className="ico" aria-hidden="true">ℹ️</span>
          <div>
            <strong>Not enough ratings yet</strong>
            <p>Best and worst appear once at least 2 dishes have 2 or more ratings today.</p>
          </div>
        </div>
      )}
      <section className="panel" aria-labelledby="u9-all-h">
        <h3 id="u9-all-h">Every rated dish today</h3>
        <p className="sub">Counts of each smiley</p>
        <table className="data" data-testid="ratings-all">
          <thead>
            <tr>
              <th scope="col">Dish</th>
              <th scope="col" className="r">😊 Happy</th>
              <th scope="col" className="r">😐 Neutral</th>
              <th scope="col" className="r">☹️ Unhappy</th>
              <th scope="col" className="r">Ratings</th>
            </tr>
          </thead>
          <tbody>
            {today.dishes.length === 0 ? (
              <tr>
                <td colSpan={5} className="na">
                  No dish has been rated today yet.
                </td>
              </tr>
            ) : (
              today.dishes.map((dish) => (
                <tr key={dish.itemId} data-testid={`ratings-row-${dish.itemId}`}>
                  <th scope="row">{dish.name}</th>
                  <td className="r">{dish.happy}</td>
                  <td className="r">{dish.neutral}</td>
                  <td className="r">{dish.unhappy}</td>
                  <td className="r">
                    {dish.total}
                    {!dish.ranked && <span className="age"> (not ranked)</span>}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
