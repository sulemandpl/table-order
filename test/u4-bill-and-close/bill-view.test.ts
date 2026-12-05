// The Table bill screen's logic (U4; BR3.2 to BR3.5): the four states, money, the "Still open" lines, the
// dialog text, and names holding markup kept as plain text.
import { describe, expect, it } from 'vitest';
import {
  ALL_FINISHED,
  NOTHING_REASON,
  OPEN_REASON,
  READY_REASON,
  buildBillView,
  confirmText,
  statusChip,
  stillOpenLines,
  type Bill,
} from '../../client/src/screens/staff/bill/billView.ts';
import { billOrder } from './fixtures.ts';

function bill(orders: ReturnType<typeof billOrder>[], extra: Partial<Bill> = {}): Bill {
  const listed = orders.filter((order) => order.status !== 'CANCELLED');
  const openOrders = listed.filter((o) => o.status === 'PENDING' || o.status === 'PREPARING').map((o) => o.number);
  return {
    tableId: 3,
    visitId: orders.length ? 'v-3' : null,
    orders: listed,
    totalCents: listed.reduce((sum, order) => sum + order.subtotalCents, 0),
    openOrders,
    orderCount: orders.length,
    canClose: orders.length > 0 && openOrders.length === 0,
    ...extra,
  };
}

const open17 = billOrder(17, 'PENDING', [['Lemon Cheesecake', 650, 2], ['Iced Coffee', 450, 1]]);
const prep14 = billOrder(14, 'PREPARING', [['Chicken Burger', 1350, 2]]);
const done9 = billOrder(9, 'COMPLETED', [['Garden Soup', 550, 1]]);

describe('bill view', () => {
  it('open orders: the cards, the "Still open" box, and Close table disabled (BR3.2, BR3.3)', () => {
    const view = buildBillView(bill([open17, prep14, done9]));
    expect(view.state).toBe('open-orders');
    expect(view.canClose).toBe(false);
    expect(view.reason).toBe(OPEN_REASON);
    expect(view.finished).toBeNull();
    expect(view.total).toBe('$50.00');
    expect(view.orders.map((order) => order.chip.text)).toEqual(['Pending · still open', 'Preparing · still open', 'Completed']);
    expect(view.summaryRows).toEqual([
      { number: 17, label: 'Order #17', amount: '$17.50' },
      { number: 14, label: 'Order #14', amount: '$27.00' },
      { number: 9, label: 'Order #9', amount: '$5.50' },
    ]);
  });

  it('nothing to close: no orders, Close table disabled with its reason (BR3.4)', () => {
    const view = buildBillView(bill([]));
    expect(view).toMatchObject({ state: 'nothing-to-close', canClose: false, reason: NOTHING_REASON, total: '$0.00', showEmpty: true });
    expect(view.orders).toEqual([]);
  });

  it('ready to close: every order finished (BR3.5)', () => {
    const view = buildBillView(bill([billOrder(11, 'COMPLETED', [['Chicken Burger', 1350, 1], ['Sparkling Water', 300, 1]])]));
    expect(view).toMatchObject({ state: 'ready-to-close', canClose: true, reason: READY_REASON, finished: ALL_FINISHED, total: '$16.50' });
  });

  it('all cancelled: no order cards, $0.00, and the table can close (BR3.2)', () => {
    const view = buildBillView(bill([billOrder(5, 'CANCELLED', [['Iced Coffee', 450, 2]])]));
    expect(view).toMatchObject({ state: 'all-cancelled', canClose: true, total: '$0.00', finished: ALL_FINISHED, showEmpty: false });
    expect(view.orders).toEqual([]);
  });

  it('shows money as "$x.xx" on every line, price and subtotal', () => {
    const [card] = buildBillView(bill([open17])).orders;
    expect(card.rows).toEqual([
      { name: 'Lemon Cheesecake', quantity: 2, price: '$6.50', amount: '$13.00' },
      { name: 'Iced Coffee', quantity: 1, price: '$4.50', amount: '$4.50' },
    ]);
    expect(card.subtotal).toBe('$17.50');
    expect(statusChip('CANCELLED')).toMatchObject({ text: 'Cancelled', open: false });
  });

  it('names each open order under "Still open" with its status (BR3.3)', () => {
    expect(stillOpenLines(bill([open17, prep14, done9]))).toEqual(['Order #17 is Pending', 'Order #14 is Preparing']);
    // an open order the list names but the bill does not carry still reads sensibly
    expect(stillOpenLines(bill([done9], { openOrders: [30] }))).toEqual(['Order #30 is still open']);
  });

  it('writes the dialog text with the table and its total (BR3.5)', () => {
    expect(confirmText(2, 1650)).toEqual({
      title: 'Close Table 2?',
      body: 'The bill of $16.50 is archived and Table 2 is reset for the next diner. Phones open at the table are cleared.',
    });
  });

  it('keeps names holding markup as plain text (BR4.2)', () => {
    const name = '<img src=x onerror=alert(1)> Soup';
    const [card] = buildBillView(bill([billOrder(3, 'COMPLETED', [[name, 500, 1]])])).orders;
    expect(card.rows[0].name).toBe(name);
  });
});
