// The Menu screen (U2; US1.1 to US1.3; BR1.1 to BR1.7, BR4.x; contract C6): the categories with their item cards,
// the sticky category pills in the shell's header, "+ Add", live sold-out marks and the "View cart" bar in the dock.
// v2 (U5; US3.1, US3.2; BR3.4, BR3.5, BR11.1): the options sheet, the 12-line limit, the menu-top slot and the
// cart-add-notice gate.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { LINE_LIMIT_TEXT, LINE_LIMIT_TITLE, cartCount, getCartStore, useCart } from '../../cart/cartStore.ts';
import { hasOptions } from '../../menu/optionsView.ts';
import { Slot, cartAddNotice } from '../../slots/Slot.tsx';
import type { CartAddNotice } from '../../slots/slotRegistry.ts';
import { CartAddDialog } from './parts/CartAddDialog.tsx';
import { OptionsSheet } from './parts/OptionsSheet.tsx';
import type { ScreenProps } from '../../shell/DinerShell.tsx';
import { HeaderSlot } from '../../shell/ShellContext.tsx';
import { Announcer, Notice, prefersReducedMotion } from './parts/common.tsx';
import { CartSummaryBar, CategoryPills, MenuItemCard, SkeletonCards, SkeletonPills } from './parts/menuParts.tsx';
import { activeCategoryIndex, addedAnnouncement, groupMenu, quantities, summaryBar, type MenuItem } from './parts/menuView.ts';
import { cartLocked } from './parts/placeOrder.ts';
import { useMenu } from './parts/useMenu.tsx';
import { useRunningSpecial } from '../../specials/useRunningSpecial.ts';
import { shiftForSpecialPill } from '../../specials/specialView.ts';
import './MenuScreen.css';

/** U6 (BR13.6): the "★ Special" pill that leads the category pills while a special runs. */
const SPECIAL_PILL = { id: 'special', name: '★ Special' };

/** How long after a pill press the pressed pill stays filled while the page scrolls to it. */
const PILL_LOCK_MS = 1200;

function headerBottom(): number {
  const header = document.querySelector('[data-testid="diner-header"]');
  return header ? header.getBoundingClientRect().bottom : 0;
}

export default function MenuScreen({ tableId = 0 }: ScreenProps) {
  const { load, items, retry } = useMenu();
  const cart = useCart(tableId);
  const [announcement, setAnnouncement] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [sheetItem, setSheetItem] = useState<MenuItem | null>(null);
  const [limitNotice, setLimitNotice] = useState(false);
  const [gate, setGate] = useState<{ notice: CartAddNotice; proceed: () => void } | null>(null);
  const sections = useRef<Array<HTMLElement | null>>([]);
  const pillLock = useRef<{ index: number; until: number } | null>(null);

  const categories = useMemo(() => (load.state === 'ok' ? groupMenu(load.menu) : []), [load]);
  const inCart = useMemo(() => quantities(cart.lines), [cart.lines]);
  const bar = summaryBar(cart.lines, items);

  // U6 (BR13.1, BR13.6): one owner for the running special: the card and the "★ Special" pill share this answer.
  const special = useRunningSpecial(load.state === 'ok' ? load.menu : null);
  const hasSpecial = special !== null;
  const offset = hasSpecial ? 1 : 0;
  const pills = useMemo(() => (hasSpecial ? [SPECIAL_PILL, ...categories] : categories), [hasSpecial, categories]);
  const specialFocus = useRef(false);
  const shownSpecial = useRef<{ runId: string; name: string } | null>(null);
  useEffect(() => {
    const before = shownSpecial.current;
    if (special && before?.runId !== special.runId) {
      setAnnouncement(`Chef's special: ${special.item.name}. ${special.left} left.`);
    } else if (!special && before) {
      // BR13.4: the end is announced once; focus that was inside the card moves to the first category pill.
      setAnnouncement(`The chef's special ${before.name} has ended.`);
      const active = document.activeElement;
      if (specialFocus.current && (!active || active === document.body)) {
        document.querySelector<HTMLElement>('[data-testid="category-pills"] .pill')?.focus();
      }
      specialFocus.current = false;
    }
    shownSpecial.current = special ? { runId: special.runId, name: special.item.name } : null;
  }, [special]);
  // BR13.6: when the "★ Special" pill comes or goes in front of the categories already shown, the highlight
  // moves with them, so the same category stays filled.
  const pillsHadSpecial = useRef<boolean | null>(null);
  useLayoutEffect(() => {
    if (categories.length === 0) return;
    const had = pillsHadSpecial.current;
    pillsHadSpecial.current = hasSpecial;
    if (had === null || had === hasSpecial) return;
    setActiveIndex((index) => shiftForSpecialPill(index, had, hasSpecial));
    if (pillLock.current) pillLock.current = { ...pillLock.current, index: shiftForSpecialPill(pillLock.current.index, had, hasSpecial) };
  }, [hasSpecial, categories.length]);

  // BR1.2: the filled pill follows the scroll position.
  const updateActive = useCallback(() => {
    const lock = pillLock.current;
    if (lock && Date.now() < lock.until) {
      setActiveIndex(lock.index);
      return;
    }
    pillLock.current = null;
    const tops = sections.current.slice(0, pills.length).map((section) => section?.getBoundingClientRect().top ?? Infinity);
    const root = document.documentElement;
    const atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY >= root.scrollHeight - 4;
    const index = activeCategoryIndex(tops, headerBottom() + 4, atEnd);
    if (index >= 0) setActiveIndex(index);
  }, [pills.length]);

  useEffect(() => {
    if (pills.length === 0) return undefined;
    updateActive();
    const release = () => {
      pillLock.current = null;
    };
    window.addEventListener('scroll', updateActive, { passive: true });
    window.addEventListener('resize', updateActive);
    window.addEventListener('wheel', release, { passive: true });
    window.addEventListener('touchstart', release, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateActive);
      window.removeEventListener('resize', updateActive);
      window.removeEventListener('wheel', release);
      window.removeEventListener('touchstart', release);
    };
  }, [pills.length, updateActive]);

  const selectCategory = (index: number) => {
    const section = sections.current[index];
    if (!section) return;
    pillLock.current = { index, until: Date.now() + PILL_LOCK_MS };
    setActiveIndex(index);
    const top = window.scrollY + section.getBoundingClientRect().top - headerBottom();
    window.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
    (section.querySelector<HTMLElement>('h2') ?? section).focus({ preventScroll: true });
  };

  // BR2.8: while an order is being sent from this table's cart, "+ Add" does nothing.
  const locked = cartLocked(cart);

  /** BR3.4, BR3.5, BR11.1: the cart-add-notice gate, then the cart; a 13th line is refused with the reason. */
  const addToCart = (item: MenuItem, choiceIds: string[] | undefined, quantity: number) => {
    if (cartLocked(getCartStore().get(tableId))) return;
    const lines = [{ itemId: item.id, quantity, choiceIds }];
    const add = () => {
      const result = getCartStore().addLine(tableId, item.id, choiceIds, quantity);
      if (result.added) {
        setLimitNotice(false);
        setAnnouncement(addedAnnouncement(item.name, cartCount(result.state.lines)));
      } else if (result.reason === 'line-limit') {
        setLimitNotice(true);
        setAnnouncement(LINE_LIMIT_TITLE);
      }
    };
    const notice = cartAddNotice(lines, { tableId, action: 'add' });
    if (notice) setGate({ notice, proceed: add });
    else add();
  };

  // BR3.4: "+ Add" adds a dish without options at once; a dish with options opens the sheet.
  const onAdd = (item: MenuItem) => {
    if (cartLocked(getCartStore().get(tableId))) return;
    if (hasOptions(item)) setSheetItem(item);
    else addToCart(item, undefined, 1);
  };

  return (
    <section className="u2-menu" data-testid="screen-menu" aria-label="Menu" aria-busy={load.state === 'loading' ? 'true' : undefined}>
      <HeaderSlot name="below">
        {load.state === 'ok' ? (
          <CategoryPills categories={pills} activeIndex={Math.min(activeIndex, Math.max(0, pills.length - 1))} onSelect={selectCategory} />
        ) : load.state === 'loading' ? (
          <SkeletonPills />
        ) : null}
      </HeaderSlot>

      {load.state === 'loading' && (
        <div data-testid="menu-loading">
          <p className="sr-only" role="status">
            Loading the menu…
          </p>
          <SkeletonCards />
        </div>
      )}

      {load.state === 'failed' && (
        <Notice kind="error" icon="⚠️" title="We couldn't load the menu" text={load.message} testId="menu-load-failed">
          <button type="button" className="btn btn-secondary u2-retry" data-testid="retry-menu" onClick={retry}>
            Try again
          </button>
        </Notice>
      )}

      {limitNotice && (
        <div className="notice notice-info u5-limit-notice" role="status" data-testid="line-limit-notice">
          <span className="ico" aria-hidden="true">
            ℹ️
          </span>
          <div>
            <strong>{LINE_LIMIT_TITLE}</strong>
            <p>{LINE_LIMIT_TEXT}</p>
          </div>
        </div>
      )}

      {load.state === 'ok' && (
        <div
          className="u6-menu-top"
          id="cat-special"
          tabIndex={-1}
          ref={
            hasSpecial
              ? (element) => {
                  sections.current[0] = element;
                }
              : undefined
          }
          onFocus={() => {
            specialFocus.current = true;
          }}
          onBlur={(event) => {
            const next = event.relatedTarget as Node | null;
            if (next && !event.currentTarget.contains(next)) specialFocus.current = false;
          }}
        >
          <Slot name="menu-top" tableId={tableId} special={special} onAdd={onAdd} />
        </div>
      )}

      {load.state === 'ok' &&
        categories.map((category, index) => (
          <section
            key={category.id}
            className="cat"
            id={`cat-${category.id}`}
            aria-labelledby={`h-${category.id}`}
            data-testid={`category-${category.id}`}
            ref={(element) => {
              sections.current[index + offset] = element;
            }}
          >
            <h2 id={`h-${category.id}`} tabIndex={-1}>
              {category.name}
            </h2>
            {category.items.map((item) => (
              <MenuItemCard key={item.id} item={item} tableId={tableId} inCart={inCart.get(item.id) ?? 0} locked={locked} onAdd={onAdd} />
            ))}
          </section>
        ))}

      <Announcer text={announcement} testId="menu-announcer" />

      {sheetItem && (
        <OptionsSheet
          item={sheetItem}
          onClose={() => setSheetItem(null)}
          onAdd={(choiceIds, quantity) => {
            const item = sheetItem;
            setSheetItem(null);
            addToCart(item, choiceIds, quantity);
          }}
        />
      )}

      {gate && (
        <CartAddDialog
          notice={gate.notice}
          onConfirm={() => {
            const { proceed } = gate;
            setGate(null);
            proceed();
          }}
          onCancel={() => setGate(null)}
        />
      )}

      {/* The amount needs the menu's prices, so the bar waits for the menu. */}
      <HeaderSlot name="dock">{bar.visible && load.state === 'ok' && <CartSummaryBar tableId={tableId} meta={bar.meta} />}</HeaderSlot>
    </section>
  );
}
