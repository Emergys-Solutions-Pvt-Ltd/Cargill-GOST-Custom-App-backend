import Joi from "joi";
import { describe, expect, it } from "vitest";
import { MESSAGES } from "../constants/message.constants.js";
import { mockNext, mockReq, mockRes } from "../test/helpers.js";
import { validate } from "./validate.middleware.js";

const schema = Joi.object({
  name: Joi.string().trim().max(5).required(),
  page: Joi.number().integer().min(1).default(1),
  tags: Joi.array().items(Joi.string()).default([]),
  nested: Joi.object({ note: Joi.string() }).optional(),
});

/** Runs the middleware on `body` and returns what happened. */
const run = (body: unknown, target: "body" | "query" = "body") => {
  const req = mockReq({ [target]: body });
  const { res, status, json } = mockRes();
  const next = mockNext();
  validate(schema, target)(req, res, next);
  return { req, status, json, next };
};

const expect422 = (r: ReturnType<typeof run>, errors: Record<string, string>) => {
  expect(r.next).not.toHaveBeenCalled();
  expect(r.status).toHaveBeenCalledWith(422);
  expect(r.json).toHaveBeenCalledWith({
    success: false,
    message: MESSAGES.validationError.messageText,
    errors,
  });
};

describe("validate middleware", () => {
  it("replaces the body with the validated value (defaults, conversion, trimming)", () => {
    const r = run({ name: "  ab  ", page: "3" });

    expect(r.next).toHaveBeenCalledWith();
    expect(r.req.body).toEqual({ name: "ab", page: 3, tags: [] });
  });

  it("silently drops unknown fields", () => {
    const r = run({ name: "ab", hacker: "DROP TABLE", nested: { note: "x", extra: 1 } });

    expect(r.next).toHaveBeenCalled();
    expect(r.req.body).toEqual({ name: "ab", page: 1, tags: [], nested: { note: "x" } });
  });

  it("reports every error at once, keyed by field, without quote characters", () => {
    const r = run({ name: "toolong", page: 0 });

    expect422(r, {
      name: "name length must be less than or equal to 5 characters long",
      page: "page must be greater than or equal to 1",
    });
  });

  it("joins nested paths with dots", () => {
    const r = run({ name: "ab", tags: ["ok", 5] });

    expect422(r, { "tags.1": "tags[1] must be a string" });
  });

  it.each([
    ["undefined (no JSON body)", undefined],
    ["null", null],
  ])("treats a %s body as {} so required fields fail with 422", (_label, body) => {
    expect422(run(body), { name: "name is required" });
  });

  it("rejects a body that is not an object", () => {
    const r = run("just a string");

    expect(r.next).not.toHaveBeenCalled();
    expect(r.status).toHaveBeenCalledWith(422);
  });

  it("rejects a NUL character in a top-level string", () => {
    expect422(run({ name: "a\u0000b" }), { name: "name must not contain a NUL character" });
  });

  it("rejects NUL characters inside arrays and nested objects, sorted by path", () => {
    const r = run({ name: "ab", tags: ["ok", "x\u0000"], nested: { note: "\u0000" } });

    expect422(r, {
      "nested.note": "nested.note must not contain a NUL character",
      "tags.1": "tags.1 must not contain a NUL character",
    });
  });

  it("can validate req.query (a getter-only property in Express 5)", () => {
    const req = mockReq();
    Object.defineProperty(req, "query", {
      get: () => ({ name: "ab", page: "2" }),
      configurable: true,
    });
    const { res } = mockRes();
    const next = mockNext();

    validate(schema, "query")(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.query).toEqual({ name: "ab", page: 2, tags: [] });
  });
});
