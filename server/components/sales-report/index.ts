// SalesReport component (U9, new; found by U5's folder discovery, so server/app.ts is unchanged): the owner's look
// back over the last 30 local days (C18). Staff routes only, behind the staff sign-in (C14 staffRouter; BR30.1):
// GET /api/sales/days and GET /api/sales/days/{date}. It stores nothing [Q6].
import { Router } from 'express';
import type { ServerComponentModule, ServerContext } from '../../context.ts';
import { createSalesReportService, type SalesReportService } from './service.ts';

const serviceOf = (ctx: ServerContext) => ctx.services.salesReport as unknown as SalesReportService;

const salesReport: ServerComponentModule = {
  name: 'sales-report',
  services: (ctx) => createSalesReportService(ctx) as unknown as Record<string, unknown>,
  staffRouter: (ctx) => {
    const service = serviceOf(ctx);
    const router = Router();
    router.get('/sales/days', (_req, res) => {
      res.json(ctx.withReadTransaction((tx) => service.days(tx)));
    });
    router.get('/sales/days/:date', (req, res) => {
      // BR29.4: the date is checked before the read transaction opens.
      const date = service.readDate(req.params.date);
      res.json(ctx.withReadTransaction((tx) => service.day(tx, date)));
    });
    return router;
  },
};

export default salesReport;
