// U6 Specials screen draft (US5.1; BR15.2 to BR15.4): defaults, range edges, the button's label, the
// "already running" notice and the end question.
import { describe, expect, it } from 'vitest';
import {
  alreadyRunningText,
  endQuestion,
  initialDraft,
  launchLabel,
  serverFieldError,
  validateDraft,
  wholeNumber,
} from '../../client/src/specials/launchDraft.ts';

const DISHES = [{ id: 'truffle-tagliatelle' }, { id: 'spiced-lamb-flatbread' }, { id: 'mango-passion-pavlova' }];

describe('Launch draft', () => {
  it('BR15.2: picks the first special dish, with 30 minutes and 10 portions', () => {
    expect(initialDraft(DISHES)).toEqual({ itemId: 'truffle-tagliatelle', minutes: '30', portions: '10' });
    expect(initialDraft([]).itemId).toBeNull();
  });

  it('BR15.3: minutes 4 and 121 are refused, 5 and 120 accepted', () => {
    const draft = initialDraft(DISHES);
    expect(validateDraft({ ...draft, minutes: '4' })).toEqual({ ok: false, errors: { minutes: 'The time must be 5 to 120 minutes.' }, firstField: 'minutes' });
    expect(validateDraft({ ...draft, minutes: '121' }).ok).toBe(false);
    expect(validateDraft({ ...draft, minutes: '5' })).toEqual({ ok: true, values: { itemId: 'truffle-tagliatelle', minutes: 5, portions: 10 } });
    expect(validateDraft({ ...draft, minutes: '120' }).ok).toBe(true);
  });

  it('BR15.3: portions 0 and 100 are refused, 1 and 99 accepted', () => {
    const draft = initialDraft(DISHES);
    expect(validateDraft({ ...draft, portions: '0' })).toEqual({ ok: false, errors: { portions: 'The portions must be 1 to 99.' }, firstField: 'portions' });
    expect(validateDraft({ ...draft, portions: '100' }).ok).toBe(false);
    expect(validateDraft({ ...draft, portions: '1' }).ok).toBe(true);
    expect(validateDraft({ ...draft, portions: '99' }).ok).toBe(true);
  });

  it('BR15.3: an empty or non-whole field is out of range; both errors show, focus goes to the first', () => {
    const check = validateDraft({ itemId: 'truffle-tagliatelle', minutes: '', portions: '2.5' });
    expect(check).toEqual({
      ok: false,
      errors: { minutes: 'The time must be 5 to 120 minutes.', portions: 'The portions must be 1 to 99.' },
      firstField: 'minutes',
    });
    expect(wholeNumber(' 30 ')).toBe(30);
    expect(wholeNumber('-3')).toBeNull();
    expect(wholeNumber('abc')).toBeNull();
    expect(validateDraft({ itemId: null, minutes: '30', portions: '10' })).toEqual({ ok: false, errors: {}, firstField: null });
  });

  it('BR15.3: a VALIDATION_FAILED answer is shown under the field the server names', () => {
    expect(serverFieldError({ field: 'minutes', min: 5, max: 120 }, 'The time must be 5 to 120 minutes.')).toEqual({ minutes: 'The time must be 5 to 120 minutes.' });
    expect(serverFieldError({ field: 'portions' }, 'The portions must be 1 to 99.')).toEqual({ portions: 'The portions must be 1 to 99.' });
    expect(serverFieldError({ field: 'itemId' }, 'itemId is required.')).toBeNull();
    expect(serverFieldError(undefined, 'x')).toBeNull();
  });

  it('BR15.2: the button reads "★ Launch <name>"', () => {
    expect(launchLabel('Truffle Tagliatelle')).toBe('★ Launch Truffle Tagliatelle');
  });

  it('AC5.1.4 and BR15.6: names the running special, and asks before ending it', () => {
    expect(alreadyRunningText('Truffle Tagliatelle', 'Mango Passion Pavlova')).toEqual({
      title: 'Truffle Tagliatelle is already running',
      text: 'Only one special runs at a time. Mango Passion Pavlova was not launched.',
    });
    expect(endQuestion('Truffle Tagliatelle')).toBe('End Truffle Tagliatelle now? It leaves every Menu at once.');
  });
});
