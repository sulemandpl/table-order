// U6 Specials screen (US5.1, staff side of US5.3 and US5.4; BR15.1 to BR15.7, BR16.2): the "★ Specials" staff tab,
// behind U5's sign-in. States: Loading, Choosing, Launching, Running, Ending and LoadFailed (functional-spec).
// Staff pick one of the special dishes, set the time and portions, and launch it; while it runs the screen shows
// the time left, the portions left and how many were ordered, live from the staff stream, with "End special now"
// behind one confirmation [Q1]. Failed calls show their message and change nothing (BR15.7).
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { formatUsd } from '../../../api/client.ts';
import { allergenName, normaliseAllergens } from '../../../allergies/allergyStore.ts';
import { useShellEvents } from '../../../shell/ShellContext.tsx';
import {
  MINUTES_HINT,
  PORTIONS_HINT,
  alreadyRunningText,
  endQuestion,
  initialDraft,
  launchLabel,
  serverFieldError,
  validateDraft,
  type DraftField,
  type FieldErrors,
  type LaunchDraft,
} from '../../../specials/launchDraft.ts';
import { endSpecial, getSpecials, launchSpecial, runningFromRefusal, type SpecialRun } from '../../../specials/specialsApi.ts';
import { countdownLabel, countdownText, remainingSeconds, runStats } from '../../../specials/specialView.ts';
import type { MenuItem } from '../../diner/parts/menuView.ts';
import './SpecialsScreen.css';

type View = { state: 'loading' } | { state: 'failed'; message: string } | { state: 'choosing' } | { state: 'running'; run: SpecialRun };
type Message = { title?: string; text: string };

const CATEGORY_NAMES: Record<string, string> = { starters: 'Starters', mains: 'Mains', desserts: 'Desserts', drinks: 'Drinks' };

function dishFacts(dish: MenuItem): string[] {
  const facts = [CATEGORY_NAMES[dish.categoryId] ?? dish.categoryId, formatUsd(dish.priceCents)];
  if (dish.prepMinutes) facts.push(`${dish.prepMinutes} min`);
  const allergens = normaliseAllergens(dish.allergens ?? []);
  if (allergens.length > 0) facts.push(allergens.map(allergenName).join(' · '));
  return facts;
}

function ErrorNotice({ message, testId, children }: { message: Message; testId: string; children?: ReactNode }) {
  return (
    <div className="notice notice-error u6-sp-notice" role="alert" data-testid={testId}>
      <span className="ico" aria-hidden="true">
        ⚠️
      </span>
      <div>
        {message.title && <strong>{message.title}</strong>}
        <p>{message.text}</p>
        {children}
      </div>
    </div>
  );
}

/** BR15.6 [Q1]: "End <name> now?" with "Keep running" first in focus; Escape is "Keep running". */
function EndDialog({ name, ending, onKeep, onEnd }: { name: string; ending: boolean; onKeep: () => void; onEnd: () => void }) {
  const dialog = useRef<HTMLDivElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    keep.current?.focus();
  }, []);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!ending) onKeep();
      return;
    }
    if (event.key !== 'Tab') return;
    const buttons = Array.from(dialog.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? []);
    if (buttons.length === 0) {
      event.preventDefault();
      return;
    }
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };
  return (
    <div className="scrim" data-testid="end-scrim">
      <div
        ref={dialog}
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="u6-end-title"
        data-testid="end-dialog"
        onKeyDown={onKeyDown}
      >
        <h2 id="u6-end-title">{endQuestion(name)}</h2>
        <div className="actions">
          <button ref={keep} className="btn btn-secondary" type="button" disabled={ending} data-testid="end-keep" onClick={onKeep}>
            Keep running
          </button>
          <button className="btn btn-danger" type="button" disabled={ending} data-testid="end-confirm" onClick={onEnd}>
            {ending ? 'Ending…' : 'End it'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SpecialsScreen() {
  const [view, setView] = useState<View>({ state: 'loading' });
  const [dishes, setDishes] = useState<MenuItem[]>([]);
  const [draft, setDraft] = useState<LaunchDraft | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<Message | null>(null);
  const [busy, setBusy] = useState<Message | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [ending, setEnding] = useState(false);
  const [status, setStatus] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const sendingRef = useRef(false);
  const endingRef = useRef(false);
  const request = useRef(0);
  const minutesInput = useRef<HTMLInputElement>(null);
  const portionsInput = useRef<HTMLInputElement>(null);
  const endButton = useRef<HTMLButtonElement>(null);
  const viewRef = useRef(view);
  viewRef.current = view;

  const showRunning = useCallback((run: SpecialRun) => {
    setNow(Date.now());
    setView({ state: 'running', run });
  }, []);

  const backToChoosing = useCallback((message?: string) => {
    setConfirming(false);
    setView({ state: 'choosing' });
    if (message) setStatus(message);
  }, []);

  // BR15.2, BR15.5: GET /api/specials at once and on every stream.reload (a reconnect reads it again).
  const load = useCallback(async () => {
    const id = ++request.current;
    if (viewRef.current.state === 'failed') setView({ state: 'loading' });
    const result = await getSpecials();
    if (id !== request.current) return;
    if (!result.ok) {
      if (result.code === 'SIGN_IN_REQUIRED') return; // the staff shell shows the PIN screen
      if (viewRef.current.state === 'loading' || viewRef.current.state === 'failed') setView({ state: 'failed', message: result.message });
      else setNotice({ text: result.message });
      return;
    }
    setDishes(result.value.dishes);
    setDraft((current) => current ?? initialDraft(result.value.dishes));
    if (result.value.running) showRunning(result.value.running);
    else if (viewRef.current.state !== 'choosing') setView({ state: 'choosing' });
  }, [showRunning]);

  useEffect(() => {
    void load();
    return () => {
      request.current += 1;
    };
  }, [load]);

  useShellEvents((message) => {
    if (message.type === 'stream.reload') {
      void load();
      return;
    }
    if (!('data' in message)) return;
    const current = viewRef.current;
    if (message.type === 'special.launched') {
      const run = (message.data as { run?: SpecialRun }).run;
      if (run && typeof run.runId === 'string') showRunning(run);
    } else if (message.type === 'special.portions_changed' && current.state === 'running') {
      const { runId, left } = message.data as { runId?: unknown; left?: unknown };
      if (runId === current.run.runId && typeof left === 'number') setView({ state: 'running', run: { ...current.run, left } });
    } else if (message.type === 'special.ended' && current.state === 'running') {
      const { runId } = message.data as { runId?: unknown };
      if (runId === current.run.runId) {
        setBusy(null);
        backToChoosing(`${current.run.name} has ended.`);
      }
    }
  });

  // BR15.5: "Time left" ticks each second; at 0:00 the screen goes back to choosing.
  const running = view.state === 'running' ? view.run : null;
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);
  const secondsLeft = running ? remainingSeconds(running.endsAt, now) : 0;
  useEffect(() => {
    if (running && (secondsLeft <= 0 || running.left <= 0)) {
      setBusy(null);
      backToChoosing(`${running.name} has ended.`);
    }
  }, [running, secondsLeft, backToChoosing]);

  const picked = dishes.find((dish) => dish.id === draft?.itemId) ?? null;

  const focusField = (field: DraftField | null) => {
    if (field === 'minutes') minutesInput.current?.focus();
    else if (field === 'portions') portionsInput.current?.focus();
  };

  const change = (field: DraftField, value: string) => {
    if (!draft) return;
    const next = { ...draft, [field]: value };
    setDraft(next);
    // BR15.3: once an error shows, the fields are checked again as they change.
    if (Object.keys(errors).length > 0) {
      const check = validateDraft(next);
      setErrors(check.ok ? {} : check.errors);
    }
  };

  // BR15.3, BR15.4: ranges checked first; one launch per press; the button is disabled while it is sent.
  const launch = async () => {
    if (!draft || sendingRef.current) return;
    const check = validateDraft(draft);
    if (!check.ok) {
      setErrors(check.errors);
      focusField(check.firstField);
      return;
    }
    setErrors({});
    setNotice(null);
    setBusy(null);
    sendingRef.current = true;
    setSending(true);
    const result = await launchSpecial(check.values);
    sendingRef.current = false;
    setSending(false);
    if (result.ok) {
      setStatus(`${result.value.name} is running on every Menu.`);
      showRunning(result.value);
      return;
    }
    if (result.code === 'SIGN_IN_REQUIRED') return;
    if (result.code === 'SPECIAL_ALREADY_RUNNING') {
      const other = runningFromRefusal(result);
      setBusy(alreadyRunningText(other?.name ?? result.message.replace(/ is already running\.?$/, ''), picked?.name ?? 'The special'));
      if (other) showRunning(other);
      else void load();
      return;
    }
    if (result.code === 'VALIDATION_FAILED') {
      const fieldErrors = serverFieldError(result.details, result.message);
      if (fieldErrors) {
        setErrors(fieldErrors);
        focusField(fieldErrors.minutes ? 'minutes' : 'portions');
        return;
      }
    }
    setNotice({ text: result.message });
  };

  // BR15.6: "End it" sends DELETE once; 200, or SPECIAL_NOT_RUNNING because it just ended anyway, ends it.
  const end = async () => {
    if (!running || endingRef.current) return;
    endingRef.current = true;
    setEnding(true);
    setNotice(null);
    const result = await endSpecial();
    endingRef.current = false;
    setEnding(false);
    if (result.ok || result.code === 'SPECIAL_NOT_RUNNING') {
      setBusy(null);
      backToChoosing(`${running.name} has ended.`);
      return;
    }
    setConfirming(false);
    if (result.code !== 'SIGN_IN_REQUIRED') setNotice({ text: result.message });
  };

  return (
    <div className="u6-specials" data-testid="specials-screen" aria-busy={view.state === 'loading' ? 'true' : undefined}>
      <p className="sr-only" role="status" data-testid="specials-status">
        {status}
      </p>

      {view.state === 'loading' && (
        <p className="u6-sp-loading" role="status" data-testid="specials-loading">
          Loading the specials…
        </p>
      )}

      {view.state === 'failed' && (
        <ErrorNotice message={{ title: "We couldn't load the specials", text: view.message }} testId="specials-load-failed">
          <button className="btn btn-secondary u6-sp-retry" type="button" data-testid="specials-retry" onClick={() => void load()}>
            Try again
          </button>
        </ErrorNotice>
      )}

      {busy && <ErrorNotice message={busy} testId="specials-busy" />}
      {notice && <ErrorNotice message={notice} testId="specials-notice" />}

      {view.state === 'choosing' && draft && (
        <>
          <div className="page-head">
            <div>
              <h2>Launch a chef's special</h2>
              <p>It appears on every open Menu within 2 seconds, with a countdown and the portions left. One special runs at a time.</p>
            </div>
          </div>
          <div className="sp-grid" role="radiogroup" aria-label="Special dishes" data-testid="special-dishes">
            {dishes.map((dish) => {
              const isPicked = dish.id === draft.itemId;
              return (
                <button
                  key={dish.id}
                  className={`sp-card${isPicked ? ' picked' : ''}`}
                  type="button"
                  role="radio"
                  aria-checked={isPicked ? 'true' : 'false'}
                  data-testid={`special-dish-${dish.id}`}
                  onClick={() => setDraft({ ...draft, itemId: dish.id })}
                >
                  <div className="art" aria-hidden="true">
                    {dish.image}
                  </div>
                  <h3>{dish.name}</h3>
                  <p className="desc">{dish.description}</p>
                  <div className="facts">
                    {dishFacts(dish).map((fact) => (
                      <span key={fact} className="fact">
                        {fact}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
          <form
            className="launch"
            aria-label={picked ? `Launch ${picked.name}` : 'Launch a special'}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void launch();
            }}
          >
            <div className={`field${errors.minutes ? ' err' : ''}`}>
              <label htmlFor="u6-sp-minutes">How long it runs</label>
              <input
                ref={minutesInput}
                id="u6-sp-minutes"
                type="number"
                inputMode="numeric"
                min={5}
                max={120}
                value={draft.minutes}
                aria-invalid={errors.minutes ? 'true' : undefined}
                aria-describedby="u6-sp-minutes-hint"
                data-testid="special-minutes"
                onChange={(event) => change('minutes', event.target.value)}
              />
              <div className="hint" id="u6-sp-minutes-hint" role={errors.minutes ? 'alert' : undefined} data-testid="special-minutes-hint">
                {errors.minutes ?? MINUTES_HINT}
              </div>
            </div>
            <div className={`field${errors.portions ? ' err' : ''}`}>
              <label htmlFor="u6-sp-portions">How many portions</label>
              <input
                ref={portionsInput}
                id="u6-sp-portions"
                type="number"
                inputMode="numeric"
                min={1}
                max={99}
                value={draft.portions}
                aria-invalid={errors.portions ? 'true' : undefined}
                aria-describedby="u6-sp-portions-hint"
                data-testid="special-portions"
                onChange={(event) => change('portions', event.target.value)}
              />
              <div className="hint" id="u6-sp-portions-hint" role={errors.portions ? 'alert' : undefined} data-testid="special-portions-hint">
                {errors.portions ?? PORTIONS_HINT}
              </div>
            </div>
            <button className="btn btn-primary" type="submit" disabled={sending || !picked} aria-busy={sending ? 'true' : undefined} data-testid="special-launch">
              {picked ? launchLabel(picked.name) : 'Launch'}
            </button>
          </form>
        </>
      )}

      {running && (
        <>
          <section className="running" aria-labelledby="u6-run-name" data-testid="special-running" data-run={running.runId}>
            <div className="art" aria-hidden="true">
              {dishes.find((dish) => dish.id === running.itemId)?.image ?? '★'}
            </div>
            <div>
              <div className="ribbon">★ Running now · on every Menu</div>
              <h3 id="u6-run-name" data-testid="special-running-name">
                {running.name}
              </h3>
              <div className="big-stats">
                <div className="stat">
                  <strong role="timer" aria-label={countdownLabel(secondsLeft)} data-testid="special-time-left">
                    {countdownText(secondsLeft)}
                  </strong>
                  <span>Time left</span>
                </div>
                <div className="stat">
                  <strong data-testid="special-portions-left">{running.left}</strong>
                  <span>{runStats(running).portionsLabel}</span>
                </div>
                <div className="stat">
                  <strong data-testid="special-ordered">{runStats(running).ordered}</strong>
                  <span>Ordered</span>
                </div>
              </div>
            </div>
            <div className="u6-sp-end">
              <button ref={endButton} className="btn btn-secondary u6-sp-end-btn" type="button" disabled={ending} data-testid="special-end" onClick={() => setConfirming(true)}>
                End special now
              </button>
            </div>
          </section>
        </>
      )}

      {confirming && running && (
        <EndDialog
          name={running.name}
          ending={ending}
          onKeep={() => {
            setConfirming(false);
            requestAnimationFrame(() => endButton.current?.focus());
          }}
          onEnd={() => void end()}
        />
      )}
    </div>
  );
}
