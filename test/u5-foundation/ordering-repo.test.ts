// Ordering repository (U5): order_lines_v2 and line_options only, lines in the BR3.10 shape (C10; BR3.6, BR3.10).
import { describe, expect, it } from 'vitest';
import {
  getOrderRow,
  insertOrder,
  markLineRemoved,
  nextOrderNumber,
  openOrderRowsWithItem,
  toOrder,
  type NewLine,
} from '../../server/components/ordering/repository.ts';
import { useFreshApp } from './fixtures.ts';

const line = (overrides: Partial<NewLine> = {}): NewLine => ({
  itemId: 'chicken-burger',
  itemName: 'Chicken Burger',
  priceCents: 1350,
  unitPriceCents: 1350,
  quantity: 1,
  options: [],
  specialRunId: null,
  ...overrides,
});

describe('Ordering repository (U5)', () => {
  const app = useFreshApp('u5-ordering-repo');

  function write(lines: NewLine[], status: 'PENDING' | 'PREPARING' | 'COMPLETED' = 'PENDING') {
    const { ctx } = app();
    return ctx.withWriteTransaction((tx) => {
      const visitId = ctx.services.tables.getOrOpenVisit(tx, 4);
      const number = nextOrderNumber(tx);
      insertOrder(tx, { number, visitId, key: `repo-key-${number}-xxxxxxxx`, at: new Date().toISOString() }, lines);
      if (status !== 'PENDING') tx.run('UPDATE orders SET status = ? WHERE number = ?', status, number);
      return toOrder(tx, getOrderRow(tx, number)!);
    });
  }

  it('writes lines with their options and reads them in the C10 shape with v1\'s fields kept', () => {
    const order = write([
      line({
        unitPriceCents: 1500,
        options: [
          { choiceId: 'spice:hot', groupName: 'Spice level', choiceName: 'Hot', priceCents: 0 },
          { choiceId: 'extras:extra-cheese', groupName: 'Extras', choiceName: 'Extra cheese', priceCents: 150 },
        ],
        quantity: 2,
      }),
    ]);
    expect(order.lines[0]).toEqual({
      lineId: expect.any(String),
      itemId: 'chicken-burger',
      itemName: 'Chicken Burger',
      name: 'Chicken Burger',
      unitPriceCents: 1500,
      priceCents: 1350,
      quantity: 2,
      lineTotalCents: 3000,
      options: [
        { choiceId: 'spice:hot', groupName: 'Spice level', choiceName: 'Hot', priceCents: 0 },
        { choiceId: 'extras:extra-cheese', groupName: 'Extras', choiceName: 'Extra cheese', priceCents: 150 },
      ],
      state: 'active',
      removedReason: null,
      replacedBy: null,
    });
    expect(order.subtotalCents).toBe(3000);
  });

  it('keeps two lines of the same dish, each with its own id, in the order sent (BR3.6)', () => {
    const order = write([line(), line({ quantity: 3 })]);
    expect(order.lines.map((l) => l.quantity)).toEqual([1, 3]);
    expect(new Set(order.lines.map((l) => l.lineId)).size).toBe(2);
    const positions = app().ctx.withReadTransaction((tx) =>
      tx.all<{ position: number }>('SELECT position FROM order_lines_v2 WHERE order_number = ? ORDER BY position', order.number),
    );
    expect(positions.map((p) => p.position)).toEqual([1, 2]);
  });

  it('leaves a removed line out of the total, once', () => {
    const order = write([line(), line({ itemId: 'garden-soup', itemName: 'Garden Soup', priceCents: 550, unitPriceCents: 550 })]);
    const { ctx } = app();
    const at = new Date().toISOString();
    expect(ctx.withWriteTransaction((tx) => markLineRemoved(tx, order.lines[1].lineId, 'unavailable', at))).toBe(true);
    expect(ctx.withWriteTransaction((tx) => markLineRemoved(tx, order.lines[1].lineId, 'diner', at))).toBe(false);
    const after = ctx.withReadTransaction((tx) => toOrder(tx, getOrderRow(tx, order.number)!));
    expect(after.lines[1]).toMatchObject({ state: 'removed', removedReason: 'unavailable', lineTotalCents: 0 });
    expect(after.subtotalCents).toBe(1350);
  });

  it('refuses a swapped line without the line that replaced it (entity constraint)', () => {
    const order = write([line()]);
    const { ctx } = app();
    expect(() =>
      ctx.withWriteTransaction((tx) => markLineRemoved(tx, order.lines[0].lineId, 'swapped', new Date().toISOString(), null)),
    ).toThrow(/CHECK constraint failed/);
    expect(() =>
      ctx.withWriteTransaction((tx) => markLineRemoved(tx, order.lines[0].lineId, 'unavailable', new Date().toISOString(), 'other')),
    ).toThrow(/CHECK constraint failed/);
  });

  it('finds only Pending and Preparing orders holding a live line of a dish', () => {
    const pending = write([line()]);
    const preparing = write([line({ itemId: 'garden-soup', itemName: 'Garden Soup' }), line()], 'PREPARING');
    write([line()], 'COMPLETED');
    const removedOnly = write([line(), line({ itemId: 'garden-soup', itemName: 'Garden Soup' })]);
    const { ctx } = app();
    ctx.withWriteTransaction((tx) => markLineRemoved(tx, removedOnly.lines[0].lineId, 'unavailable', new Date().toISOString()));
    const found = ctx.withReadTransaction((tx) => openOrderRowsWithItem(tx, 'chicken-burger').map((row) => row.number));
    expect(found).toEqual([pending.number, preparing.number]);
    expect(ctx.withReadTransaction((tx) => openOrderRowsWithItem(tx, 'iced-coffee'))).toEqual([]);
  });

  it('never writes v1\'s order_lines table again', () => {
    const { ctx } = app();
    const count = () => ctx.withReadTransaction((tx) => tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM order_lines')!.n);
    const before = count();
    write([line(), line()]);
    expect(count()).toBe(before);
  });
});
