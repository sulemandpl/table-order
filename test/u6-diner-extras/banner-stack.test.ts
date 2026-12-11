// U6 ready banner stack (US7.1; BR14.1, BR14.2, BR14.4): push, dedupe for the page's life, newest on top,
// 8-second expiry with a clock the test controls, dismiss, and notifications for React.
import { describe, expect, it, vi } from 'vitest';
import { BANNER_MS, BannerStack, completedOrderNumber, readyText } from '../../client/src/banners/bannerStack.ts';

const T0 = 1_000_000;

describe('Ready banner stack', () => {
  it('pushes "Order #16 is ready", shown for 8 seconds', () => {
    const stack = new BannerStack();
    expect(stack.push(16, T0)).toBe(true);
    expect(stack.list()).toEqual([{ orderNumber: 16, text: 'Order #16 is ready', shownAt: T0, hidesAt: T0 + 8000 }]);
    expect(readyText(3)).toBe('Order #3 is ready');
    expect(BANNER_MS).toBe(8000);
  });

  it('BR14.1: the same order number twice shows one banner', () => {
    const stack = new BannerStack();
    stack.push(16, T0);
    expect(stack.push(16, T0 + 100)).toBe(false);
    expect(stack.list()).toHaveLength(1);
    expect(stack.push(0, T0)).toBe(false);
    expect(stack.push(2.5, T0)).toBe(false);
  });

  it('BR14.1, BR14.4: a number heard again after its banner expired or was dismissed shows nothing', () => {
    const stack = new BannerStack();
    stack.push(16, T0);
    stack.expire(T0 + BANNER_MS);
    expect(stack.push(16, T0 + BANNER_MS + 1)).toBe(false);
    stack.push(17, T0);
    stack.dismiss(17);
    expect(stack.push(17, T0 + 1)).toBe(false);
    expect(stack.list()).toEqual([]);
  });

  it('BR14.2: newest on top', () => {
    const stack = new BannerStack();
    stack.push(15, T0);
    stack.push(16, T0 + 10);
    stack.push(14, T0 + 20);
    expect(stack.list().map((banner) => banner.orderNumber)).toEqual([14, 16, 15]);
    expect(stack.nextExpiry()).toBe(T0 + 8000);
  });

  it('BR14.2: each banner goes 8 seconds after it showed; the later one stays', () => {
    const stack = new BannerStack();
    stack.push(15, T0);
    stack.push(16, T0 + 3000);
    expect(stack.expire(T0 + 7999)).toBe(false);
    expect(stack.expire(T0 + 8000)).toBe(true);
    expect(stack.list().map((banner) => banner.orderNumber)).toEqual([16]);
    expect(stack.expire(T0 + 11_000)).toBe(true);
    expect(stack.list()).toEqual([]);
    expect(stack.nextExpiry()).toBeNull();
  });

  it('BR14.2: Dismiss removes that banner only', () => {
    const stack = new BannerStack();
    stack.push(15, T0);
    stack.push(16, T0);
    expect(stack.dismiss(16)).toBe(true);
    expect(stack.dismiss(99)).toBe(false);
    expect(stack.list().map((banner) => banner.orderNumber)).toEqual([15]);
  });

  it('tells subscribers of each change, and hears only Completed for this table', () => {
    const stack = new BannerStack();
    const listener = vi.fn();
    const unsubscribe = stack.subscribe(listener);
    stack.push(16, T0);
    stack.push(16, T0);
    stack.dismiss(16);
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    stack.push(17, T0);
    expect(listener).toHaveBeenCalledTimes(2);

    const event = (tableId: number | null, data: Record<string, unknown>) => ({ type: 'order.status_changed', tableId, data });
    expect(completedOrderNumber(event(5, { number: 16, from: 'PREPARING', to: 'COMPLETED' }), 5)).toBe(16);
    expect(completedOrderNumber(event(6, { number: 16, to: 'COMPLETED' }), 5)).toBeNull();
    expect(completedOrderNumber(event(5, { number: 16, to: 'PREPARING' }), 5)).toBeNull();
    expect(completedOrderNumber({ type: 'order.placed', tableId: 5, data: { number: 16, to: 'COMPLETED' } }, 5)).toBeNull();
    expect(completedOrderNumber(event(5, { number: '16', to: 'COMPLETED' }), 5)).toBeNull();
  });
});
