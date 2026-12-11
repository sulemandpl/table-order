// U5 slot registry and staff tabs (C15; BR11.1): fillers in file-name order, the cart-add-notice gate, and the
// staff tab bar found from screens/staff/tabs/.
import { describe, expect, it, vi } from 'vitest';
import { cartAddNotice, slotFillers } from '../../client/src/slots/Slot.tsx';
import { SLOT_NAMES, fillersFor, firstNotice, slotOf, type SlotModule } from '../../client/src/slots/slotRegistry.ts';
import { currentTab, staffTabs, tabsFrom } from '../../client/src/staff/staffTabs.ts';

const filler = (name: string): SlotModule => ({ default: () => name });

describe('Slots and staff tabs', () => {
  it('names the ten mount points and reads a slot from a filler path', () => {
    expect(SLOT_NAMES).toHaveLength(10);
    expect(SLOT_NAMES).toEqual(expect.arrayContaining(['menu-top', 'menu-card', 'cart-add-notice', 'app-overlay', 'my-orders-line', 'after-close', 'ticket-header', 'ticket-line', 'board-table', 'board-top']));
    expect(slotOf('./menu-card/10-u6-allergy-mark.tsx')).toBe('menu-card');
    expect(slotOf('/abs/client/src/slots/board-top/20-u7-chime.tsx')).toBe('board-top');
    expect(slotOf('./menu-card/readme.md')).toBeNull();
  });

  it('BR11.1: renders the fillers of one slot in file-name order and leaves other slots out', () => {
    const modules = {
      './menu-card/20-u8-b.tsx': filler('b'),
      './menu-card/10-u6-a.tsx': filler('a'),
      './menu-top/10-u6-special.tsx': filler('c'),
      './menu-card/30-u9-c.tsx': filler('d'),
    };
    expect(fillersFor(modules, 'menu-card').map((f) => f.file)).toEqual(['10-u6-a.tsx', '20-u8-b.tsx', '30-u9-c.tsx']);
    expect(fillersFor(modules, 'board-top')).toEqual([]);
  });

  it('BR11.1: the cart-add-notice gate answers the first notice found, or null when every check lets it through', () => {
    const lines = [{ itemId: 'iced-coffee', quantity: 1 }];
    const ctx = { tableId: 5, action: 'add' as const };
    const pass: SlotModule = { check: () => null };
    const warn: SlotModule = { check: (l) => ({ title: 'Check this dish', items: l.map((x) => x.itemId) }) };
    const later: SlotModule = { check: () => ({ title: 'later' }) };
    const fillers = [
      { file: '10-a.tsx', module: pass },
      { file: '15-none.tsx', module: {} },
      { file: '20-b.tsx', module: warn },
      { file: '30-c.tsx', module: later },
    ];
    expect(firstNotice(fillers, lines, ctx)).toEqual({ title: 'Check this dish', items: ['iced-coffee'] });
    expect(firstNotice([{ file: '10-a.tsx', module: pass }], lines, ctx)).toBeNull();
  });

  it('a broken check never blocks the diner: it is logged and skipped; U5 itself has no fillers', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken: SlotModule = {
      check: () => {
        throw new Error('boom');
      },
    };
    expect(firstNotice([{ file: '10-broken.tsx', module: broken }], [], { tableId: 1, action: 'place' })).toBeNull();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
    // U5 itself installs no filler; every installed one belongs to a later Unit (U6 onward), named NN-u<n>-…
    for (const name of SLOT_NAMES) for (const filler of slotFillers(name)) expect(filler.file).toMatch(/^\d+-u([6-9]|\d{2,})-/);
    // U6's own fillers, each in its slot
    const files = (name: (typeof SLOT_NAMES)[number]) => slotFillers(name).map((filler) => filler.file);
    expect(files('menu-card')).toContain('10-u6-allergy-mark.tsx');
    expect(files('cart-add-notice')).toContain('10-u6-allergy-warning.tsx');
    expect(files('menu-top')).toContain('10-u6-special-card.tsx');
    expect(files('app-overlay')).toContain('10-u6-ready-banner.tsx');
    expect(cartAddNotice([{ itemId: 'x', quantity: 1 }], { tableId: 1, action: 'add' })).toBeNull();
  });

  it('staff tabs: listed by order, a file without a tab left out, Kitchen first, and a page finds its tab', () => {
    const Screen = () => null;
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const tabs = tabsFrom({
      './30-sales.ts': { default: { label: 'Sales', path: '/staff/sales', order: 30, Screen } },
      './01-kitchen.ts': { default: { label: 'Kitchen board', path: '/staff', order: 1, Screen } },
      './bad.ts': { default: { label: 'x' } },
      './20-specials.ts': { default: { label: '★ Specials', path: '/staff/specials', order: 20, Screen } },
    });
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
    expect(tabs.map((t) => t.label)).toEqual(['Kitchen board', '★ Specials', 'Sales']);
    expect(currentTab(tabs, '/staff')?.label).toBe('Kitchen board');
    expect(currentTab(tabs, '/staff/tables/3')?.label).toBe('Kitchen board');
    expect(currentTab(tabs, '/staff/specials')?.label).toBe('★ Specials');
    expect(currentTab(tabs, '/table/5')).toBeNull();
    const real = staffTabs();
    // Kitchen board is U5's tab and comes first; later Units add theirs after it (U6: "★ Specials", order 2)
    expect([real[0].label, real[0].path, real[0].order]).toEqual(['Kitchen board', '/staff', 1]);
    for (const tab of real.slice(1)) expect(tab.order).toBeGreaterThan(1);
    expect(real.map((t) => [t.label, t.path, t.order])).toContainEqual(['★ Specials', '/staff/specials', 2]);
    expect(real[1]?.label).toBe('★ Specials');
  });
});
