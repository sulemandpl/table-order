// Ordering component: place, list, cancel, move, the board (C3).
// v2 (U5): C10 lines with options (data step ordering:1, BR2.4), the C14 services swapLine, removeLine,
// onStatusChange and listOpenOrdersWithItem (BR8.1 to BR8.5), and the board and status moves behind the staff
// check (BR1.4).
import { Router } from 'express';
import type { ServerComponentModule, StatusChange } from '../../context.ts';
import type { Tx } from '../../db.ts';
import { staffOnly } from '../../staff.ts';
import { parseTableId } from '../../validation.ts';
import { createOrderingTables, orderingStep1 } from './repository.ts';
import {
  board,
  cancelOrder,
  listOpenOrdersWithItem,
  listTableOrders,
  listVisitOrders,
  moveOrder,
  onStatusChange,
  placeOrder,
  removeLine,
  swapLine,
} from './service.ts';

const ordering: ServerComponentModule = {
  name: 'ordering',
  createTables: createOrderingTables,
  dataSteps: [{ id: 'ordering:1', run: orderingStep1 }],
  services: (ctx) => ({
    listVisitOrders: (tx: Tx, visitId: string) => listVisitOrders(tx, visitId),
    listOpenOrdersWithItem: (tx: Tx, itemId: string) => listOpenOrdersWithItem(tx, itemId),
    swapLine: (tx: Tx, number: number, lineId: string, change: { itemId: string; choiceIds?: string[] }) =>
      swapLine(ctx, tx, number, lineId, change),
    removeLine: (tx: Tx, number: number, lineId: string, reason: 'unavailable' | 'diner') => removeLine(ctx, tx, number, lineId, reason),
    onStatusChange: (listener: (tx: Tx, change: StatusChange) => void) => onStatusChange(ctx, listener),
  }),
  router: (ctx) => {
    const router = Router();
    const staff = staffOnly(ctx);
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
    router.get('/board', staff, (_req, res) => {
      res.json(ctx.withReadTransaction((tx) => board(ctx, tx)));
    });
    router.post('/orders/:number/status', staff, (req, res) => {
      res.json(ctx.withWriteTransaction((tx) => moveOrder(ctx, tx, req.params.number, req.body)));
    });
    return router;
  },
};

export default ordering;
