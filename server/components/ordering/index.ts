// Ordering component: place, list, cancel, move, the board (C3).
import { Router } from 'express';
import type { ServerComponentModule } from '../../context.ts';
import type { Tx } from '../../db.ts';
import { parseTableId } from '../../validation.ts';
import { createOrderingTables } from './repository.ts';
import { board, cancelOrder, listTableOrders, listVisitOrders, moveOrder, placeOrder } from './service.ts';

const ordering: ServerComponentModule = {
  name: 'ordering',
  createTables: createOrderingTables,
  services: () => ({
    listVisitOrders: (tx: Tx, visitId: string) => listVisitOrders(tx, visitId),
  }),
  router: (ctx) => {
    const router = Router();
    router.post('/tables/:tableId/orders', (req, res) => {
      const tableId = parseTableId(req.params.tableId);
      const result = ctx.withWriteTransaction((tx) => placeOrder(ctx, tx, tableId, req.body));
      res.status(result.created ? 201 : 200).json(result.order);
    });
    router.get('/tables/:tableId/orders', (req, res) => {
      const tableId = parseTableId(req.params.tableId);
      res.json(ctx.withReadTransaction((tx) => listTableOrders(ctx, tx, tableId)));
    });
    router.post('/tables/:tableId/orders/:number/cancel', (req, res) => {
      const tableId = parseTableId(req.params.tableId);
      res.json(ctx.withWriteTransaction((tx) => cancelOrder(ctx, tx, tableId, req.params.number)));
    });
    router.get('/board', (_req, res) => {
      res.json(ctx.withReadTransaction((tx) => board(ctx, tx)));
    });
    router.post('/orders/:number/status', (req, res) => {
      res.json(ctx.withWriteTransaction((tx) => moveOrder(ctx, tx, req.params.number, req.body)));
    });
    return router;
  },
};

export default ordering;
