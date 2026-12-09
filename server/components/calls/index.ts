// Calls component (new in v2), server part: "Call the waiter" and "Ask for the bill"
// (contracts C12, C13 call.*, C14 endForVisit; BR7.1 to BR7.6). Diner routes stay open; Done and the list are staff-only.
import { Router } from 'express';
import type { ServerComponentModule, ServerContext } from '../../context.ts';
import { parseTableId } from '../../validation.ts';
import { createCallsTables } from './repository.ts';
import { createCallsService, type CallsService } from './service.ts';

const serviceOf = (ctx: ServerContext) => ctx.services.calls as unknown as CallsService;

const calls: ServerComponentModule = {
  name: 'calls',
  createTables: createCallsTables,
  services: (ctx) => createCallsService(ctx) as unknown as Record<string, unknown>,
  router: (ctx) => {
    const service = serviceOf(ctx);
    const router = Router();
    router.get('/tables/:tableId/calls', (req, res) => {
      const tableId = parseTableId(req.params.tableId);
      res.json({ calls: ctx.withReadTransaction((tx) => service.listForTable(tx, tableId)) });
    });
    router.post('/tables/:tableId/calls', (req, res) => {
      const tableId = parseTableId(req.params.tableId);
      res.status(201).json(ctx.withWriteTransaction((tx) => service.open(tx, tableId, req.body)));
    });
    return router;
  },
  staffRouter: (ctx) => {
    const service = serviceOf(ctx);
    const router = Router();
    router.get('/calls', (_req, res) => {
      res.json({ calls: ctx.withReadTransaction((tx) => service.listOpen(tx)) });
    });
    router.post('/calls/:callId/done', (req, res) => {
      res.json(ctx.withWriteTransaction((tx) => service.done(tx, req.params.callId)));
    });
    return router;
  },
};

export default calls;
