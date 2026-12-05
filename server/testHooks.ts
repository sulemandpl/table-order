// Test-only routes, mounted only when ENABLE_TEST_HOOKS=1 (BR5.8). Never on in normal runs.
import { Router } from 'express';
import type { ServerContext } from './context.ts';
import { AppError } from './errors.ts';
import { parseTableId } from './validation.ts';

export function createTestHooksRouter(ctx: ServerContext): Router {
  const router = Router();

  // Closes the table's open visit and publishes table.closed, the same payload Billing publishes in U4.
  router.post('/tables/:tableId/close-visit', (req, res) => {
    const tableId = parseTableId(req.params.tableId);
    const result = ctx.withWriteTransaction((tx) => {
      const visitId = ctx.services.tables.getCurrentVisitId(tx, tableId);
      if (!visitId) throw new AppError('NO_ORDERS', 'This table has no open visit to close.', 409);
      const { closedAt } = ctx.services.tables.closeVisit(tx, visitId);
      ctx.services.liveUpdates.publish(tx, { type: 'table.closed', tableId, data: { visitId, closedAt } });
      return { tableId, visitId, closedAt };
    });
    res.json(result);
  });

  // Ends every open live stream, so browser tests can see the reconnecting state and the catch-up.
  router.post('/streams/drop', (_req, res) => {
    const endAll = ctx.services.liveUpdates.endAllStreams;
    if (typeof endAll !== 'function') throw new Error('The live-updates component is not mounted.');
    res.json({ dropped: endAll() });
  });

  return router;
}
