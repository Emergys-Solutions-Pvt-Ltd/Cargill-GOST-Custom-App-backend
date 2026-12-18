import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { MESSAGES } from "./constants/message.constants.js";
import { pgError, queryResult } from "./test/helpers.js";

// Requests run through the real app (middleware → validation → controller → service → model);
// only the DB pool is fake.
const { query, connect } = vi.hoisted(() => ({ query: vi.fn(), connect: vi.fn() }));

vi.mock("./config/db.js", () => ({
  default: () => ({ query, connect }),
  getPool: () => ({ query, connect }),
  checkConnection: vi.fn(),
  closePool: vi.fn(),
}));

const { default: app } = await import("./app.js");

describe("app", () => {
  it.each(["/health", "/api/health"])("GET %s reports UP without touching the DB", async (path) => {
    const res = await request(app).get(path);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, data: { status: "UP" } });
    expect(query).not.toHaveBeenCalled();
  });

  it("sets no-cache headers on API responses", async () => {
    const res = await request(app).get("/health");

    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.headers.pragma).toBe("no-cache");
  });

  it.each([
    ["an unknown path", "post", "/api/does-not-exist"],
    ["GET on a POST-only route", "get", "/api/lsg/get-data"],
  ] as const)("returns a JSON 404 for %s", async (_label, method, path) => {
    const res = await request(app)[method](path);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: MESSAGES.notFound.messageText });
  });

  it("returns 400 for malformed JSON", async () => {
    const res = await request(app)
      .post("/api/lsg/get-data")
      .set("Content-Type", "application/json")
      .send('{"page": 1,');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: MESSAGES.invalidJson.messageText });
  });

  it("returns 413 for a body over the 100 kb limit", async () => {
    const res = await request(app)
      .post("/api/lsg/get-data")
      .send({ globalSearch: "a".repeat(120_000) });

    expect(res.status).toBe(413);
    expect(res.body).toEqual({ success: false, message: MESSAGES.payloadTooLarge.messageText });
  });

  it("returns 422 with field errors for an invalid body, without querying the DB", async () => {
    const res = await request(app).post("/api/lsg/get-data").send({ pageSize: 0, page: "x" });

    expect(res.status).toBe(422);
    expect(res.body.errors).toEqual({
      page: "page must be a number",
      pageSize: "pageSize must be greater than or equal to 1",
    });
    expect(query).not.toHaveBeenCalled();
  });

  it("returns 422 for a non-JSON body instead of crashing", async () => {
    const res = await request(app)
      .post("/api/lsg/get-lsg-details")
      .set("Content-Type", "text/plain")
      .send("ticketId=1");

    expect(res.status).toBe(422);
    expect(res.body.errors).toEqual({ ticketId: "ticketId is required" });
  });

  it("serves an LSG landing page end to end", async () => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)")
        ? queryResult([{ total: "11" }])
        : queryResult([{ id: "L1", ticketNumber: "LSG-1" }]),
    );

    const res = await request(app).post("/api/lsg/get-data").send({ page: 2, status: "Open" });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      message: MESSAGES.ticketsFetched.messageText,
      data: {
        tickets: [{ id: "L1", ticketNumber: "LSG-1" }],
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

  it("returns a generic 500 (no SQL details) when the DB fails", async () => {
    query.mockRejectedValue(new Error('relation "gost.tbl_gost_stl_lsg" does not exist'));

    const res = await request(app).post("/api/lsg/get-data").send({});

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ success: false, message: MESSAGES.internalServerError.messageText });
  });

  it("returns 409 when adding a user whose email already exists", async () => {
    query.mockRejectedValue(pgError("23505", "gost_uq_app_user_email_ci"));

    const res = await request(app).post("/api/rbac/add-user").send({
      roleCode: "user",
      userName: "Test User",
      email: "test.user@cargill.com",
      phoneNo: "+919876543210",
    });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ success: false, message: MESSAGES.userAlreadyExists.messageText });
  });
});
