// Specials component (new in v2), server part: launch, portions, ending and the special.* events
// (contracts C11, C13, C14 takePortions; BR6.1 to BR6.5). Its routes are staff-only (staffRouter, BR1.4).
import { Router } from 'express';
import type { ServerComponentModule, ServerContext } from '../../context.ts';
import { createSpecialsTables } from './repository.ts';
import { createSpecialsService, type SpecialsService } from './service.ts';

export const END_CHECK_EVERY_MS = 1000;

const serviceOf = (ctx: ServerContext) => ctx.services.specials as unknown as SpecialsService;

const specials: ServerComponentModule = {
  name: 'specials',
  createTables: createSpecialsTables,
  services: (ctx) => createSpecialsService(ctx) as unknown as Record<string, unknown>,
  router: (ctx) => {
    // BR6.4: a running special ends within 1 second of its endsAt.
    const service = serviceOf(ctx);
    const timer = setInterval(() => {
      try {
        service.endIfTimeUp();
      } catch (error) {
        console.error('Checking the running special failed:', error);
      }
    }, END_CHECK_EVERY_MS);
    timer.unref?.();
    ctx.onClose(() => clearInterval(timer));
    return Router();
  },
  staffRouter: (ctx) => {
    const service = serviceOf(ctx);
    const router = Router();
    router.get('/specials', (_req, res) => {
      res.json(ctx.withReadTransaction((tx) => service.list(tx)));
    });
    router.post('/specials/run', (req, res) => {
      res.status(201).json(ctx.withWriteTransaction((tx) => service.launch(tx, req.body)));
    });
    router.delete('/specials/run', (_req, res) => {
      res.json(ctx.withWriteTransaction((tx) => service.endByStaff(tx)));
    });
    return router;
  },
};

export default specials;
