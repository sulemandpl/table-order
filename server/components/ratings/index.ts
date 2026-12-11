// Ratings component (U9, new; found by U5's folder discovery, so server/app.ts is unchanged): dish ratings after a
// table closes (C17), the ratings.saved event (C13) and today's best and worst.
// - diner: GET /api/tables/{tableId}/visits/{visitId}/ratings?phoneId= and
//   PUT /api/tables/{tableId}/visits/{visitId}/ratings/{itemId}, only for the table's latest closed visit (BR27.1);
// - staff (behind the staff sign-in, C14 staffRouter): GET /api/ratings/today (BR28, BR30.1).
import { Router } from 'express';
import type { ServerComponentModule, ServerContext } from '../../context.ts';
import { validationFailed } from '../../errors.ts';
import { parseTableId } from '../../validation.ts';
import { createRatingsTables } from './repository.ts';
import { createRatingsService, type RatingsService } from './service.ts';

const serviceOf = (ctx: ServerContext) => ctx.services.ratings as unknown as RatingsService;

/** An id from the path: 1 to 64 characters (a longer one can name no visit or dish). */
function readPathId(raw: string | undefined, field: 'visitId' | 'itemId'): string {
  if (!raw || raw.length > 64) throw validationFailed(`${field} must be 1 to 64 characters.`, { field });
  return raw;
}

function single(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : value;
}

const ratings: ServerComponentModule = {
  name: 'ratings',
  dataSteps: [{ id: 'ratings:1', run: createRatingsTables }],
  services: (ctx) => createRatingsService(ctx) as unknown as Record<string, unknown>,
  router: (ctx) => {
    const service = serviceOf(ctx);
    const router = Router();
    router.get('/tables/:tableId/visits/:visitId/ratings', (req, res) => {
      const tableId = parseTableId(req.params.tableId);
      const visitId = readPathId(req.params.visitId, 'visitId');
      res.json(ctx.withReadTransaction((tx) => service.listForPhone(tx, tableId, visitId, single(req.query.phoneId))));
    });
    router.put('/tables/:tableId/visits/:visitId/ratings/:itemId', (req, res) => {
      const tableId = parseTableId(req.params.tableId);
      const visitId = readPathId(req.params.visitId, 'visitId');
      const itemId = readPathId(req.params.itemId, 'itemId');
      res.json(ctx.withWriteTransaction((tx) => service.rate(tx, tableId, visitId, itemId, req.body)));
    });
    return router;
  },
  staffRouter: (ctx) => {
    const service = serviceOf(ctx);
    const router = Router();
    router.get('/ratings/today', (_req, res) => {
      res.json(ctx.withReadTransaction((tx) => service.today(tx)));
    });
    return router;
  },
};

export default ratings;
