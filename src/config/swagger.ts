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
      },
    },
    security: [{ bearerAuth: [] }],
    tags: [
      { name: "Health", description: "Service health check" },
      { name: "Auth", description: "Authentication & user context" },
      {
        name: "RBAC",
        description: "Role-based access control — users, groups, queues, departments",
      },
    ],
  },
  // Scan all route files for @swagger JSDoc comments
  // New modules must be added here to show up in /api-docs.
  apis: ["health", "auth", "rbac"].map(routeGlob),
};

export const swaggerSpec = swaggerJsdoc(options);

export default swaggerSpec;
