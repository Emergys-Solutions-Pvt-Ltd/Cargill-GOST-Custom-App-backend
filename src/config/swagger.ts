import path from "node:path";
import { fileURLToPath } from "node:url";
import swaggerJsdoc from "swagger-jsdoc";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

// Route files are `.ts` under `tsx` (dev) and `.js` under `dist/` (prod) — scan both.
const routeGlob = (moduleName: string): string =>
  path
    .join(currentDir, "..", "modules", moduleName, `${moduleName}.routes.{ts,js}`)
    .replace(/\\/g, "/");

type SchemaProp = { type: string; nullable: true };

// Builds "<label> 1".."<label> 15" nullable properties; `numberIdx` marks which indexes are numeric.
const numberedFields = (label: string, numberIdx: number[] = []): Record<string, SchemaProp> =>
  Object.fromEntries(
    Array.from({ length: 15 }, (_, i) => [
      `${label} ${i + 1}`,
      { type: numberIdx.includes(i + 1) ? "number" : "string", nullable: true as const },
    ]),
  );

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Cargill Ticketing System API",
      version: "1.0.0",
      description:
        "REST API documentation for the Cargill Ticketing System backend. All protected endpoints require a Bearer JWT access token issued by Azure AD.",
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
          description: "Azure AD access token — paste the token without the `Bearer ` prefix.",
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
            message: {
              type: "string",
              example: "Validation failed. Please check the errors and try again.",
            },
            errors: {
              type: "object",
              additionalProperties: { type: "string" },
              description: "Field -> message map; only on 422 validation errors",
              example: { ticketId: "ticketId is required" },
            },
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
        // Mirrors `PendingPaymentDetailRow` in modules/payment-ticket/payment-ticket.types.ts
        PendingPaymentDetail: {
          type: "object",
          properties: {
            id: { type: "string", example: "DEMOPPY00000000001" },
            "Days Delay": { type: "number", nullable: true },
            Harvest: { type: "string", nullable: true },
            Transmitter: { type: "number", nullable: true },
            Detail: { type: "string", nullable: true },
            "Billing Type": { type: "string", nullable: true },
            "Created Date": { type: "string", nullable: true },
            Aging: { type: "number", nullable: true },
            "Aging 2": { type: "string", nullable: true },
            ...numberedFields("Bank Account"),
            ...numberedFields("Quantity"),
            ...numberedFields("Payment Detail", [4, 5, 6, 7, 8, 9, 10, 11, 12, 13]),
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
        name: "Payment Tickets",
        description: "Payment tickets — landing page, details, country lines, pending payments and history",
      },
      {
        name: "RBAC",
        description: "Role-based access control — users, groups, queues, departments",
      },
      { name: "Adjustment", description: "Adjustment tickets — landing page and details" },
      { name: "AF Payment", description: "AF payment tickets — landing page and details" },
      { name: "Billing", description: "Billing tickets — landing page, details and history" },
      { name: "LSG", description: "LSG tickets — landing page, details, history, stockpiling and farmer bank accounts" },
      { name: "RT", description: "RT tickets — landing page and details" },
      {
        name: "Secondary School Payment",
        description: "Secondary school payment tickets — landing page, details, elevator details and history",
      },
      {
        name: "Daily Action Entries",
        description: "Daily Action Entries — landing page, ticket details, drill-downs and attachments",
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
    "payment-ticket",
    "adjustment",
    "af-payment",
    "billing",
    "daily-action-entry",
    "lsg",
    "rt",
    "secondary-school-payment-ticket",
    "secondarySchoolPayment",
    "dailyActionEntries",
  ].map(routeGlob),
};

export const swaggerSpec = swaggerJsdoc(options);

export default swaggerSpec;
