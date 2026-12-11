// Menu component: the listing, sold-out marks and the run-once seed (C1; BR1.1 to BR1.3).
// v2 (U5): dish facts, options and the special dishes (C9; data step menu:1, BR2.3), the C14 services
// getItemFacts, priceWithChoices and setSoldOut (BR3.1, BR3.2, BR8.5), and the sold-out route behind the staff
// check (BR1.4).
import { Router } from 'express';
import type { ServerComponentModule, ServerContext, MenuItem } from '../../context.ts';
import type { Tx } from '../../db.ts';
import { AppError, validationFailed } from '../../errors.ts';
import { staffOnly } from '../../staff.ts';
import { isPlainObject } from '../../validation.ts';
import { priceFor } from './pricing.ts';
import { listCategoryItemIds } from './categoryItems.ts';
import {
  createMenuTables,
  getItem,
  getItemFacts,
  getItems,
  getMenuItemV2,
  listMenu,
  listSpecialDishes,
  menuStep1,
  seedMenu,
  setSoldOut,
  type RunningFor,
} from './repository.ts';

/** C14 setSoldOut (BR8.5): store the mark and publish item.availability_changed only when it changed. */
export function markSoldOut(ctx: ServerContext, tx: Tx, itemId: string, soldOut: boolean): MenuItem {
  const item = getItem(tx, itemId);
  if (!item) throw new AppError('ITEM_NOT_FOUND', 'This menu item does not exist.', 404);
  if (setSoldOut(tx, itemId, soldOut)) {
    ctx.services.liveUpdates.publish(tx, {
      type: 'item.availability_changed',
      tableId: null,
      data: { itemId, soldOut },
    });
  }
  return { ...item, soldOut };
}

/** BR1.2 (v1): the route's body check, then the mark. */
export function setAvailability(ctx: ServerContext, tx: Tx, itemId: string, body: unknown): MenuItem {
  if (!isPlainObject(body) || typeof body.soldOut !== 'boolean') {
    throw validationFailed('soldOut must be true or false.');
  }
  return markSoldOut(ctx, tx, itemId, body.soldOut);
}

/** BR6.2: the running special of a dish, through Specials (absent when Specials is not mounted). */
function runningFor(ctx: ServerContext, tx: Tx): RunningFor {
  const specials = ctx.services.specials as ServerContext['services']['specials'] | undefined;
  return (itemId) => specials?.runningFor(tx, itemId) ?? null;
}

const menu: ServerComponentModule = {
  name: 'menu',
  createTables: createMenuTables,
  seed: seedMenu,
  dataSteps: [{ id: 'menu:1', run: menuStep1 }],
  services: (ctx) => ({
    getItems: (tx: Tx, itemIds: string[]) => getItems(tx, itemIds),
    closeVisit: (tx: Tx, visitId: string) => ctx.services.tables.closeVisit(tx, visitId),
    getItemFacts: (tx: Tx, itemIds: string[]) => getItemFacts(tx, itemIds),
    priceWithChoices: (tx: Tx, itemId: string, choiceIds: string[] | undefined, options?: { fillMissing?: boolean }) => {
      const dish = getItemFacts(tx, [itemId])[0];
      if (!dish) throw new AppError('ITEM_NOT_FOUND', 'This menu item does not exist.', 404, { itemIds: [itemId] });
      return priceFor(dish, choiceIds, options);
    },
    setSoldOut: (tx: Tx, itemId: string, soldOut: boolean) => {
      markSoldOut(ctx, tx, itemId, soldOut);
    },
    getMenuItem: (tx: Tx, itemId: string) => getMenuItemV2(tx, itemId, runningFor(ctx, tx)),
    listSpecialDishes: (tx: Tx) => listSpecialDishes(tx, runningFor(ctx, tx)),
    listCategoryItemIds: (tx: Tx, itemId: string) => listCategoryItemIds(tx, itemId),
  }),
  router: (ctx) => {
    const router = Router();
    router.get('/menu', (_req, res) => {
      res.json({ categories: ctx.withReadTransaction((tx) => listMenu(tx, runningFor(ctx, tx))) });
    });
    router.put('/menu/items/:itemId/availability', staffOnly(ctx), (req, res) => {
      const item = ctx.withWriteTransaction((tx) => setAvailability(ctx, tx, req.params.itemId, req.body));
      res.json(item);
    });
    return router;
  },
};

export default menu;
