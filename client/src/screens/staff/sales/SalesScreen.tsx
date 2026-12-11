// U9 Sales screen (US11.1, US11.2; BR29, BR30.1 to BR30.3): the "Sales" staff tab, behind U5's sign-in.
// /staff/sales shows "Past visits and sales": the "Takings by day" chart (an image whose figures are all in the
// table; its bars are not links) above the "Day by day" table of the last 30 local days, newest first. The Day
// cell links to /staff/sales/<YYYY-MM-DD>, which lists that day's closed visits, with "← All days" back. A failed
// read shows its message with "Try again"; a refused date shows the 400's message with "← All days".
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ApiError, apiGet } from '../../../api/client.ts';
import { useShellEvents } from '../../../shell/ShellContext.tsx';
import {
  averageText,
  chartOf,
  dayCellText,
  dayLabel,
  money,
  rangeText,
  sellersText,
  timeText,
  todayOf,
  visitsHeading,
  type SalesDay,
  type SalesVisit,
} from '../../../sales/salesView.ts';
import '../../../sales/sales.css';

type View =
  | { state: 'loading' }
  | { state: 'days'; days: SalesDay[] }
  | { state: 'day'; date: string; visits: SalesVisit[]; takingsCents: number }
  | { state: 'failed'; message: string; backToDays: boolean };

/** The date part of /staff/sales/<date>, or null on /staff/sales. */
function dateFrom(pathname: string): string | null {
  const match = /^\/staff\/sales\/([^/]+)\/?$/.exec(pathname);
  return match ? decodeURIComponent(match[1]) : null;
}

function messageOf(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

function AllDaysLink() {
  return (
    <Link className="back" to="/staff/sales" data-testid="sales-all-days">
      <span aria-hidden="true">←</span>All days
    </Link>
  );
}

function TakingsChart({ days }: { days: SalesDay[] }) {
  const chart = chartOf(days, todayOf(days));
  return (
    <section className="panel chart" aria-labelledby="u9-chart-h" data-testid="sales-chart">
      <h3 id="u9-chart-h">Takings by day</h3>
      <p className="sub">{rangeText(days.map((day) => day.date))} · today is highlighted · the table below has every figure</p>
      <svg viewBox={`0 0 ${chart.width} ${chart.height}`} role="img" aria-label="Bar chart of takings for the last 30 days; the same figures are in the table below.">
        <line className="axis" x1="0" y1={chart.baseline} x2={chart.width} y2={chart.baseline} />
        {chart.bars.map((bar) => (
          <rect
            key={bar.date}
            className={bar.today ? 'bar today' : 'bar'}
            x={bar.x}
            y={bar.y}
            width={bar.width}
            height={bar.height}
            data-testid={bar.today ? 'sales-bar-today' : undefined}
          />
        ))}
        {chart.labels.map((label) => (
          <text key={label.x} x={label.x} y={chart.baseline + 18}>
            {label.text}
          </text>
        ))}
      </svg>
    </section>
  );
}

function DaysView({ days }: { days: SalesDay[] }) {
  const today = todayOf(days);
  return (
    <>
      <div className="page-head">
        <div>
          <h2>Past visits and sales</h2>
          <p>The last 30 days, by the restaurant's local day. A visit counts on the day its table was closed.</p>
        </div>
      </div>
      <TakingsChart days={days} />
      <section className="panel" aria-labelledby="u9-days-h">
        <h3 id="u9-days-h">Day by day</h3>
        <p className="sub">Newest first. Open a day to see its visits.</p>
        <table className="data" data-testid="sales-days">
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col" className="r">Visits</th>
              <th scope="col" className="r">Takings</th>
              <th scope="col">Best sellers</th>
              <th scope="col" className="r">Avg. order to Completed</th>
            </tr>
          </thead>
          <tbody>
            {days.map((day) => (
              <tr className="row-link" key={day.date} data-testid={`sales-row-${day.date}`}>
                <th scope="row">
                  <Link to={`/staff/sales/${day.date}`} data-testid={`sales-day-link-${day.date}`}>
                    {dayCellText(day.date, today)}
                  </Link>
                </th>
                <td className="r" data-testid="sales-visits">{day.visits}</td>
                <td className="r" data-testid="sales-takings">{money(day.takingsCents)}</td>
                <td className="sellers" data-testid="sales-sellers">{sellersText(day)}</td>
                <td className={day.avgMinutesToCompleted === null ? 'r na' : 'r'} data-testid="sales-average">
                  {averageText(day.avgMinutesToCompleted)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

function DayView({ date, visits, takingsCents }: { date: string; visits: SalesVisit[]; takingsCents: number }) {
  if (visits.length === 0) {
    return (
      <>
        <AllDaysLink />
        <div className="empty" data-testid="sales-no-visits">
          <div className="art" aria-hidden="true">📅</div>
          <h2>There were no visits that day</h2>
          <p>No table was closed on {dayLabel(date)}.</p>
          <Link className="btn btn-secondary" to="/staff/sales" data-testid="sales-back-to-days">
            Back to all days
          </Link>
        </div>
      </>
    );
  }
  return (
    <>
      <div className="page-head">
        <div>
          <AllDaysLink />
          <h2 data-testid="sales-day-title">
            {dayLabel(date)} · {visitsHeading(visits.length, takingsCents)}
          </h2>
          <p>Each table closed on {dayLabel(date)}, with its bill total.</p>
        </div>
      </div>
      <section className="panel" aria-label={`Visits on ${dayLabel(date)}`}>
        <table className="data" data-testid="sales-day-visits">
          <thead>
            <tr>
              <th scope="col">Table</th>
              <th scope="col">Opened</th>
              <th scope="col">Closed</th>
              <th scope="col" className="r">Total</th>
            </tr>
          </thead>
          <tbody>
            {visits.map((visit) => (
              <tr key={visit.visitId} data-testid={`sales-visit-${visit.visitId}`}>
                <th scope="row">Table {visit.tableId}</th>
                <td>{timeText(visit.openedAt)}</td>
                <td>{timeText(visit.closedAt)}</td>
                <td className="r">{money(visit.totalCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

export default function SalesScreen() {
  const { pathname } = useLocation();
  const date = dateFrom(pathname);
  const [view, setView] = useState<View>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const request = useRef(0);

  const load = useCallback(
    (showLoading: boolean) => {
      request.current += 1;
      const mine = request.current;
      if (showLoading) setView({ state: 'loading' });
      const done = (next: View) => {
        if (request.current === mine) setView(next);
      };
      if (date === null) {
        apiGet<{ days: SalesDay[] }>('/api/sales/days')
          .then((answer) => done({ state: 'days', days: answer.days }))
          .catch((error: unknown) => {
            console.error('The sales days could not be read:', error);
            done({ state: 'failed', message: messageOf(error, "We couldn't load the sales."), backToDays: false });
          });
      } else {
        apiGet<{ date: string; visits: SalesVisit[]; takingsCents: number }>(`/api/sales/days/${encodeURIComponent(date)}`)
          .then((answer) => done({ state: 'day', date: answer.date, visits: answer.visits, takingsCents: answer.takingsCents }))
          .catch((error: unknown) => {
            if (!(error instanceof ApiError && error.code === 'VALIDATION_FAILED')) console.error("The day's visits could not be read:", error);
            const refused = error instanceof ApiError && error.status === 400;
            done({ state: 'failed', message: messageOf(error, "We couldn't load that day's visits."), backToDays: refused });
          });
      }
    },
    [date],
  );

  useEffect(() => {
    load(true);
  }, [load, attempt]);

  // A table closing, or the stream catching up, refreshes the open page without a loading flash.
  useShellEvents((message) => {
    if (message.type === 'table.closed' || message.type === 'stream.reload') load(false);
  });

  return (
    <div className="u9-staff u9-sales" data-testid="sales-screen" data-state={view.state}>
      {view.state === 'loading' && (
        <p className="sr-only" role="status">
          Loading…
        </p>
      )}
      {view.state === 'failed' && (
        <div className="notice notice-error" role="alert" data-testid="sales-error">
          <span className="ico" aria-hidden="true">⚠️</span>
          <div>
            <strong>{view.backToDays ? "That day can't be opened" : "We couldn't load the sales"}</strong>
            <p>{view.message}</p>
            {view.backToDays ? (
              <AllDaysLink />
            ) : (
              <button className="btn btn-secondary" type="button" data-testid="sales-retry" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </button>
            )}
          </div>
        </div>
      )}
      {view.state === 'days' && <DaysView days={view.days} />}
      {view.state === 'day' && <DayView date={view.date} visits={view.visits} takingsCents={view.takingsCents} />}
    </div>
  );
}
