// The Menu availability side panel (U3; BR3.1 to BR3.3): a 400 px region beside the board, which stays live
// and is not dimmed. Loads GET /api/menu (C1); each switch saves PUT /api/menu/items/:id/availability.
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, apiSend } from '../../../api/client.ts';
import { useShellEvents } from '../../../shell/ShellContext.tsx';
import {
  applyAvailabilityChanges,
  buildAvailability,
  finishSaving,
  startSaving,
  type AvailabilityChange,
  type AvailabilityState,
  type MenuDto,
  type MenuItemDto,
} from './availability.ts';
import { AvailabilityRow } from './AvailabilityRow.tsx';

type Load = { status: 'loading' } | { status: 'loaded' } | { status: 'failed' };

export function AvailabilityPanel({ onClose }: { onClose: () => void }) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [menu, setMenu] = useState<AvailabilityState | null>(null);
  const menuRef = useRef<AvailabilityState | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [reloadFailed, setReloadFailed] = useState(false);
  const loadSeq = useRef(0);
  const loading = useRef(false);
  const queued = useRef<AvailabilityChange[]>([]);
  const mounted = useRef(true);

  const commit = useCallback((next: AvailabilityState) => {
    menuRef.current = next;
    setMenu(next);
  }, []);

  // BR3.1, BR3.3: changes heard while the menu loads are kept and applied to the menu that lands, as the board does.
  const loadMenu = useCallback(async () => {
    const seq = ++loadSeq.current;
    loading.current = true;
    if (!menuRef.current) setLoad({ status: 'loading' });
    try {
      const dto = await apiGet<MenuDto>('/api/menu');
      if (!mounted.current || seq !== loadSeq.current) return;
      loading.current = false;
      const changes = queued.current;
      queued.current = [];
      commit(applyAvailabilityChanges(buildAvailability(dto), changes));
      setLoad({ status: 'loaded' });
      setReloadFailed(false);
    } catch (error) {
      if (!mounted.current || seq !== loadSeq.current) return;
      loading.current = false;
      console.error('The menu could not be loaded:', error);
      // The changes heard meanwhile still apply to the menu already shown.
      if (menuRef.current) {
        commit(applyAvailabilityChanges(menuRef.current, queued.current));
        setReloadFailed(true);
      } else {
        setLoad({ status: 'failed' });
      }
      queued.current = [];
    }
  }, [commit]);

  useEffect(() => {
    mounted.current = true;
    void loadMenu();
    headingRef.current?.focus();
    return () => {
      mounted.current = false;
    };
  }, [loadMenu]);

  // Escape closes the panel wherever focus is (BR3.1).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useShellEvents((message) => {
    if (message.type === 'stream.reload') {
      void loadMenu();
      return;
    }
    if (message.type !== 'item.availability_changed' || !('data' in message)) return;
    const change = { itemId: message.data.itemId, soldOut: message.data.soldOut };
    if (loading.current || !menuRef.current) {
      queued.current.push(change);
      return;
    }
    commit(applyAvailabilityChanges(menuRef.current, [change]));
  });

  const onToggle = useCallback(
    async (itemId: string) => {
      if (!menuRef.current) return;
      const { state, request } = startSaving(menuRef.current, itemId);
      if (!request) return;
      commit(state);
      let answer: { ok: true; soldOut: boolean } | { ok: false; error: unknown };
      try {
        const item = await apiSend<MenuItemDto>('PUT', `/api/menu/items/${encodeURIComponent(itemId)}/availability`, { soldOut: request.soldOut });
        answer = { ok: true, soldOut: item.soldOut };
      } catch (error) {
        console.error('Saving the sold-out mark failed:', error);
        answer = { ok: false, error };
      }
      if (!mounted.current || !menuRef.current) return;
      commit(finishSaving(menuRef.current, itemId, answer));
    },
    [commit],
  );

  return (
    <aside className="drawer avail-panel" role="region" aria-labelledby="avail-title" data-testid="availability-panel">
      <header>
        <div>
          <h2 id="avail-title" tabIndex={-1} ref={headingRef} data-testid="availability-heading">
            Menu availability
          </h2>
          <p>Switch an item to Sold out and diners see it within 2 seconds. The board stays live beside this panel.</p>
        </div>
        <button className="icon-btn" type="button" aria-label="Close menu availability" onClick={onClose} data-testid="availability-close">
          ✕
        </button>
      </header>
      <div className="list" aria-busy={load.status === 'loading'}>
        {reloadFailed && menu && (
          <div className="notice notice-error avail-load-error" role="alert" data-testid="menu-error">
            <span className="ico" aria-hidden="true">⚠️</span>
            <div>
              <strong>We couldn't load the menu</strong>
              <p>The switches show what the panel last knew.</p>
              <button className="btn btn-secondary" type="button" onClick={() => void loadMenu()} data-testid="menu-retry">
                Try again
              </button>
            </div>
          </div>
        )}
        {load.status === 'failed' && !menu ? (
          <div className="notice notice-error avail-load-error" role="alert" data-testid="menu-error">
            <span className="ico" aria-hidden="true">⚠️</span>
            <div>
              <strong>We couldn't load the menu</strong>
              <p>Check the connection, then try again.</p>
              <button className="btn btn-secondary" type="button" onClick={() => void loadMenu()} data-testid="menu-retry">
                Try again
              </button>
            </div>
          </div>
        ) : !menu ? (
          <div aria-hidden="true">
            {Array.from({ length: 6 }, (_, index) => (
              <div className="skel skel-avail" key={index} />
            ))}
          </div>
        ) : (
          menu.groups.map((group) => (
            <section key={group.id} aria-labelledby={`avail-group-${group.id}`}>
              <h3 id={`avail-group-${group.id}`}>{group.name}</h3>
              {group.items.map((item) => (
                <AvailabilityRow key={item.id} item={item} onToggle={onToggle} />
              ))}
            </section>
          ))
        )}
      </div>
    </aside>
  );
}
