// The server module contract (C5, with v2's C14 additions): how a component plugs in, and what it may use.
import type { Request, RequestHandler, Router } from 'express';
import type { Database, Tx } from './db.ts';
import type { AppConfig } from './config.ts';

export type { Tx } from './db.ts';

export type OrderStatus = 'PENDING' | 'PREPARING' | 'COMPLETED' | 'CANCELLED';

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  priceCents: number;
  image: string;
  soldOut: boolean;
  position: number;
}

export interface Table {
  id: number;
  label: string;
  currentVisitId: string | null;
}

/** v2 (C9): a dish as GET /api/menu sends it - v1's fields plus the facts, options and running special. */
export interface MenuItemV2 extends MenuItem {
  allergens: string[];
  prepMinutes: number;
  optionGroups: OptionGroupView[];
  isSpecial: boolean;
  special: { runId: string; endsAt: string; left: number } | null;
}

/** v2 (C9): a dish's option group as the screens see it. */
export interface OptionGroupView {
  optionGroupId: string;
  name: string;
  kind: 'one' | 'several';
  choices: Array<{ choiceId: string; name: string; priceCents: number }>;
}

/** v2 (C14): the facts other components read about a dish, special dishes included. */
export interface ItemFacts {
  itemId: string;
  categoryId: string;
  name: string;
  allergens: string[];
  prepMinutes: number;
  optionGroups: OptionGroupView[];
  priceCents: number;
  soldOut: boolean;
  isSpecial: boolean;
}

/** v2 (C10): a chosen option copied onto a line. choiceId is kept so a swap can carry it over. */
export interface LineOptionView {
  choiceId: string;
  groupName: string;
  choiceName: string;
  priceCents: number;
}

export type LineState = 'active' | 'changed' | 'removed';
export type RemovedReason = 'unavailable' | 'diner' | 'swapped';

/** A line as the server sends it: v1's fields kept (BR3.10), C10's added. */
export interface OrderLineView {
  lineId: string;
  itemId: string;
  itemName: string;
  name: string;
  unitPriceCents: number;
  priceCents: number;
  quantity: number;
  lineTotalCents: number;
  options: LineOptionView[];
  state: LineState;
  removedReason: RemovedReason | null;
  replacedBy: string | null;
}

/** BR8.4: what a status listener is told, inside the change's transaction. */
export interface StatusChange {
  number: number;
  tableId: number;
  from: OrderStatus;
  to: OrderStatus;
}

export interface Order {
  number: number;
  tableId: number;
  visitId: string;
  status: OrderStatus;
  isNew: boolean;
  placedAt: string;
  statusChangedAt: string;
  lines: OrderLineView[];
  subtotalCents: number;
}

export type LiveEventType =
  | 'order.placed'
  | 'order.status_changed'
  | 'order.cancelled'
  | 'item.availability_changed'
  | 'table.closed'
  // v2 (C13): registered by U5, published by U5, U8 and U9.
  | 'special.launched'
  | 'special.portions_changed'
  | 'special.ended'
  | 'order.line_swapped'
  | 'order.line_removed'
  | 'call.opened'
  | 'call.done'
  | 'staff.signed_out'
  | 'recovery.offered'
  | 'recovery.settled'
  | 'ratings.saved'
  | (string & {});

export interface LiveEvent {
  sequence: number;
  streamId: string;
  type: LiveEventType;
  tableId: number | null;
  at: string;
  data: Record<string, unknown>;
}

export interface Services {
  tables: {
    getTable(tx: Tx, tableId: number): Table | null;
    listTables(tx: Tx): Table[];
    getCurrentVisitId(tx: Tx, tableId: number): string | null;
    getOrOpenVisit(tx: Tx, tableId: number): string;
    isVisitOpen(tx: Tx, tableId: number, visitId: string): boolean;
    closeVisit(tx: Tx, visitId: string): { closedAt: string };
  };
  menu: {
    getItems(tx: Tx, itemIds: string[]): MenuItem[];
    /** Same as tables.closeVisit; kept here because the C5 listing places it under menu. */
    closeVisit(tx: Tx, visitId: string): { closedAt: string };
    /** C14: facts of each dish, special dishes included (BR8.5). */
    getItemFacts(tx: Tx, itemIds: string[]): ItemFacts[];
    /** C14: prices a dish with its choices, or throws OPTIONS_INVALID (BR3.1, BR3.2). */
    priceWithChoices(
      tx: Tx,
      itemId: string,
      choiceIds: string[] | undefined,
      options?: { fillMissing?: boolean },
    ): { unitPriceCents: number; options: LineOptionView[] };
    /** C14: the sold-out mark, publishing item.availability_changed when it changes. */
    setSoldOut(tx: Tx, itemId: string, soldOut: boolean): void;
    /** C9: one dish as the menu sends it (special dishes included), or null. */
    getMenuItem(tx: Tx, itemId: string): MenuItemV2 | null;
    /** C11: the special dishes, with the C9 fields. */
    listSpecialDishes(tx: Tx): MenuItemV2[];
  };
  ordering: {
    listVisitOrders(tx: Tx, visitId: string): Order[];
    listOpenOrdersWithItem(tx: Tx, itemId: string): Order[];
    swapLine(tx: Tx, number: number, lineId: string, change: { itemId: string; choiceIds?: string[] }): Order;
    removeLine(tx: Tx, number: number, lineId: string, reason: 'unavailable' | 'diner'): Order;
    onStatusChange(listener: (tx: Tx, change: StatusChange) => void): void;
  };
  staffAccess: {
    /** BR1.4: the one staff check; 401 SIGN_IN_REQUIRED without a valid sign-in. */
    requireStaff: RequestHandler;
    /** BR1.4: answers whether the request carries a valid sign-in (no side effects). */
    isSignedIn(req: Request): boolean;
    /** BR1.7: the session a request's cookie names, for the stream re-check; null when none is valid. */
    sessionOf(req: Request): string | null;
    /** BR1.7: is this session (by token hash) still valid now? */
    isSessionValid(tokenHash: string): boolean;
  };
  specials: {
    /** BR6.3: takes portions of the running special; answers the run id. */
    takePortions(tx: Tx, itemId: string, quantity: number): { runId: string; left: number };
    /** BR6.5: gives portions back, only to the run still running. */
    returnPortions(tx: Tx, runId: string | null, quantity: number): void;
    /** BR6.2: the running run of a dish, or null. */
    runningFor(tx: Tx, itemId: string): { runId: string; endsAt: string; left: number } | null;
  };
  calls: {
    /** BR7.4: ends every open call of the visit (reason closed). */
    endForVisit(tx: Tx, visitId: string): void;
  };
  liveUpdates: {
    /** staffOnly events never reach a diner stream, live or on catch-up (BR9.1). */
    publish(
      tx: Tx,
      event: { type: LiveEventType; tableId: number | null; data: Record<string, unknown>; staffOnly?: boolean },
    ): void;
    /** BR1.6: sends staff.signed_out on a sign-in's staff streams and closes them; answers how many. */
    endStaffSession?: (tokenHash: string) => number;
    /** Platform use only: ends every open stream (shutdown and the test hook). */
    endAllStreams?: () => number;
    /** Platform use only: deletes events older than one hour (BR4.4). */
    prune?: (nowMs?: number) => number;
  };
  [component: string]: Record<string, unknown>;
}

export interface ServerContext {
  db: Database;
  config: AppConfig;
  withWriteTransaction<T>(fn: (tx: Tx) => T): T;
  withReadTransaction<T>(fn: (tx: Tx) => T): T;
  services: Services;
  /** Stops the component timers and closes open streams (used on shutdown). */
  onClose(callback: () => void): void;
}

export interface ServerComponentModule {
  name: string;
  /** Idempotent storage creation (CREATE TABLE IF NOT EXISTS). */
  createTables?: (db: Database) => void;
  /** Run once, recorded in AppMeta as seeded<Name> (FR11.2, FR11.3). */
  seed?: (tx: Tx) => void;
  /** Services other components use through ctx.services.<camelName>. Built before any router. */
  services?: (ctx: ServerContext) => Record<string, unknown>;
  /** Mounted under /api. */
  router?: (ctx: ServerContext) => Router;
  /**
   * C14: one-time data steps, run once each in the order tables, menu, specials, ordering, then the rest by
   * name; within a component by n. Each id is "<component>:<n>" and is recorded in AppMeta as step:<id>.
   */
  dataSteps?: DataStep[];
  /** C14: mounted under /api behind the staff check (BR1.4). */
  staffRouter?: (ctx: ServerContext) => Router;
}

export interface DataStep {
  id: string;
  run(tx: Tx): void;
}
