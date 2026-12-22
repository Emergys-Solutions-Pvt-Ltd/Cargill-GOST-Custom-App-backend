import type { ObjectSchema } from "joi";
import { describe, expect, it } from "vitest";
import {
  getBankAccountDetailsSchema,
  getCountryDetailsSchema,
  getHistorySchema,
  getTicketDetailsSchema,
} from "./adjustment.validation.js";

/** Same options as the validate middleware. */
const check = (schema: ObjectSchema, body: unknown) =>
  schema.validate(body, { abortEarly: false, stripUnknown: true, convert: true });

/** The distinct failing field paths (Joi may report a field twice). */
const errorPaths = (schema: ObjectSchema, body: unknown) => [
  ...new Set((check(schema, body).error?.details ?? []).map((d) => d.path.join("."))),
];

const ID15 = "a0B5g00000XyZ12";
const ID18 = "a0B5g00000XyZ12AAA";

describe("Adjustment detail schemas", () => {
  it.each([
    ["getTicketDetailsSchema", getTicketDetailsSchema],
    ["getCountryDetailsSchema", getCountryDetailsSchema],
    ["getBankAccountDetailsSchema", getBankAccountDetailsSchema],
    ["getHistorySchema", getHistorySchema],
  ] as const)("%s requires a trimmed 15 or 18 character record id", (_name, schema) => {
    expect(check(schema, { ticketId: `  ${ID18}  ` }).value.ticketId).toBe(ID18);
    expect(errorPaths(schema, { ticketId: ID15 })).toEqual([]);
    expect(errorPaths(schema, { ticketId: ID18 })).toEqual([]);

    for (const bad of [
      undefined,
      "",
      "   ",
      null,
      123456789012345, // a number is not converted to a string
      "a0B5g00000XyZ1", // 14 chars
      "a0B5g00000XyZ12A", // 16 chars
      "a0B5g00000XyZ12AA", // 17 chars
      "a0B5g00000XyZ12AAAA", // 19 chars
      "a0B5g00000XyZ1-", // punctuation
      "a0B5g0000'; DROP", // SQL-looking, 16 chars
      "a0B5g00000XyZ\u000012", // NUL character
      "x".repeat(256),
    ]) {
      expect(errorPaths(schema, { ticketId: bad })).toEqual(["ticketId"]);
    }
  });

  it("explains the record id format", () => {
    expect(check(getTicketDetailsSchema, { ticketId: "abc" }).error?.details[0]?.message).toBe(
      '"ticketId" must be a 15 or 18 character record id',
    );
  });

  it("drops unknown fields", () => {
    expect(check(getHistorySchema, { ticketId: ID15, page: 2, extra: "x" }).value).toEqual({
      ticketId: ID15,
    });
  });

  it("getCountryDetailsSchema defaults page 1 / pageSize 10", () => {
    expect(check(getCountryDetailsSchema, { ticketId: ID15 }).value).toEqual({
      ticketId: ID15,
      page: 1,
      pageSize: 10,
    });
  });

  it("getCountryDetailsSchema converts numeric strings and accepts the bounds", () => {
    const { error, value } = check(getCountryDetailsSchema, {
      ticketId: ID15,
      page: "3",
      pageSize: "100",
    });
    expect(error).toBeUndefined();
    expect(value).toEqual({ ticketId: ID15, page: 3, pageSize: 100 });
    expect(errorPaths(getCountryDetailsSchema, { ticketId: ID15, page: 1, pageSize: 1 })).toEqual(
      [],
    );
  });

  it.each([
    ["page 0", { page: 0 }, ["page"]],
    ["a negative page", { page: -2 }, ["page"]],
    ["a decimal page", { page: 1.5 }, ["page"]],
    ["a text page", { page: "abc" }, ["page"]],
    ["pageSize 0", { pageSize: 0 }, ["pageSize"]],
    ["pageSize 101", { pageSize: 101 }, ["pageSize"]],
    ["a decimal pageSize", { pageSize: 9.9 }, ["pageSize"]],
    ["both out of range", { page: 0, pageSize: 101 }, ["page", "pageSize"]],
  ])("getCountryDetailsSchema rejects %s", (_label, body, fields) => {
    expect(errorPaths(getCountryDetailsSchema, { ticketId: ID15, ...body })).toEqual(fields);
  });
});
