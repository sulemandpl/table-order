// LiveUpdates component: publish in the transaction, stream after commit, catch-up (C4; BR4.1 to BR4.6).
// v2 (U5): staff-only events (C13; BR9.1), the staff stream behind the sign-in and re-checked at each keep-alive,
// and Sign out closing a sign-in's staff streams (BR1.4, BR1.6, BR1.7).
import { Router, type Request } from 'express';
import type { LiveEventType, ServerComponentModule, ServerContext, Tx } from '../../context.ts';
import { signInRequired, validationFailed } from '../../errors.ts';
import { parseTableId } from '../../validation.ts';
import { createEventTables, insertEvent, liveUpdatesStep1, pruneEvents } from './events.ts';
import { StreamHub, type StaffSessionCheck, type StreamParams } from './hub.ts';

export const PRUNE_EVERY_MS = 60_000;

const hubs = new WeakMap<ServerContext, StreamHub>();

export function hubFor(ctx: ServerContext): StreamHub {
  let hub = hubs.get(ctx);
  if (!hub) {
    hub = new StreamHub(ctx.db, () => ensureStreamIdInTx(ctx));
    hubs.set(ctx, hub);
    ctx.onClose(() => hub!.endAll());
  }
  return hub;
}

function single(value: unknown): string | undefined {
  if (Array.isArray(value)) return single(value[0]);
  return typeof value === 'string' ? value : undefined;
}

/** BR4.2: staff scope, or a table id; the last sequence from ?after or Last-Event-ID. */
export function parseStreamParams(query: Request['query'], lastEventId: string | undefined): StreamParams {
  const scope = single(query.scope);
  const rawTableId = single(query.tableId);
  let filter: StreamParams['filter'];
  if (scope !== undefined) {
    if (scope !== 'staff') throw validationFailed('scope must be staff.');
    filter = { scope: 'staff' };
  } else if (rawTableId !== undefined) {
    filter = { tableId: parseTableId(rawTableId) };
  } else {
    throw validationFailed('Connect with ?scope=staff or ?tableId=<id>.');
  }
  const rawAfter = single(query.after) ?? lastEventId;
  let after: number | null = null;
  if (rawAfter !== undefined && rawAfter !== '') {
    if (!/^\d+$/.test(rawAfter)) throw validationFailed('after must be a whole number.');
    after = Number(rawAfter);
  }
  const streamId = single(query.streamId);
  return { filter, after, streamId: streamId && streamId !== '' ? streamId : null };
}

const liveUpdates: ServerComponentModule = {
  name: 'live-updates',
  createTables: createEventTables,
  dataSteps: [{ id: 'live-updates:1', run: liveUpdatesStep1 }],
  services: (ctx) => ({
    publish: (
      tx: Tx,
      event: { type: LiveEventType; tableId: number | null; data: Record<string, unknown>; staffOnly?: boolean },
    ) => {
      const saved = insertEvent(tx, ensureStreamIdInTx(ctx), event);
      const staffOnly = event.staffOnly === true;
      tx.afterCommit(() => hubFor(ctx).broadcast(saved, staffOnly));
    },
    /** BR1.6: Sign out closes that sign-in's staff streams with staff.signed_out. */
    endStaffSession: (tokenHash: string) => hubFor(ctx).endStaffSession(tokenHash),
    /** Ends every open stream; used by the test hook and on shutdown. */
    endAllStreams: () => hubFor(ctx).endAll(),
    prune: (nowMs: number = Date.now()) => ctx.withWriteTransaction((tx) => pruneEvents(tx, nowMs)),
  }),
  router: (ctx) => {
    const hub = hubFor(ctx);
    const pruneTimer = setInterval(() => {
      try {
        ctx.withWriteTransaction((tx) => pruneEvents(tx, Date.now()));
      } catch (error) {
        console.error('Pruning old live events failed:', error);
      }
    }, PRUNE_EVERY_MS);
    pruneTimer.unref?.();
    ctx.onClose(() => clearInterval(pruneTimer));

    const router = Router();
    router.get('/events', (req, res) => {
      const params = parseStreamParams(req.query, req.header('last-event-id'));
      // v2 (BR1.4, BR1.7): ?scope=staff needs a valid sign-in before the stream opens, and is re-checked later.
      let staff: StaffSessionCheck | null = null;
      if ('scope' in params.filter) {
        const staffAccess = ctx.services.staffAccess as ServerContext['services']['staffAccess'] | undefined;
        const tokenHash = staffAccess?.sessionOf(req) ?? null;
        if (!staffAccess || !tokenHash) throw signInRequired();
        staff = { tokenHash, stillSignedIn: () => staffAccess.isSessionValid(tokenHash) };
      }
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.flushHeaders();
      const close = hub.open(params, {
        write: (chunk) => {
          res.write(chunk);
        },
        end: () => res.end(),
      }, staff);
      req.on('close', close);
    });
    return router;
  },
};

/** The stream id is read from AppMeta; it is created at start-up, before any write can publish. */
function ensureStreamIdInTx(ctx: ServerContext): string {
  const streamId = ctx.db.getMeta('streamId');
  if (!streamId) throw new Error('The stream id is missing: the platform creates it at start-up (BR4.5).');
  return streamId;
}

export default liveUpdates;
