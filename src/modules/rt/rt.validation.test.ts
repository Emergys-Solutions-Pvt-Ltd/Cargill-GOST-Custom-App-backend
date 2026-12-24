import type { ObjectSchema } from "joi";
import { describe, expect, it } from "vitest";
import { getRtTicketDetailsSchema } from "./rt.validation.js";

/** Same options as the validate middleware. */
const check = (schema: ObjectSchema, body: unknown) =>
  schema.validate(body, { abortEarly: false, stripUnknown: true, convert: true });

/** The distinct failing field paths (Joi may report a field twice). */
const errorPaths = (schema: ObjectSchema, body: unknown) => [
  ...new Set((check(schema, body).error?.details ?? []).map((d) => d.path.join("."))),
];

const ID_15 = "a0B5g00000AbCdE";
const ID_18 = "a0B5g00000AbCdEFGH";
const schema = getRtTicketDetailsSchema;

describe("getRtTicketDetailsSchema", () => {
  it("accepts a 15- or 18-char record id, trimmed, and drops unknown fields", () => {
    expect(check(schema, { ticketId: ID_15 }).value).toEqual({ ticketId: ID_15 });
    expect(check(schema, { ticketId: `  ${ID_18}  `, extra: 1 }).value).toEqual({
      ticketId: ID_18,
    });
  });

  it.each([
    ["missing", {}],
    ["empty", { ticketId: "" }],
    ["whitespace", { ticketId: "   " }],
    ["null", { ticketId: null }],
    ["a number", { ticketId: 123456789012345 }],
    ["14 chars", { ticketId: ID_15.slice(0, 14) }],
    ["16 chars", { ticketId: `${ID_15}X` }],
    ["19 chars", { ticketId: `${ID_18}X` }],
    ["a very long id", { ticketId: "x".repeat(300) }],
    ["punctuation", { ticketId: "a0B5g00000AbC-E" }],
    ["SQL", { ticketId: "' OR 1=1 --xxxxx" }],
    ["a non-ASCII letter", { ticketId: "a0B5g00000AbCdñ" }],
  ])("rejects a ticketId that is %s", (_label, body) => {
    expect(errorPaths(schema, body)).toEqual(["ticketId"]);
  });

  it("explains the id format", () => {
    expect(check(schema, { ticketId: "abc" }).error?.details[0]?.message).toBe(
      '"ticketId" must be a 15 or 18 character record id',
    );
  });
});
