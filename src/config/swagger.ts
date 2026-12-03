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
        url: "/api",
        description: "API v1",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "AWS Cognito JWT — paste the `id_token` here.",
        },
      },
      schemas: {
        SuccessResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: true },
            message: { type: "string", example: "Fetched successfully." },
            data: { description: "Endpoint-specific payload (omitted when there is none)." },
          },
        },
        ErrorResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            message: { type: "string", example: "Something went wrong." },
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
      {
        name: "LSG",
        description: "LSG details, history, stockpilling and farmer bank accounts",
      },
    ],
  },
  // Scan all route files for @swagger JSDoc comments
  apis: ["health", "auth", "ticket", "rbac", "lsg"].map(routeGlob),
};

export const swaggerSpec = swaggerJsdoc(options);

export default swaggerSpec;
