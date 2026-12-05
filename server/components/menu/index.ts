// Menu component: the listing, sold-out marks and the run-once seed (C1; BR1.1 to BR1.3).
import { Router } from 'express';
import type { ServerComponentModule, ServerContext, MenuItem } from '../../context.ts';
import type { Tx } from '../../db.ts';
import { AppError, validationFailed } from '../../errors.ts';
import { isPlainObject } from '../../validation.ts';
import { createMenuTables, getItem, getItems, listMenu, seedMenu, setSoldOut } from './repository.ts';

/** BR1.2: store the mark and publish item.availability_changed only when it changed. */
export function setAvailability(ctx: ServerContext, tx: Tx, itemId: string, body: unknown): MenuItem {
  if (!isPlainObject(body) || typeof body.soldOut !== 'boolean') {
    throw validationFailed('soldOut must be true or false.');
  }
  const item = getItem(tx, itemId);
  if (!item) throw new AppError('ITEM_NOT_FOUND', 'This menu item does not exist.', 404);
  if (setSoldOut(tx, itemId, body.soldOut)) {
    ctx.services.liveUpdates.publish(tx, {
      type: 'item.availability_changed',
      tableId: null,
      data: { itemId, soldOut: body.soldOut },
    });
  }
  return { ...item, soldOut: body.soldOut };
}

const menu: ServerComponentModule = {
  name: 'menu',
  createTables: createMenuTables,
  seed: seedMenu,
  services: (ctx) => ({
    getItems: (tx: Tx, itemIds: string[]) => getItems(tx, itemIds),
    closeVisit: (tx: Tx, visitId: string) => ctx.services.tables.closeVisit(tx, visitId),
  }),
  router: (ctx) => {
    const router = Router();
    router.get('/menu', (_req, res) => {
      res.json({ categories: ctx.withReadTransaction((tx) => listMenu(tx)) });
    });
    router.put('/menu/items/:itemId/availability', (req, res) => {
      const item = ctx.withWriteTransaction((tx) => setAvailability(ctx, tx, req.params.itemId, req.body));
      res.json(item);
    });
    return router;
  },
};

export default menu;
