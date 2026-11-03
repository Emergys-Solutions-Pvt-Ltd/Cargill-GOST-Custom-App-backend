import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Router } from 'express';
import ticketsRoutes from '../../src/modules/tickets/tickets.routes.js';
import lookupsRoutes from '../../src/modules/lookups/lookups.routes.js';
import usersRoutes from '../../src/modules/users/users.routes.js';

/**
 * The ticket modules only read tickets and statuses; the only writes are access control
 * (Admin Portal > Users). Guards against a write endpoint being added to the ticket routes by accident.
 */
type Layer = { route?: { path: string; methods: Record<string, boolean> } };

const endpoints = (router: Router) =>
  (router.stack as Layer[])
    .filter((layer) => layer.route)
    .flatMap((layer) => Object.keys(layer.route!.methods).map((m) => `${m.toUpperCase()} ${layer.route!.path}`))
    .sort();

describe('Read-only API surface', () => {
  for (const [name, router] of Object.entries({ ticketsRoutes, lookupsRoutes })) {
    it(`${name} exposes GET endpoints only`, () => {
      const routes = endpoints(router);
      assert.ok(routes.length > 0);
      assert.deepEqual(routes.filter((r) => !r.startsWith('GET ')), []);
    });
  }

  it('ticket pages: landing list and one ticket', () => {
    assert.deepEqual(endpoints(ticketsRoutes), ['GET /', 'GET /:ticketId']);
  });

  it('user access management stays editable', () => {
    assert.deepEqual(endpoints(usersRoutes), ['DELETE /:id', 'GET /', 'PATCH /:id/status', 'POST /', 'PUT /:id']);
  });
});
