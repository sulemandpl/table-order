// StaffAccess component (new in v2): PIN sign-in, the staff check and Sign out
// (contracts C8 and C14 requireStaff; BR1.1 to BR1.11).
import { Router } from 'express';
import type { ServerComponentModule, ServerContext } from '../../context.ts';
import { validationFailed } from '../../errors.ts';
import { isPlainObject } from '../../validation.ts';
import { createStaffTables } from './repository.ts';
import { CLEANUP_EVERY_MS, createStaffAccess, type StaffAccessService } from './service.ts';

const serviceOf = (ctx: ServerContext) => ctx.services.staffAccess as unknown as StaffAccessService;

const staffAccess: ServerComponentModule = {
  name: 'staff-access',
  createTables: createStaffTables,
  services: (ctx) => createStaffAccess(ctx) as unknown as Record<string, unknown>,
  router: (ctx) => {
    const service = serviceOf(ctx);

    // BR1.10: delete old sign-ins and wrong-PIN counts every 10 minutes.
    const cleanupTimer = setInterval(() => {
      try {
        service.runCleanup();
      } catch (error) {
        console.error('Cleaning up old staff sign-ins failed:', error);
      }
    }, CLEANUP_EVERY_MS);
    cleanupTimer.unref?.();
    ctx.onClose(() => clearInterval(cleanupTimer));

    const router = Router();
    // C8: never 401, so the PIN screen can ask.
    router.get('/staff/session', (req, res) => {
      res.json(service.status(req));
    });
    router.post('/staff/session', (req, res) => {
      res.json(service.signIn(req, res, req.body));
    });
    router.delete('/staff/session', (req, res) => {
      service.signOut(req, res);
      res.status(204).end();
    });

    // BR1.11: only with ENABLE_TEST_HOOKS=1 (the server then listens on 127.0.0.1 only).
    if (ctx.config.enableTestHooks) {
      router.post('/test/staff/reset-attempts', (_req, res) => {
        res.json({ cleared: service.resetAttempts() });
      });
      router.post('/test/staff/clock', (req, res) => {
        const body: unknown = req.body;
        if (!isPlainObject(body) || typeof body.offsetMs !== 'number' || !Number.isFinite(body.offsetMs)) {
          throw validationFailed('offsetMs must be a number of milliseconds.');
        }
        service.setClockOffset(body.offsetMs);
        res.json({ offsetMs: body.offsetMs });
      });
    }
    return router;
  },
};

export default staffAccess;
