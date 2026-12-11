// Recovery component (U8, new; found by U5's folder discovery, so server/app.ts is unchanged): Smart Order
// Recovery's offers (C16), its recovery.* events (C13) and the settle check (BR23.3).
// - staff (behind the staff sign-in, C14 staffRouter): GET and POST /api/recovery/marks;
// - diner: GET /api/tables/{tableId}/offers?visitId= (C16; also at /api/tables/{tableId}/visits/{visitId}/offers)
//   and POST /api/offers/{offerId}/answer, accepted only from the offer's own table and open visit (BR23.1);
// - test hooks (ENABLE_TEST_HOOKS=1 only): POST /api/test/recovery/clock { offsetMs } and /api/test/recovery/settle-now.
import { Router, type Request } from 'express';
import type { ServerComponentModule, ServerContext } from '../../context.ts';
import { AppError, validationFailed } from '../../errors.ts';
import { isPlainObject, parseTableId } from '../../validation.ts';
import { recoveryStep1 } from './repository.ts';
import { createRecoveryService, offerSettled, type RecoveryService } from './service.ts';
import { settleOverdue, startSettleCheck } from './settle.ts';

const serviceOf = (ctx: ServerContext) => ctx.services.recovery as unknown as RecoveryService;

function single(value: unknown): string | undefined {
  if (Array.isArray(value)) return single(value[0]);
  return typeof value === 'string' ? value : undefined;
}

/** An id from the path: 1 to 64 characters, else NOT_FOUND (it can name no offer). */
function readOfferId(raw: string | undefined): string {
  if (!raw || raw.length > 64) throw new AppError('NOT_FOUND', 'We couldn\'t find this offer for your table.', 404);
  return raw;
}

/** BR23.5: the visit's offers, only while it is the table's open visit (else TABLE_CLOSED). */
function visitOffers(ctx: ServerContext, req: Request, rawVisitId: string | undefined) {
  const tableId = parseTableId(req.params.tableId);
  if (rawVisitId === undefined || rawVisitId === '' || rawVisitId.length > 64) {
    throw validationFailed('visitId is required.', { field: 'visitId' });
  }
  const service = serviceOf(ctx);
  return ctx.withReadTransaction((tx) => {
    if (!ctx.services.tables.isVisitOpen(tx, tableId, rawVisitId)) {
      throw new AppError('TABLE_CLOSED', 'This table was closed.', 409, { currentVisitId: ctx.services.tables.getCurrentVisitId(tx, tableId) });
    }
    return { offers: service.listForVisit(tx, tableId, rawVisitId) };
  });
}

const recovery: ServerComponentModule = {
  name: 'recovery',
  dataSteps: [{ id: 'recovery:1', run: recoveryStep1 }],
  services: (ctx) => createRecoveryService(ctx) as unknown as Record<string, unknown>,
  router: (ctx) => {
    const service = serviceOf(ctx);
    // BR23.4: an order finishing first closes its open offers, inside that change's transaction.
    ctx.services.ordering.onStatusChange((tx, change) => service.onOrderStatus(tx, change));
    // BR23.3: the start-up pass runs here, before the server listens, then every second.
    ctx.onClose(startSettleCheck(ctx, service));

    const router = Router();
    router.get('/tables/:tableId/offers', (req, res) => {
      res.json(visitOffers(ctx, req, single(req.query.visitId)));
    });
    router.get('/tables/:tableId/visits/:visitId/offers', (req, res) => {
      res.json(visitOffers(ctx, req, req.params.visitId));
    });
    router.post('/offers/:offerId/answer', (req, res) => {
      const offerId = readOfferId(req.params.offerId);
      const result = ctx.withWriteTransaction((tx) => service.answer(tx, offerId, req.body));
      // The order had finished: the offer is closed (committed above) and the diner is told what happened.
      if (result.kind === 'order-finished') throw offerSettled(result.offer);
      res.json(result.offer);
    });

    // Test hooks only (the server then listens on 127.0.0.1): move the recovery clock, and settle now.
    if (ctx.config.enableTestHooks) {
      router.post('/test/recovery/clock', (req, res) => {
        const body: unknown = req.body;
        if (!isPlainObject(body) || typeof body.offsetMs !== 'number' || !Number.isFinite(body.offsetMs)) {
          throw validationFailed('offsetMs must be a number of milliseconds.', { field: 'offsetMs' });
        }
        service.clock.setClockForTests(body.offsetMs);
        res.json({ offsetMs: body.offsetMs });
      });
      router.post('/test/recovery/settle-now', (_req, res) => {
        res.json(settleOverdue(ctx, service));
      });
    }
    return router;
  },
  staffRouter: (ctx) => {
    const service = serviceOf(ctx);
    const router = Router();
    router.get('/recovery/marks', (_req, res) => {
      res.json({ offers: ctx.withReadTransaction((tx) => service.listOpen(tx)) });
    });
    router.post('/recovery/marks', (req, res) => {
      res.status(201).json(ctx.withWriteTransaction((tx) => service.markDish(tx, req.body)));
    });
    return router;
  },
};

export default recovery;
