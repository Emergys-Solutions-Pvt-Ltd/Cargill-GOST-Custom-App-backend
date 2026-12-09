import path from "node:path";
import { fileURLToPath } from "node:url";
import swaggerJsdoc from "swagger-jsdoc";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

// Route files are `.ts` under `tsx` (dev) and `.js` under `dist/` (prod) — scan both.
const routeGlob = (moduleName: string): string =>
  path
    .join(currentDir, "..", "modules", moduleName, `${moduleName}.routes.{ts,js}`)
    .replace(/\\/g, "/");

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Cargill Ticketing System API",
      version: "1.0.0",
      description:
        "REST API documentation for the Cargill Ticketing System backend. All protected endpoints require a Bearer JWT token issued by AWS Cognito.",
    },
    servers: [
      {
        // Must match the mount path in app.ts: app.use("/api", apiRouter)
        url: "/api",
        description: "API",
      },
    ],
    components: {
      securitySchemes: {
        // Key must match the `security: - bearerAuth: []` used in route JSDoc
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "AWS Cognito JWT — paste the `id_token` here.",
        },
      },
      schemas: {
        // Envelope produced by res.sendResponse() (middlewares/responseHelper.ts)
        SuccessResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: true },
            message: { type: "string", example: "Fetched successfully." },
            data: { description: "Endpoint-specific payload" },
          },
        },
        ErrorResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            message: { type: "string", example: "Validation error." },
            data: { description: "Optional error details" },
          },
        },
        // Mirrors `filterFields` in modules/ticket/ticket.schema.ts
        TicketFilters: {
          type: "object",
          properties: {
            userId: { type: "integer" },
            roleCode: { type: "string" },
            ticketType: {
              type: "string",
              enum: ["ALL", "SERVICE_REQUEST", "INCIDENT", "TASK"],
              default: "ALL",
            },
            queue: { type: "array", items: { type: "string" } },
            priority: { type: "array", items: { type: "integer" } },
            status: { type: "array", items: { type: "string" } },
            employee: { type: "array", items: { type: "string" }, description: "Incident only" },
            requestor: { type: "array", items: { type: "string" }, description: "Incident only" },
            categoryLevel1: { type: "array", items: { type: "string" }, description: "Incident only" },
            categoryLevel2: { type: "array", items: { type: "string" }, description: "Incident only" },
            categoryLevel3: { type: "array", items: { type: "string" }, description: "Incident only" },
            shortDescription: { type: "string", maxLength: 200 },
            description: { type: "string", maxLength: 200 },
            resolution: { type: "string", maxLength: 200 },
            openDateFrom: { type: "string", format: "date-time" },
            openDateTo: { type: "string", format: "date-time" },
            dueDateFrom: { type: "string", format: "date-time" },
            dueDateTo: { type: "string", format: "date-time" },
            resolveDateFrom: { type: "string", format: "date-time", description: "Incident only" },
            resolveDateTo: { type: "string", format: "date-time", description: "Incident only" },
            closedDateFrom: { type: "string", format: "date-time" },
            closedDateTo: { type: "string", format: "date-time" },
            globalSearch: { type: "string", maxLength: 500 },
          },
        },
      },
    },
    security: [{ bearerAuth: [] }],
    tags: [
      { name: "Health", description: "Service health check" },
      { name: "Auth", description: "Authentication & user context" },
      { name: "Tickets", description: "Ticket management" },
      {
        name: "RBAC",
        description: "Role-based access control — users, groups, queues, departments",
      },
      { name: "Adjustment", description: "Adjustment tickets — landing page and details" },
      { name: "AF Payment", description: "AF payment tickets — landing page and details" },
      { name: "Billing", description: "Billing tickets — landing page" },
      { name: "Daily Action Entry", description: "Daily action entry tickets — landing page" },
      { name: "LSG", description: "LSG tickets — landing page" },
      { name: "RT", description: "RT tickets — landing page and details" },
      {
        name: "Secondary School Payment Ticket",
        description: "Secondary school payment tickets — landing page",
      },
    ],
  },
  // Scan all route files for @swagger JSDoc comments
  // New modules must be added here to show up in /api-docs.
  apis: [
    "health",
    "auth",
    "ticket",
    "rbac",
    "adjustment",
    "af-payment",
    "billing",
    "daily-action-entry",
    "lsg",
    "rt",
    "secondary-school-payment-ticket",
  ].map(routeGlob),
};

export const swaggerSpec = swaggerJsdoc(options);

export default swaggerSpec;
