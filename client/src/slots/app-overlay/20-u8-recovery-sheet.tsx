// U8 recovery sheet (US6.2 to US6.5; BR22.2, BR25.1 to BR25.3, BR26.2) in U5's app-overlay mount point (C15), over
// every diner tab. The phone reads its table's offers for the open visit and follows recovery.* through the shell's
// live stream. The open offer that ends soonest shows in a bottom sheet (role alertdialog): "A dish in order #16 is
// off", the dish and why, the countdown, up to 3 alternatives safe for this phone's allergies with "Swap →",
// "Remove this dish", "Keep waiting" for a delayed dish, and what happens if nobody chooses. ⌄, a swipe down, the
// scrim or Escape folds it into a bar above the tab bar, which opens it again. An answer is sent once; when someone
// else at the table answered first, the phone says "Someone at your table already chose" and what was chosen.
// Focus is kept inside the sheet while it is open and given back when it folds; motion stops under reduced motion.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from 'react';
import { useAllergies } from '../../allergies/allergyStore.ts';
import { nextFocus } from '../../screens/diner/parts/Sheet.tsx';
import { HeaderSlot, useShellEvents } from '../../shell/ShellContext.tsx';
import { clockSpoken, clockText } from '../../recovery/lineWords.ts';
import {
  alternativeNote,
  currentOffer,
  dishText,
  filteredNote,
  foldBarText,
  headingText,
  ifNobodyText,
  noneFitText,
  openQueue,
  positionText,
  reasonText,
  shownAlternatives,
  subText,
  tableOffersStore,
  type Choice,
  type RecoveryOffer,
} from '../../recovery/tableOffers.ts';
import '../../recovery/recovery.css';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const SWIPE_PX = 60;
const NOTICE_MS = 8000;

/** The current time, every second while `active`. */
function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

/** The diner header's bottom edge, so the notice sits just under it. */
function useHeaderBottom(watch: unknown): number {
  const [bottom, setBottom] = useState(72);
  useLayoutEffect(() => {
    const header = document.querySelector<HTMLElement>('[data-testid="diner-header"]');
    if (header) setBottom(Math.max(0, Math.round(header.getBoundingClientRect().bottom)) + 8);
  }, [watch]);
  return bottom;
}

function choiceBusy(sending: { offerId: string; choice: Choice; itemId: string | null } | null, offer: RecoveryOffer, choice: Choice, itemId: string | null = null): boolean {
  return !!sending && sending.offerId === offer.offerId && sending.choice === choice && sending.itemId === itemId;
}

function RecoverySheet({
  offer,
  index,
  total,
  allergens,
  now,
  onFold,
  foldBar,
}: {
  offer: RecoveryOffer;
  index: number;
  total: number;
  allergens: readonly string[];
  now: number;
  onFold: () => void;
  foldBar: () => HTMLElement | null;
}) {
  const store = tableOffersStore(offer.tableId);
  const state = useSyncExternalStore(
    (listener) => store.subscribe(listener),
    () => store.get(),
  );
  const sheet = useRef<HTMLDivElement>(null);
  const fold = useRef(onFold);
  fold.current = onFold;
  const swipeFrom = useRef<number | null>(null);

  // Focus moves into the sheet when it opens, stays inside while it is open, and goes back when it folds.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    const root = sheet.current;
    (root?.querySelector<HTMLElement>('[data-autofocus]') ?? root?.querySelector<HTMLElement>(FOCUSABLE))?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (!root) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        fold.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const elements = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const active = document.activeElement as HTMLElement | null;
      const at = active ? elements.indexOf(active) : -1;
      const atEdge = at === -1 || (event.shiftKey ? at === 0 : at === elements.length - 1);
      const target = atEdge ? nextFocus(elements, at === -1 ? null : active, event.shiftKey) : null;
      if (target) {
        event.preventDefault();
        target.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      // Back to what opened it, or to the fold bar when that is gone.
      setTimeout(() => {
        if (sheet.current) return;
        const back = opener && document.contains(opener) && !opener.closest('[data-u8-sheet]') ? opener : foldBar();
        back?.focus();
      }, 0);
    };
    // foldBar is a stable lookup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When the shown offer changes (answered here or elsewhere), focus the new sheet's first choice.
  useEffect(() => {
    const root = sheet.current;
    if (root && !root.contains(document.activeElement)) (root.querySelector<HTMLElement>('[data-autofocus]') ?? root.querySelector<HTMLElement>(FOCUSABLE))?.focus();
  }, [offer.offerId]);

  const msLeft = Date.parse(offer.expiresAt) - now;
  const alternatives = shownAlternatives(offer, allergens, state.dropped[offer.offerId] ?? []);
  // "Dishes with milk or peanuts are left out, as you asked." only when this phone's allergies left one out.
  const filtered = offer.alternatives.some((alt) => alt.allergens.some((code) => allergens.includes(code as never)));
  const note = filtered ? filteredNote(allergens) : null;
  const position = positionText(index, total);
  const busy = state.sending !== null;
  const headingId = `u8-rec-title-${offer.offerId}`;
  const descId = `u8-rec-desc-${offer.offerId}`;
  const notice = state.notice && state.notice.tone === 'error' && state.notice.offerId === offer.offerId ? state.notice : null;

  const onPointerDown = (event: ReactPointerEvent) => {
    swipeFrom.current = event.clientY;
  };
  const onPointerUp = (event: ReactPointerEvent) => {
    if (swipeFrom.current !== null && event.clientY - swipeFrom.current > SWIPE_PX) fold.current();
    swipeFrom.current = null;
  };

  let autofocused = false;
  const autofocus = () => {
    if (autofocused) return {};
    autofocused = true;
    return { 'data-autofocus': true };
  };

  return (
    <div className="d-sheet-layer" data-u8-sheet="">
      <div className="sheet-scrim" onClick={() => fold.current()} data-testid="recovery-sheet-scrim" />
      <div
        className="sheet"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={headingId}
        aria-describedby={descId}
        data-testid="recovery-sheet"
        data-offer-id={offer.offerId}
        ref={sheet}
      >
        <div className="grab" aria-hidden="true" onPointerDown={onPointerDown} onPointerUp={onPointerUp} />
        <div className="sheet-head" onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
          <div>
            {position && (
              <p className="u8-position" data-testid="recovery-position">
                {position}
              </p>
            )}
            <h2 id={headingId} data-testid="recovery-title">
              {headingText(offer)}
            </h2>
            <p id={descId}>{subText(offer.kind)}</p>
          </div>
          <button className="close-x" type="button" aria-label="Fold this away for now" onClick={() => fold.current()} data-testid="recovery-fold">
            ⌄
          </button>
        </div>
        <div className="sheet-body">
          {notice && (
            <div className="notice notice-error u8-sheet-notice" role="alert" data-testid="recovery-error">
              <span className="ico" aria-hidden="true">
                ⚠️
              </span>
              <div>
                <strong>{notice.title}</strong>
                <p>{notice.text}</p>
              </div>
            </div>
          )}
          <div className="recover-head" data-testid="recovery-dish">
            <span className="ico" aria-hidden="true">
              {offer.kind === 'unavailable' ? '⚠️' : '⏳'}
            </span>
            <div>
              <strong>{dishText(offer.itemName, offer.options)}</strong>
              {reasonText(offer.kind)}
            </div>
            <span className="timer" role="timer" tabIndex={0} aria-label={`${clockSpoken(msLeft)} to choose`} data-testid="recovery-timer">
              {clockText(msLeft)}
            </span>
          </div>
          {alternatives.length > 0 && (
            <>
              <p className="u8-swap-title">Swap it for</p>
              {alternatives.map((alternative) => {
                const sending = choiceBusy(state.sending, offer, 'swap', alternative.itemId);
                const name = dishText(alternative.name, alternative.options);
                return (
                  <button
                    key={alternative.itemId}
                    className="alt"
                    type="button"
                    disabled={busy}
                    aria-busy={sending ? 'true' : undefined}
                    aria-label={`Swap for ${name}, ${alternativeNote(alternative, offer.unitPriceCents)}`}
                    onClick={() => void store.answer(offer, 'swap', alternative.itemId)}
                    data-testid={`recovery-swap-${alternative.itemId}`}
                    {...autofocus()}
                  >
                    <div className={`art ${offer.categoryId ?? ''}`.trim()} aria-hidden="true">
                      {alternative.image}
                    </div>
                    <div className="info">
                      <strong>{name}</strong>
                      <span>{alternativeNote(alternative, offer.unitPriceCents)}</span>
                    </div>
                    <span className="go">{sending ? 'Swapping…' : 'Swap →'}</span>
                  </button>
                );
              })}
            </>
          )}
          {alternatives.length === 0 && (
            <p className="filtered-note" data-testid="recovery-none">
              {noneFitText(offer.categoryId)}
            </p>
          )}
          {note && (
            <p className="filtered-note" data-testid="recovery-filtered">
              {note}
            </p>
          )}
          <div className="u8-choices">
            {offer.kind === 'delayed' && (
              <button
                className="btn btn-primary btn-block"
                type="button"
                disabled={busy}
                aria-busy={choiceBusy(state.sending, offer, 'wait') ? 'true' : undefined}
                onClick={() => void store.answer(offer, 'wait')}
                data-testid="recovery-wait"
                {...autofocus()}
              >
                {choiceBusy(state.sending, offer, 'wait') ? 'Sending…' : 'Keep waiting'}
              </button>
            )}
            <button
              className="btn btn-secondary btn-block"
              type="button"
              disabled={busy}
              aria-busy={choiceBusy(state.sending, offer, 'remove') ? 'true' : undefined}
              onClick={() => void store.answer(offer, 'remove')}
              data-testid="recovery-remove"
              {...autofocus()}
            >
              {choiceBusy(state.sending, offer, 'remove') ? 'Removing…' : 'Remove this dish'}
            </button>
          </div>
          <p className="filtered-note u8-ifnobody" data-testid="recovery-ifnobody">
            {ifNobodyText(offer.kind)}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function RecoveryOverlay({ tableId = 0, visitId = null }: { tableId?: number; visitId?: string | null }) {
  const store = tableOffersStore(tableId);
  const state = useSyncExternalStore(
    (listener) => store.subscribe(listener),
    () => store.get(),
  );
  const { allergens } = useAllergies();
  const queue = openQueue(state.offers);
  const now = useNow(queue.length > 0);
  const offer = currentOffer(state);
  const open = offer !== null && !state.folded;
  const infoNotice = state.notice && state.notice.tone === 'info' ? state.notice : null;
  const noticeTop = useHeaderBottom(infoNotice?.offerId ?? null);
  const foldBarRef = useRef<HTMLButtonElement | null>(null);
  const noticeRef = useRef<HTMLDivElement | null>(null);

  // As in my-orders.html chosen-elsewhere, the notice pushes the tab's content down rather than cover it: the
  // diner's main area is padded by its height while it shows (recovery.css, --u8-notice-space).
  useLayoutEffect(() => {
    const app = document.querySelector<HTMLElement>('.d-app');
    if (!app) return undefined;
    const height = noticeRef.current?.offsetHeight ?? 0;
    if (height > 0) app.style.setProperty('--u8-notice-space', `${height + 14}px`);
    else app.style.removeProperty('--u8-notice-space');
    return () => {
      app.style.removeProperty('--u8-notice-space');
    };
  }, [infoNotice]);

  useEffect(() => {
    store.setVisit(visitId ?? null);
  }, [store, visitId]);
  useShellEvents((message) => store.handle(message));

  // The "already chose" notice goes after 8 seconds, or when dismissed.
  useEffect(() => {
    if (!infoNotice) return undefined;
    const timer = setTimeout(() => store.dismissNotice(), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [infoNotice, store]);

  // A new offer is announced once, assertively (BR25.1).
  const [spoken, setSpoken] = useState('');
  useEffect(() => {
    if (!state.announce) return undefined;
    setSpoken(state.announce);
    store.clearAnnouncement();
    const timer = setTimeout(() => setSpoken(''), 3000);
    return () => clearTimeout(timer);
  }, [state.announce, store]);

  const index = offer ? queue.findIndex((queued) => queued.offerId === offer.offerId) : 0;
  const first = queue[0];
  const barMsLeft = first ? Date.parse(first.expiresAt) - now : 0;

  return (
    <>
      <div className="sr-only" aria-live="assertive" data-testid="recovery-announce">
        {spoken}
      </div>
      {infoNotice && (
        <div ref={noticeRef} className="notice notice-info u8-chose-notice" role="status" style={{ top: noticeTop }} data-testid="recovery-chosen">
          <span className="ico" aria-hidden="true">
            👥
          </span>
          <div>
            <strong>{infoNotice.title}</strong>
            <p>{infoNotice.text}</p>
          </div>
          <button className="close-x" type="button" aria-label="Dismiss" onClick={() => store.dismissNotice()} data-testid="recovery-chosen-dismiss">
            ✕
          </button>
        </div>
      )}
      {open && offer && (
        <RecoverySheet
          key={tableId}
          offer={offer}
          index={Math.max(0, index)}
          total={queue.length}
          allergens={allergens}
          now={now}
          onFold={() => store.fold()}
          foldBar={() => foldBarRef.current}
        />
      )}
      {queue.length > 0 && state.folded && (
        <HeaderSlot name="dock">
          <button
            ref={foldBarRef}
            className="fold-bar"
            type="button"
            aria-haspopup="dialog"
            onClick={() => store.open()}
            data-testid="recovery-fold-bar"
          >
            <span aria-hidden="true">{first?.kind === 'delayed' ? '⏳' : '⚠️'}</span>
            <span>{foldBarText(queue)}</span>
            <span className="t" role="timer" aria-label={`${clockSpoken(barMsLeft)} to choose`}>
              {clockText(barMsLeft)}
            </span>
          </button>
        </HeaderSlot>
      )}
    </>
  );
}
