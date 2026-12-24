import type { ObjectSchema } from "joi";
import { describe, expect, it } from "vitest";
import {
  getAfPaymentBankAccountDetailsSchema,
  getAfPaymentHistorySchema,
  getAfPaymentStockpilingDetailsSchema,
  getAfPaymentTicketDetailsSchema,
} from "./af-payment.validation.js";

/** Same options as the validate middleware. */
const check = (schema: ObjectSchema, body: unknown) =>
  schema.validate(body, { abortEarly: false, stripUnknown: true, convert: true });

/** The distinct failing field paths (Joi may report a field twice). */
const errorPaths = (schema: ObjectSchema, body: unknown) => [
  ...new Set((check(schema, body).error?.details ?? []).map((d) => d.path.join("."))),
];

const ID15 = "a0B5g00000AbCdE";
const ID18 = "a0B5g00000AbCdEFGH";

describe("AF payment detail schemas (ticketId)", () => {
  it.each([
    ["getAfPaymentTicketDetailsSchema", getAfPaymentTicketDetailsSchema],
    ["getAfPaymentBankAccountDetailsSchema", getAfPaymentBankAccountDetailsSchema],
    ["getAfPaymentHistorySchema", getAfPaymentHistorySchema],
    ["getAfPaymentStockpilingDetailsSchema", getAfPaymentStockpilingDetailsSchema],
  ] as const)("%s requires a trimmed 15 or 18 character record id", (_name, schema) => {
    expect(check(schema, { ticketId: ID15 }).error).toBeUndefined();
    expect(check(schema, { ticketId: `  ${ID18}  ` }).value.ticketId).toBe(ID18);

    expect(errorPaths(schema, {})).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "" })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "   " })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: null })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: 123456789012345 })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: ID15.slice(0, 14) })).toEqual(["ticketId"]); // 14
    expect(errorPaths(schema, { ticketId: `${ID15}A` })).toEqual(["ticketId"]); // 16
    expect(errorPaths(schema, { ticketId: `${ID15}AB` })).toEqual(["ticketId"]); // 17
    expect(errorPaths(schema, { ticketId: `${ID18}A` })).toEqual(["ticketId"]); // 19
    expect(errorPaths(schema, { ticketId: "x".repeat(256) })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "a0B5g00000Ab'--" })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "a0B5g0000 AbCdE" })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "a0B5g00000AbCd\0" })).toEqual(["ticketId"]);
  });

  it("explains the record id format", () => {
    expect(
      check(getAfPaymentTicketDetailsSchema, { ticketId: "abc" }).error?.details[0]?.message,
    ).toBe('"ticketId" must be a 15 or 18 character record id');
  });

  it.each([
    ["getAfPaymentTicketDetailsSchema", getAfPaymentTicketDetailsSchema],
    ["getAfPaymentBankAccountDetailsSchema", getAfPaymentBankAccountDetailsSchema],
    ["getAfPaymentHistorySchema", getAfPaymentHistorySchema],
  ] as const)("%s drops unknown fields", (_name, schema) => {
    expect(check(schema, { ticketId: ID15, page: 2, extra: "x" }).value).toEqual({
      ticketId: ID15,
    });
  });
});

describe("getAfPaymentStockpilingDetailsSchema", () => {
  it("defaults page 1 / pageSize 10 and drops unknown fields", () => {
    expect(check(getAfPaymentStockpilingDetailsSchema, { ticketId: ID15, extra: 1 })).toEqual({
      value: { ticketId: ID15, page: 1, pageSize: 10 },
    });
  });

  it("converts numeric strings and accepts the bounds", () => {
    expect(
      check(getAfPaymentStockpilingDetailsSchema, { ticketId: ID15, page: "3", pageSize: "100" })
        .value,
    ).toEqual({ ticketId: ID15, page: 3, pageSize: 100 });
    expect(
      check(getAfPaymentStockpilingDetailsSchema, { ticketId: ID15, page: 1, pageSize: 1 }).error,
    ).toBeUndefined();
  });

  it.each([
    ["page 0", { page: 0 }, "page"],
    ["a negative page", { page: -2 }, "page"],
    ["a decimal page", { page: 1.5 }, "page"],
    ["a text page", { page: "first" }, "page"],
    ["pageSize 0", { pageSize: 0 }, "pageSize"],
    ["pageSize 101", { pageSize: 101 }, "pageSize"],
    ["a decimal pageSize", { pageSize: 9.9 }, "pageSize"],
    ["a text pageSize", { pageSize: "ten" }, "pageSize"],
  ])("rejects %s", (_label, body, field) => {
    expect(errorPaths(getAfPaymentStockpilingDetailsSchema, { ticketId: ID15, ...body })).toEqual([
      field,
    ]);
  });

  it("reports ticketId, page and pageSize together", () => {
    expect(errorPaths(getAfPaymentStockpilingDetailsSchema, { page: 0, pageSize: 101 })).toEqual([
      "ticketId",
      "page",
      "pageSize",
    ]);
  });
});
