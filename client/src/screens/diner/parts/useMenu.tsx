// The menu for the Menu and Cart screens (BR1.1, BR1.4, BR2.12; contract C6): loaded at once on opening and
// again on every stream.reload heard through the shell, with live availability changes applied on top.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, apiGet } from '../../../api/client.ts';
import { useShellEvents } from '../../../shell/ShellContext.tsx';
import { applyAvailability, indexItems, type Menu, type MenuItem } from './menuView.ts';

export type MenuLoad = { state: 'loading' } | { state: 'ok'; menu: Menu } | { state: 'failed'; message: string };

export interface MenuData {
  load: MenuLoad;
  items: Map<string, MenuItem>;
  retry: () => void;
}

export function useMenu(): MenuData {
  const [load, setLoad] = useState<MenuLoad>({ state: 'loading' });
  const request = useRef(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  /** Availability changes heard since the latest request started; applied to its answer, which may predate them. */
  const pending = useRef(new Map<string, boolean>());

  const fetchMenu = useCallback(() => {
    const id = ++request.current;
    pending.current = new Map();
    // A reload keeps the menu on screen; only the first load (or a retry after a failure) shows skeletons.
    if (loadRef.current.state !== 'ok') setLoad({ state: 'loading' });
    apiGet<Menu>('/api/menu')
      .then((menu) => {
        if (id !== request.current) return;
        let next = menu;
        pending.current.forEach((soldOut, itemId) => {
          next = applyAvailability(next, itemId, soldOut);
        });
        setLoad({ state: 'ok', menu: next });
      })
      .catch((error: unknown) => {
        if (id !== request.current) return;
        console.error('The menu could not be loaded:', error);
        if (loadRef.current.state === 'ok') return; // keep the menu already shown; the next reload tries again
        setLoad({ state: 'failed', message: error instanceof ApiError ? error.message : 'Something went wrong. Please try again.' });
      });
  }, []);

  useEffect(() => {
    fetchMenu();
    return () => {
      request.current += 1; // drop any answer that arrives after the screen is gone
    };
  }, [fetchMenu]);

  useShellEvents((message) => {
    // v2 (BR6.2): a special starting or ending changes which dishes the Menu lists, so the menu is read again.
    if (message.type === 'stream.reload' || message.type === 'special.launched' || message.type === 'special.ended') {
      fetchMenu();
      return;
    }
    if (message.type !== 'item.availability_changed' || !('data' in message)) return;
    const { itemId, soldOut } = message.data as { itemId?: unknown; soldOut?: unknown };
    if (typeof itemId !== 'string' || typeof soldOut !== 'boolean') return;
    pending.current.set(itemId, soldOut);
    setLoad((current) => (current.state === 'ok' ? { state: 'ok', menu: applyAvailability(current.menu, itemId, soldOut) } : current));
  });

  const items = useMemo(() => (load.state === 'ok' ? indexItems(load.menu) : new Map<string, MenuItem>()), [load]);
  return { load, items, retry: fetchMenu };
}
