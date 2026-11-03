/**
 * OpenAPI 3 description of the REST API, served by Swagger UI at /api/docs and as JSON at
 * /api/docs/openapi.json (?download=1 for a file). Keep in sync with the *.routes.ts files.
 */
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: object, description = 'OK') => ({ description, content: { 'application/json': { schema } } });
const body = (schema: object, required = true) => ({ required, content: { 'application/json': { schema } } });
const errors = (...codes: number[]) =>
  Object.fromEntries(codes.map((c) => [String(c), { $ref: `#/components/responses/Error${c}` }]));
const paged = (item: string, key = 'data') => ({
  allOf: [ref('PageMeta'), { type: 'object', required: [key], properties: { [key]: { type: 'array', items: ref(item) } } }],
});

const nullableString = { type: 'string', nullable: true };
const money = { type: 'string', pattern: '^\\d+\\.\\d{2}$', example: '15000.00' };
const status = {
  type: 'string', maxLength: 20, example: 'Pending',
  description: 'A status code from GET /lookups; matched case-insensitively',
};
export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Cargill GOST Custom Apps API',
    version: '1.0.0',
    description: [
      'REST API behind the Cargill GOST ticket modules: Daily Action Ticket (DAT), Secondary School Payment Ticket (SSPT),',
      'Payment Ticket Pending (PTP), Billing (BILL), LSG, Adjustment (ADJ), AF Payment (AFP) and RT.',
      'Tickets can only be read; users and their module access (Admin Portal) can be managed.',
      '',
      '**Auth**: call `POST /auth/login`, then click **Authorize** and paste the returned `token`.',
      'Demo users (password `password`): `admin@cargill.com` (Admin), `dat.user@cargill.com`, `payments.user@cargill.com`, `billing.user@cargill.com`, `user@cargill.com`.',
      '',
      '**Errors** are `{ "message": "..." }`; validation errors also carry `details`.',
      'Database function errors map CA400 → 400, CA404 → 404, CA409 → 409.',
      '',
      '[Download this OpenAPI JSON](/api/docs/openapi.json?download=1)',
    ].join('\n'),
  },
  servers: [{ url: '/api', description: 'This server' }],
  tags: [
    { name: 'System' },
    { name: 'Auth', description: 'Login screen' },
    { name: 'Tickets', description: 'Landing Page and ticket pages of every module (read only)' },
    { name: 'Files', description: 'Signed attachment downloads (no bearer token)' },
    { name: 'Users', description: 'Admin Portal > Users: add / remove / update users (admin only)' },
    { name: 'Lookups', description: 'Ticket statuses' },
  ],
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        tags: ['System'], summary: 'Service and database health', security: [],
        responses: {
          200: json(ref('Health')),
          503: json(ref('Health'), 'Database unreachable'),
        },
      },
    },
    '/docs/openapi.json': {
      get: {
        tags: ['System'], summary: 'This OpenAPI document', security: [],
        parameters: [{ name: 'download', in: 'query', schema: { type: 'string', enum: ['1'] }, description: 'Send as a file attachment' }],
        responses: { 200: json({ type: 'object' }) },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'], summary: 'Sign in with email or short username', security: [],
        requestBody: body(ref('LoginRequest')),
        responses: {
          200: json(ref('LoginResponse')),
          ...errors(400, 401),
          403: { $ref: '#/components/responses/Error403' },
          501: json(ref('Error'), 'Azure AD sign-in not configured (isAD = true)'),
        },
      },
    },
    '/modules/{moduleId}/tickets': {
      parameters: [{ $ref: '#/components/parameters/ModuleId' }],
      get: {
        tags: ['Tickets'], summary: 'Landing Page: tickets of one module (newest ticket date first)',
        parameters: [
          { $ref: '#/components/parameters/Search' },
          { name: 'status', in: 'query', schema: { ...status, default: 'ALL' }, description: '`ALL` or a status code' },
          { name: 'team', in: 'query', schema: { type: 'string', default: 'ALL' }, example: 'Payment Control', description: '`ALL` or a team ("Equipment" / "Assigned Team")' },
          { name: 'date', in: 'query', schema: { type: 'string', format: 'date' }, description: 'Ticket date' },
          { $ref: '#/components/parameters/Page' },
          { $ref: '#/components/parameters/Limit' },
        ],
        responses: { 200: json(paged('TicketListItem')), ...errors(400, 401, 403, 404) },
      },
    },
    '/modules/{moduleId}/tickets/{ticketId}': {
      parameters: [{ $ref: '#/components/parameters/ModuleId' }, { $ref: '#/components/parameters/TicketId' }],
      get: {
        tags: ['Tickets'], summary: 'Detail Page and the other pages of one ticket',
        description: 'Header, document rows of every section (`sections`), attachments and history. A ticket of another module is a 404.',
        responses: { 200: json(ref('TicketDetail')), ...errors(400, 401, 403, 404) },
      },
    },
    '/files/attachments/{id}': {
      get: {
        tags: ['Files'], summary: 'Open or download a ticket attachment', security: [],
        description: 'Use the `url` values returned by the ticket endpoints; links expire (FILE_URL_TTL_SECONDS).',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
          { name: 'expires', in: 'query', required: true, schema: { type: 'integer' } },
          { name: 'sig', in: 'query', required: true, schema: { type: 'string' } },
          { name: 'download', in: 'query', schema: { type: 'string', enum: ['1'] }, description: 'Send as a file attachment' },
        ],
        responses: {
          200: { description: 'The file', content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } } },
          ...errors(400, 403, 404),
        },
      },
    },
    '/users': {
      get: {
        tags: ['Users'], summary: 'Users (newest first)',
        parameters: [
          { $ref: '#/components/parameters/Search' },
          { name: 'appFilter', in: 'query', schema: { type: 'string', default: 'ALL' }, example: 'DAT', description: 'Module code' },
          { name: 'roleFilter', in: 'query', schema: { type: 'string', default: 'ALL', enum: ['ALL', 'Admin', 'User'] } },
          { $ref: '#/components/parameters/Page' },
          { $ref: '#/components/parameters/Limit' },
        ],
        responses: { 200: json(paged('User')), ...errors(400, 401, 403) },
      },
      post: {
        tags: ['Users'], summary: 'Create a user ("Add New User")',
        requestBody: body(ref('CreateUserRequest')),
        responses: { 201: json(ref('UserEnvelope'), 'Created'), ...errors(400, 401, 403, 409) },
      },
    },
    '/users/{id}': {
      parameters: [{ $ref: '#/components/parameters/UserId' }],
      put: {
        tags: ['Users'], summary: 'Update name / email / role / status / assigned apps',
        description: '`assignedApps`, when sent, replaces the current assignments. You cannot suspend or demote yourself.',
        requestBody: body(ref('UpdateUserRequest')),
        responses: { 200: json(ref('UserEnvelope')), ...errors(400, 401, 403, 404, 409) },
      },
      delete: {
        tags: ['Users'], summary: 'Delete a user',
        description: 'Ticket history keeps their name; tickets assigned to them are unassigned. You cannot delete yourself.',
        responses: {
          200: json({ type: 'object', properties: { message: { type: 'string' }, data: { type: 'object', properties: { id: { type: 'integer' } } } } }),
          ...errors(400, 401, 403, 404),
        },
      },
    },
    '/users/{id}/status': {
      parameters: [{ $ref: '#/components/parameters/UserId' }],
      patch: {
        tags: ['Users'], summary: 'Activate / suspend; omitting status flips the current one',
        requestBody: body({ type: 'object', properties: { status: { type: 'string', enum: ['Active', 'Suspended'] } } }, false),
        responses: { 200: json(ref('UserEnvelope')), ...errors(400, 401, 403, 404) },
      },
    },
    '/lookups': {
      get: { tags: ['Lookups'], summary: 'Active ticket statuses', responses: { 200: json(ref('Lookups')), ...errors(401) } },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Token from POST /auth/login' },
    },
    parameters: {
      ModuleId: {
        name: 'moduleId', in: 'path', required: true, description: 'Module code (case-insensitive)',
        schema: { type: 'string', example: 'DAT', enum: ['DAT', 'SSPT', 'PTP', 'BILL', 'LSG', 'ADJ', 'AFP', 'RT'] },
      },
      TicketId: { name: 'ticketId', in: 'path', required: true, schema: { type: 'string', example: 'DAT-0001495732' } },
      UserId: { name: 'id', in: 'path', required: true, schema: { type: 'integer', minimum: 1 } },
      Search: { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Case-insensitive "contains" match' },
      Page: { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 }, description: 'Clamped to the last page' },
      Limit: { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 5 } },
    },
    responses: {
      Error400: json(ref('Error'), 'Invalid request'),
      Error401: json(ref('Error'), 'Missing, invalid or expired token'),
      Error403: json(ref('Error'), 'Not allowed for this user / module'),
      Error404: json(ref('Error'), 'Not found'),
      Error409: json(ref('Error'), 'Conflict (duplicate email or username)'),
    },
    schemas: {
      Error: {
        type: 'object', required: ['message'],
        properties: { message: { type: 'string', example: 'User not found.' }, details: { type: 'object' } },
      },
      Health: {
        type: 'object',
        properties: { status: { type: 'string', enum: ['ok', 'degraded'] }, database: { type: 'string', enum: ['up', 'down'] } },
      },
      PageMeta: {
        type: 'object', required: ['totalItems', 'totalPages', 'page', 'limit'],
        properties: {
          totalItems: { type: 'integer' }, totalPages: { type: 'integer' }, page: { type: 'integer' }, limit: { type: 'integer' },
        },
      },
      LoginRequest: {
        type: 'object', required: ['username', 'password'],
        properties: {
          username: { type: 'string', example: 'admin@cargill.com' },
          password: { type: 'string', format: 'password', example: 'password' },
          isAD: { type: 'boolean', default: false },
        },
      },
      LoginResponse: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, username: { type: 'string' }, name: { type: 'string' }, email: { type: 'string' },
          role: { type: 'string', enum: ['admin', 'user'] },
          assignedApps: { type: 'array', items: { type: 'string' }, example: ['DAT', 'BILL'] },
          token: { type: 'string' },
        },
      },
      TicketListItem: {
        type: 'object',
        properties: {
          id: { type: 'string', example: 'DAT-0001495732' },
          moduleId: { type: 'string', example: 'DAT' },
          status,
          team: { ...nullableString, example: 'Payment Control' },
          isHighlighted: { type: 'boolean', description: 'Row shown highlighted on the Landing Page' },
          createdAt: { type: 'string', example: '2026-08-21 02:46 PM' },
          details: { type: 'object', additionalProperties: true, description: 'Module-specific Detail Page fields (observations, last users, bankAccounts, ...)' },
          producerName: { type: 'string', example: 'Agropecuaria Los Talas S.A.' },
          producerTaxId: { ...nullableString, example: '30-70845123-4' },
          contractNumber: nullableString, product: nullableString, campaign: { ...nullableString, example: '2025/26' },
          branch: nullableString,
          ticketDate: { type: 'string', format: 'date' }, dueDate: { type: 'string', format: 'date', nullable: true },
          currencyCode: { type: 'string', example: 'ARS' },
          amount: money, pendingAmount: money,
          assignedUser: ref('NamedRef'),
          attachmentCount: { type: 'integer' },
        },
      },
      TicketLine: {
        type: 'object', description: 'One document row of a ticket page',
        properties: {
          id: { type: 'integer' }, lineNo: { type: 'integer' },
          documentNumber: nullableString, reference: nullableString, description: nullableString,
          documentDate: { type: 'string', format: 'date', nullable: true }, dueDate: { type: 'string', format: 'date', nullable: true },
          quantity: { ...nullableString, description: 'Tons' },
          amount: { ...money, nullable: true }, balance: { ...money, nullable: true },
          status: { ...nullableString, example: 'Open' },
          data: { type: 'object', additionalProperties: true, description: "The section's own columns (and pop-up fields)" },
        },
      },
      TicketAttachment: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, fileName: { type: 'string' }, url: { type: 'string', description: 'Signed, expiring link' },
          title: nullableString, type: { type: 'string', example: 'application/pdf' }, size: { ...nullableString, example: '245 KB' },
          category: { type: 'string', example: 'Certificate' }, uploadedBy: nullableString, uploadedAt: nullableString,
        },
      },
      TicketHistoryEntry: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, action: { type: 'string', example: 'Status changed' },
          fromStatus: nullableString, toStatus: nullableString, comment: nullableString,
          fieldName: { ...nullableString, example: 'Status' }, oldValue: nullableString, newValue: nullableString,
          performedBy: nullableString, performedAt: { type: 'string', example: '2026-10-03 09:30 AM' },
        },
      },
      TicketDetail: {
        allOf: [
          ref('TicketListItem'),
          {
            type: 'object',
            properties: {
              moduleName: { type: 'string', example: 'Daily Action Ticket' },
              description: nullableString, updatedAt: nullableString,
              sections: {
                type: 'object', description: 'Document rows per page; every key is present (empty when the module does not use it)',
                properties: Object.fromEntries(
                  ['certifications', 'settlements', 'payments', 'authorizationsSalesOutstanding', 'balanceProducer',
                    'servicesPendingBill', 'billPendingFreights', 'unsoldStocks', 'pendingPayments', 'loads', 'advances']
                    .map((key) => [key, { type: 'array', items: ref('TicketLine') }]),
                ),
              },
              attachments: { type: 'array', items: ref('TicketAttachment') },
              history: { type: 'array', items: ref('TicketHistoryEntry'), description: 'Newest first' },
            },
          },
        ],
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, username: { type: 'string' }, name: { type: 'string' }, email: { type: 'string' },
          role: { type: 'string', enum: ['Admin', 'User'] }, status: { type: 'string', enum: ['Active', 'Suspended'] },
          authProvider: { type: 'string', enum: ['LOCAL', 'AD'] },
          assignedApps: { type: 'array', items: { type: 'string' }, example: ['DAT', 'BILL'] },
        },
      },
      UserEnvelope: { type: 'object', properties: { message: { type: 'string' }, data: ref('User') } },
      CreateUserRequest: {
        type: 'object', required: ['name', 'email'],
        properties: {
          name: { type: 'string' }, email: { type: 'string', format: 'email' },
          username: { type: 'string', description: 'Defaults to the email' },
          role: { type: 'string', enum: ['Admin', 'User'], default: 'User', description: 'Case-insensitive' },
          authProvider: { type: 'string', enum: ['LOCAL', 'AD'], default: 'AD' },
          password: { type: 'string', format: 'password', minLength: 8, description: 'Required for LOCAL users' },
          assignedApps: { type: 'array', items: { type: 'string' }, default: [], example: ['DAT', 'BILL'] },
        },
      },
      UpdateUserRequest: {
        type: 'object', minProperties: 1,
        properties: {
          name: { type: 'string' }, email: { type: 'string', format: 'email' },
          role: { type: 'string', enum: ['Admin', 'User'] },
          status: { type: 'string', enum: ['Active', 'Suspended'] },
          assignedApps: { type: 'array', items: { type: 'string' } },
        },
      },
      Lookups: {
        type: 'object',
        properties: {
          statuses: {
            type: 'array', description: 'Active statuses in workflow order',
            items: { type: 'object', properties: { code: { type: 'string' }, name: { type: 'string' }, color: ref('StatusColor') } },
          },
        },
      },
      NamedRef: { type: 'object', nullable: true, properties: { id: { type: 'integer' }, name: { type: 'string' } } },
      StatusColor: { type: 'string', enum: ['warning', 'info', 'success', 'danger', 'neutral'], description: 'Status pill style' },
    },
  },
} as const;
