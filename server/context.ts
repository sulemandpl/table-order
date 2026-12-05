// The server module contract (C5): how a component plugs in, and what it may use.
import type { Router } from 'express';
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

export interface OrderLineView {
  itemId: string;
  itemName: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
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
  };
  ordering: {
    listVisitOrders(tx: Tx, visitId: string): Order[];
  };
  liveUpdates: {
    publish(tx: Tx, event: { type: LiveEventType; tableId: number | null; data: Record<string, unknown> }): void;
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
}
