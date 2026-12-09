// The staff PIN screen (mockup staff-pin; US1.2, US1.4, US1.5; BR1.3, BR1.5, BR1.8): shown in place of every
// staff page until this browser is signed in. Digits by keyboard or the keypad, at most 6; "Sign in" from 4.
// States: pin, typing, wrong (tries left), locked (counting down) and expired (a sign-in that ended).
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { PIN_MAX, digitsText, pinView, signIn, typed, type PinStage } from '../../staff/staffSession.ts';
import '../../styles/staff-additions.css';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', 'Backspace'] as const;

export function PinScreen({ expired, onSignedIn }: { expired: boolean; onSignedIn: () => void }) {
  const [digits, setDigits] = useState('');
  const [stage, setStage] = useState<PinStage>('pin');
  const [triesLeft, setTriesLeft] = useState(0);
  const [waitSeconds, setWaitSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
  }, []);

  // BR1.5: the wait counts down each second, then the keypad opens again.
  useEffect(() => {
    if (stage !== 'locked') return undefined;
    if (waitSeconds <= 0) {
      setStage('pin');
      input.current?.focus();
      return undefined;
    }
    const timer = setTimeout(() => setWaitSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [stage, waitSeconds]);

  const view = pinView({ stage, digits: digits.length, expired, triesLeft, waitSeconds, busy });

  const press = (key: string) => {
    if (view.keysDisabled || busy) return;
    const next = typed(digits, key);
    if (next === digits) return;
    setDigits(next);
    setFailure(null);
    setStage(next.length > 0 ? 'typing' : stage === 'wrong' ? 'wrong' : 'pin');
  };

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!view.canSubmit) return;
    setBusy(true);
    setFailure(null);
    const result = await signIn(digits);
    setBusy(false);
    setDigits('');
    switch (result.kind) {
      case 'signed-in':
        onSignedIn();
        return;
      case 'wrong':
        setTriesLeft(result.triesLeft);
        setStage('wrong');
        break;
      case 'wait':
        setWaitSeconds(result.waitSeconds);
        setStage('locked');
        break;
      case 'invalid':
      case 'failed':
        setStage('pin');
        setFailure(result.message);
        break;
    }
    input.current?.focus();
  };

  const message = failure ?? view.message;
  const messageClass = failure ? 'err' : view.messageKind === 'none' ? '' : view.messageKind;

  return (
    <main className="pin-page" id="main" data-testid="pin-screen" data-state={expired && stage === 'pin' ? 'expired' : stage}>
      <form className="pin-card" onSubmit={(event) => void submit(event)} noValidate>
        <div className="lock" aria-hidden="true">
          {view.icon}
        </div>
        <h1 data-testid="pin-title">{view.title}</h1>
        <p className="lead">{view.lead}</p>
        <label className="sr-only" htmlFor="staff-pin">
          Staff PIN
        </label>
        <input
          ref={input}
          className="pin-input"
          id="staff-pin"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={PIN_MAX}
          value={digits}
          disabled={view.keysDisabled}
          data-testid="pin-input"
          onChange={(event) => {
            const next = event.target.value.replace(/\D/g, '').slice(0, PIN_MAX);
            setDigits(next);
            setFailure(null);
            if (next.length > 0) setStage('typing');
          }}
        />
        <div className={`dots${stage === 'wrong' && digits.length === 0 ? ' shake' : ''}`} aria-hidden="true" data-testid="pin-dots">
          {Array.from({ length: PIN_MAX }, (_, index) => (
            <span key={index} className={index < digits.length ? 'on' : undefined} />
          ))}
        </div>
        <p
          className={`pin-msg${messageClass ? ` ${messageClass}` : ''}`}
          role={view.messageKind === 'wait' ? 'timer' : messageClass === 'err' ? 'alert' : undefined}
          aria-live="polite"
          data-testid="pin-message"
        >
          {message || <span className="sr-only">{digitsText(digits.length)}</span>}
        </p>
        <div className="keypad" role="group" aria-label="Number pad">
          {KEYS.map((key) => {
            const ghost = key === 'Clear' || key === 'Backspace';
            return (
              <button
                key={key}
                className={`key${ghost ? ' ghost' : ''}`}
                type="button"
                disabled={view.keysDisabled}
                aria-label={key === 'Backspace' ? 'Delete last digit' : key === 'Clear' ? 'Clear' : undefined}
                data-testid={`pin-key-${key === 'Backspace' ? 'back' : key.toLowerCase()}`}
                onClick={() => press(key)}
              >
                {key === 'Backspace' ? '⌫' : key}
              </button>
            );
          })}
        </div>
        <button className="btn btn-primary btn-block" type="submit" disabled={!view.canSubmit} aria-busy={busy ? 'true' : undefined} data-testid="pin-submit">
          Sign in
        </button>
      </form>
    </main>
  );
}
