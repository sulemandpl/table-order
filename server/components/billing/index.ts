// Billing component (U4): the bill and Close table (contract C7; BR1.1 to BR2.5). Mounted by U1's platform at
// start-up like every folder under server/components (C5); it uses only U1's services inside U1's transactions.
import { Router } from 'express';
import type { ServerComponentModule, ServerContext } from '../../context.ts';
import { validationFailed } from '../../errors.ts';
import { isPlainObject, parseTableId } from '../../validation.ts';
import { createBillingService, type BillingService } from './service.ts';

/** BR2.3: the close body needs a non-empty string visitId. */
export function readCloseBody(body: unknown): { visitId: string } {
  if (!isPlainObject(body) || typeof body.visitId !== 'string' || body.visitId === '') {
    throw validationFailed('visitId is required: the visit the bill screen showed.');
  }
  return { visitId: body.visitId };
}

const services = (ctx: ServerContext) => createBillingService(ctx.services);

const billing: ServerComponentModule = {
  name: 'billing',
  services: (ctx) => services(ctx) as unknown as Record<string, unknown>,
  router: (ctx) => {
    const service = (ctx.services.billing as unknown as BillingService | undefined) ?? services(ctx);
    const router = Router();

    // BR1.1 to BR1.4: one read transaction.
    router.get('/tables/:tableId/bill', (req, res) => {
      const tableId = parseTableId(req.params.tableId);
      res.json(ctx.withReadTransaction((tx) => service.getBill(tx, tableId)));
    });

    // BR2.1 to BR2.3: the table id, then the body, before the write lock.
    router.post('/tables/:tableId/close', (req, res) => {
      const tableId = parseTableId(req.params.tableId);
      const { visitId } = readCloseBody(req.body);
      res.json(ctx.withWriteTransaction((tx) => service.closeTable(tx, tableId, visitId)));
    });

    return router;
  },
};

export default billing;
