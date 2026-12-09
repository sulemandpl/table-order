// The staff check as v1's components and the platform use it (C14 requireStaff; BR1.4).
// It defers to ctx.services.staffAccess at request time; without StaffAccess mounted it refuses (fails closed).
import type { Request, RequestHandler, Router } from 'express';
import type { ServerContext } from './context.ts';
import { signInRequired } from './errors.ts';

export function staffOnly(ctx: ServerContext): RequestHandler {
  return (req, res, next) => {
    const staffAccess = ctx.services.staffAccess as ServerContext['services']['staffAccess'] | undefined;
    if (!staffAccess || typeof staffAccess.requireStaff !== 'function') {
      next(signInRequired());
      return;
    }
    staffAccess.requireStaff(req, res, next);
  };
}

interface ExpressLayer {
  route?: { _handles_method(method: string): boolean };
  match(path: string): boolean;
}

/** Does this router have a route for the request's method and path (relative to where it is mounted)? */
export function routerHandles(router: Router, req: Pick<Request, 'method' | 'path'>): boolean {
  const stack = (router as unknown as { stack: ExpressLayer[] }).stack;
  return stack.some((layer) => !!layer.route && layer.match(req.path) && layer.route._handles_method(req.method));
}

/**
 * C14: mounts every component's staffRouter behind the staff check. The check runs only for requests one of
 * these routers handles, so diner routes and unknown routes are never asked for a sign-in.
 */
export function mountStaffRouters(api: Router, ctx: ServerContext, routers: Router[], createRouter: () => Router): void {
  if (routers.length === 0) return;
  const staffApi = createRouter();
  staffApi.use(staffOnly(ctx));
  for (const router of routers) staffApi.use(router);
  api.use((req, res, next) => {
    if (routers.some((router) => routerHandles(router, req))) staffApi(req, res, next);
    else next();
  });
}
