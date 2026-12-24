import type { RequestHandler } from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { MESSAGES } from "./constants/message.constants.js";
import { pgError, queryResult } from "./test/helpers.js";

// Requests run through the real app (middleware → auth → validation → controller → service → model);
// only the DB pool and the Azure AD token check are fake.
const { query, connect } = vi.hoisted(() => ({ query: vi.fn(), connect: vi.fn() }));

vi.mock("./config/db.js", () => ({
  default: () => ({ query, connect }),
  getPool: () => ({ query, connect }),
  checkConnection: vi.fn(),
  closePool: vi.fn(),
}));

// Stand-in for the Azure AD check (the real one is tested in auth.middleware.test.ts):
// "Bearer test-token" passes as tester@example.com, anything else gets 401.
// A plain function, not vi.fn(), so `mockReset` doesn't wipe it between tests.
const TOKEN = "Bearer test-token";
vi.mock("./middlewares/auth.middleware.js", async () => {
  const { MESSAGES: messages } = await import("./constants/message.constants.js");
  const authenticateJwt: RequestHandler = (req, res, next) => {
    if (req.headers.authorization !== TOKEN) return res.sendResponse(messages.unauthorized);
    req.user = {
      email: "tester@example.com",
      tokenHash: "f".repeat(64),
      exp: 1_798_000_000,
    } as typeof req.user;
    return next();
  };
  return { authenticateJwt };
});

const { default: app } = await import("./app.js");

/** POST with a valid token. */
const post = (path: string) => request(app).post(path).set("Authorization", TOKEN);

/** Every route that must sit behind authenticateJwt (all of /api except health). */
const PROTECTED = [
  "/api/auth/verify-access",
  "/api/auth/update-language",
  "/api/auth/logout",
  "/api/rbac/add-user",
  "/api/rbac/get-users",
  "/api/rbac/edit-user",
  "/api/rbac/delete-users",
  "/api/adjustment/get-ticket-details",
  "/api/adjustment/get-bank-account-details",
  "/api/adjustment/get-history",
  "/api/af-payment/get-ticket-details",
  "/api/af-payment/get-stockpiling-details",
  "/api/af-payment/get-bank-account-details",
  "/api/af-payment/get-history",
  "/api/billing/get-data",
  "/api/billing/get-filter-options",
  "/api/billing/get-billing-details",
  "/api/billing/get-billing-history",
  "/api/lsg/get-data",
  "/api/lsg/get-filter-options",
  "/api/lsg/get-lsg-details",
  "/api/lsg/get-lsg-history",
  "/api/lsg/get-lsg-stockpiling",
  "/api/lsg/get-lsg-farmer-bank-accounts",
  "/api/payment-ticket/get-data",
  "/api/payment-ticket/get-filter-options",
  "/api/rt/get-ticket-details",
  "/api/payment-ticket/get-details",
  "/api/payment-ticket/get-country-details",
  "/api/payment-ticket/get-pending-payment-details",
  "/api/payment-ticket/get-history-details",
  "/api/daily-action-entries/get-data",
  "/api/daily-action-entries/get-filter-options",
  "/api/daily-action-entries/get-ticket-details",
  "/api/daily-action-entries/get-authorization-sales-outstanding",
  "/api/daily-action-entries/get-balance-producer",
  "/api/daily-action-entries/get-services-pending-bills",
  "/api/daily-action-entries/get-bill-pending-freights",
  "/api/daily-action-entries/get-unsold-stocks",
  "/api/daily-action-entries/get-attachments",
  "/api/daily-action-entries/get-history",
  "/api/secondary-school-payment/get-data",
  "/api/secondary-school-payment/get-filter-options",
  "/api/secondary-school-payment/get-secondaryschoolticket-details",
  "/api/secondary-school-payment/get-secondaryticket-elevator-details",
  "/api/secondary-school-payment/get-secondaryticket-history",
];

const SSP_DATA = "/api/secondary-school-payment/get-data";

describe("app", () => {
  it.each(["/health", "/api/health"])(
    "GET %s reports UP without a token or the DB",
    async (path) => {
      const res = await request(app).get(path);

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ success: true, data: { status: "UP" } });
      expect(query).not.toHaveBeenCalled();
    },
  );

  it("sets no-cache headers on API responses", async () => {
    const res = await request(app).get("/health");

    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.headers.pragma).toBe("no-cache");
  });

  it.each(PROTECTED)(
    "POST %s returns 401 without a token, before validation or the DB",
    async (path) => {
      const res = await request(app).post(path).send({});

      expect(res.status).toBe(401);
      expect(res.body).toEqual({ success: false, message: MESSAGES.unauthorized.messageText });
      expect(query).not.toHaveBeenCalled();
    },
  );

  it("returns 401 for a wrong token", async () => {
    const res = await request(app).post(SSP_DATA).set("Authorization", "Bearer wrong").send({});

    expect(res.status).toBe(401);
    expect(query).not.toHaveBeenCalled();
  });

  it.each([
    ["an unknown path", "post", "/api/does-not-exist"],
    ["GET on a POST-only route", "get", SSP_DATA],
    ["a landing page that is not on this branch", "post", "/api/af-payment/get-data"],
    ["a drill-down that is not on this branch", "post", "/api/adjustment/get-country-details"],
    ["the RT landing page (not on this branch)", "post", "/api/rt/get-data"],
  ] as const)("returns a JSON 404 for %s", async (_label, method, path) => {
    const res = await request(app)[method](path).set("Authorization", TOKEN);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: MESSAGES.notFound.messageText });
  });

  it("returns 400 for malformed JSON", async () => {
    const res = await post(SSP_DATA).set("Content-Type", "application/json").send('{"page": 1,');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: MESSAGES.invalidJson.messageText });
  });

  it("returns 413 for a body over the 100 kb limit", async () => {
    const res = await post(SSP_DATA).send({ globalSearch: "a".repeat(120_000) });

    expect(res.status).toBe(413);
    expect(res.body).toEqual({ success: false, message: MESSAGES.payloadTooLarge.messageText });
  });

  it("returns 422 with field errors for an invalid body, without querying the DB", async () => {
    const res = await post(SSP_DATA).send({ pageSize: 0, page: "x" });

    expect(res.status).toBe(422);
    expect(res.body.errors).toEqual({
      page: "page must be a number",
      pageSize: "pageSize must be greater than or equal to 1",
    });
    expect(query).not.toHaveBeenCalled();
  });

  it("returns 422 for a non-JSON body instead of crashing", async () => {
    const res = await post("/api/lsg/get-lsg-details")
      .set("Content-Type", "text/plain")
      .send("ticketId=1");

    expect(res.status).toBe(422);
    expect(res.body.errors).toEqual({ ticketId: "ticketId is required" });
  });

  it("serves the Secondary School landing page end to end", async () => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)")
        ? queryResult([{ total: "11" }])
        : queryResult([{ id: "S1", ticketNumber: "PSE-1" }]),
    );

    const res = await post(SSP_DATA).send({ page: 2, status: "Pendiente" });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      message: MESSAGES.ticketsFetched.messageText,
      data: {
        tickets: [{ id: "S1", ticketNumber: "PSE-1" }],
        pagination: {
          total: 11,
          page: 2,
          pageSize: 10,
          totalPages: 2,
          hasNextPage: false,
          hasPrevPage: true,
        },
      },
    });
  });

  it("logs the token out end to end, storing only its hash until exp", async () => {
    query.mockResolvedValue(queryResult([]));

    const res = await post("/api/auth/logout").send();

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, message: MESSAGES.loggedOut.messageText });
    const insert = query.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO"));
    expect(insert?.[1]).toEqual([
      "f".repeat(64),
      "tester@example.com",
      new Date(1_798_000_000 * 1000),
    ]);
    expect(JSON.stringify(query.mock.calls)).not.toContain("test-token");
  });

  it("returns a generic 500 when the logout cannot be stored", async () => {
    query.mockRejectedValue(new Error('relation "gost.tbl_gost_revoked_token" does not exist'));

    const res = await post("/api/auth/logout").send();

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ success: false, message: MESSAGES.internalServerError.messageText });
  });

  it("serves the RT ticket details end to end", async () => {
    const ticketId = "a0B5g00000AbCdEFGH";
    query.mockImplementation(async (sql: string) =>
      sql.includes("tbl_gost_attachment")
        ? queryResult([{ attachmentId: "AT1", fileName: "rt.pdf" }])
        : queryResult([{ ticketId, ticketNumber: "RT-000001" }]),
    );

    const res = await post("/api/rt/get-ticket-details").send({ ticketId });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      message: MESSAGES.ticketDetailsFetched.messageText,
      data: {
        ticketDetails: { ticketId, ticketNumber: "RT-000001" },
        attachmentDetails: [{ attachmentId: "AT1", fileName: "rt.pdf" }],
      },
    });
  });

  it("returns 404 for an unknown RT ticket", async () => {
    query.mockResolvedValue(queryResult([]));

    const res = await post("/api/rt/get-ticket-details").send({ ticketId: "a0B5g00000AbCdE" });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: MESSAGES.rtNotFound.messageText });
  });

  it("returns 422 for an RT ticketId that is not a record id", async () => {
    const res = await post("/api/rt/get-ticket-details").send({ ticketId: "1; DROP TABLE x" });

    expect(res.status).toBe(422);
    expect(query).not.toHaveBeenCalled();
  });

  it("returns a generic 500 (no SQL details) when the DB fails", async () => {
    query.mockRejectedValue(
      new Error('relation "gost.tbl_gost_stl_pendiente_secundaria" does not exist'),
    );

    const res = await post(SSP_DATA).send({});

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ success: false, message: MESSAGES.internalServerError.messageText });
  });

  it("returns 409 when adding a user whose email already exists", async () => {
    query.mockRejectedValue(pgError("23505", "gost_uq_app_user_email_ci"));

    const res = await post("/api/rbac/add-user").send({
      roleCode: "user",
      userName: "Test User",
      email: "test.user@cargill.com",
      phoneNo: "+919876543210",
    });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ success: false, message: MESSAGES.userAlreadyExists.messageText });
  });
});
