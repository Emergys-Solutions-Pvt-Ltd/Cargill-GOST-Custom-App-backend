import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../../utils/httpError.js';
import { paginationQuery } from '../../utils/pagination.js';
import { parse } from '../../utils/validate.js';
import { getTicketDetail, listTickets, type TicketModule } from './tickets.repository.js';
import { toTicketDetail, toTicketListItem } from './tickets.mapper.js';

// Mounted at /api/modules/:moduleId/tickets (requireModuleAccess has already resolved res.locals.ticketModule).
// Read only: tickets are created and changed in the source systems.
const router = Router();

const listQuery = z.object({
  search: z.string().trim().default(''),
  status: z
    .string()
    .trim()
    .default('ALL')
    .transform((s) => (s.toUpperCase() === 'ALL' ? 'ALL' : s)),
  team: z
    .string()
    .trim()
    .default('ALL')
    .transform((s) => (s === '' || s.toUpperCase() === 'ALL' ? 'ALL' : s)),
  date: z.iso.date().optional().or(z.literal('').transform(() => undefined)).transform((d) => d ?? null),
  ...paginationQuery,
});

const codeParam = z.object({ ticketId: z.string().trim().min(1).max(30) });

/** GET /api/modules/:moduleId/tickets?search=&status=&team=&date=&page=&limit= - Landing Page (list and search) */
router.get('/', async (req, res) => {
  const ticketModule = res.locals.ticketModule as TicketModule;
  const filters = parse(listQuery, req.query);
  const { rows, ...meta } = await listTickets(ticketModule.id, filters);
  res.json({ data: rows.map(toTicketListItem), ...meta });
});

/** GET /api/modules/:moduleId/tickets/:ticketId - Detail Page and the other pages of one ticket */
router.get('/:ticketId', async (req, res) => {
  const ticketModule = res.locals.ticketModule as TicketModule;
  const { ticketId } = parse(codeParam, req.params);
  const detail = await getTicketDetail(ticketId);
  // A ticket of another module is "not found" here, so module access cannot be bypassed
  if (!detail || detail.ticket.applicationCode !== ticketModule.code) {
    throw HttpError.notFound(`Ticket '${ticketId}' not found in ${ticketModule.name}`);
  }
  res.json(toTicketDetail(detail));
});

export default router;
