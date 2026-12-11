// U6 Specials screen (US5.1; BR15.2 to BR15.4): the launch draft's defaults, its range checks and its words.
// Plain functions, so every rule is tested without a browser.

export const DEFAULT_MINUTES = 30;
export const DEFAULT_PORTIONS = 10;
export const MINUTES_RANGE = { min: 5, max: 120 } as const;
export const PORTIONS_RANGE = { min: 1, max: 99 } as const;
export const MINUTES_ERROR = 'The time must be 5 to 120 minutes.';
export const PORTIONS_ERROR = 'The portions must be 1 to 99.';
export const MINUTES_HINT = '5 to 120 minutes';
export const PORTIONS_HINT = '1 to 99';

/** What staff have chosen before Launch (entities: SpecialLaunchDraft); the fields keep what was typed. */
export interface LaunchDraft {
  itemId: string | null;
  minutes: string;
  portions: string;
}

export type DraftField = 'minutes' | 'portions';
export type FieldErrors = Partial<Record<DraftField, string>>;

export type DraftCheck =
  | { ok: true; values: { itemId: string; minutes: number; portions: number } }
  | { ok: false; errors: FieldErrors; firstField: DraftField | null };

/** BR15.2 [Q7]: the first special dish picked, 30 minutes and 10 portions. */
export function initialDraft(dishes: ReadonlyArray<{ id: string }>): LaunchDraft {
  return { itemId: dishes[0]?.id ?? null, minutes: String(DEFAULT_MINUTES), portions: String(DEFAULT_PORTIONS) };
}

/** A whole number written as digits only; anything else (empty, "2.5", "-3", "abc") is not one. */
export function wholeNumber(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,6}$/.test(trimmed)) return null;
  return Number(trimmed);
}

function inRange(text: string, range: { min: number; max: number }): number | null {
  const value = wholeNumber(text);
  return value !== null && value >= range.min && value <= range.max ? value : null;
}

/** BR15.3: 5 to 120 minutes and 1 to 99 portions, checked before anything is sent. */
export function validateDraft(draft: LaunchDraft): DraftCheck {
  const minutes = inRange(draft.minutes, MINUTES_RANGE);
  const portions = inRange(draft.portions, PORTIONS_RANGE);
  const errors: FieldErrors = {};
  if (minutes === null) errors.minutes = MINUTES_ERROR;
  if (portions === null) errors.portions = PORTIONS_ERROR;
  if (minutes === null || portions === null || draft.itemId === null) {
    return { ok: false, errors, firstField: errors.minutes ? 'minutes' : errors.portions ? 'portions' : null };
  }
  return { ok: true, values: { itemId: draft.itemId, minutes, portions } };
}

/** BR15.3: a VALIDATION_FAILED answer from the server, shown under the field it names. */
export function serverFieldError(details: Record<string, unknown> | undefined, message: string): FieldErrors | null {
  const field = details?.field;
  if (field === 'minutes') return { minutes: message };
  if (field === 'portions') return { portions: message };
  return null;
}

/** BR15.2: "★ Launch Truffle Tagliatelle" */
export function launchLabel(name: string): string {
  return `★ Launch ${name}`;
}

/** AC5.1.4: the notice when another special already runs. */
export function alreadyRunningText(runningName: string, pickedName: string): { title: string; text: string } {
  return {
    title: `${runningName} is already running`,
    text: `Only one special runs at a time. ${pickedName} was not launched.`,
  };
}

/** BR15.1: the confirmation before ending the special early [Q1]. */
export function endQuestion(name: string): string {
  return `End ${name} now? It leaves every Menu at once.`;
}
