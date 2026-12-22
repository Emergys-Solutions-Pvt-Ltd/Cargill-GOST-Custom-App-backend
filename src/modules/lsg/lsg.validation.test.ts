import type { ObjectSchema } from "joi";
import { describe, expect, it } from "vitest";
import {
  getLsgDetailSchema,
  getLsgFarmerBankAccountsSchema,
  getLsgHistorySchema,
  getLsgStockpilingSchema,
} from "./lsg.schema.js";

/** Same options as the validate middleware. */
const check = (schema: ObjectSchema, body: unknown) =>
  schema.validate(body, { abortEarly: false, stripUnknown: true, convert: true });

/** The distinct failing field paths (Joi may report a field twice). */
const errorPaths = (schema: ObjectSchema, body: unknown) => [
  ...new Set((check(schema, body).error?.details ?? []).map((d) => d.path.join("."))),
];

describe("LSG detail schemas", () => {
  it.each([
    ["getLsgDetailSchema", getLsgDetailSchema, "ticketId"],
    ["getLsgHistorySchema", getLsgHistorySchema, "ticketId"],
    ["getLsgStockpilingSchema", getLsgStockpilingSchema, "ticketId"],
    ["getLsgFarmerBankAccountsSchema", getLsgFarmerBankAccountsSchema, "FarmerId"],
  ] as const)("%s requires a trimmed id of at most 255 chars", (_name, schema, field) => {
    expect(check(schema, { [field]: "  DEMOLSG00000000001  " }).value[field]).toBe(
      "DEMOLSG00000000001",
    );
    expect(errorPaths(schema, {})).toEqual([field]);
    expect(errorPaths(schema, { [field]: "" })).toEqual([field]);
    expect(errorPaths(schema, { [field]: "   " })).toEqual([field]);
    expect(errorPaths(schema, { [field]: null })).toEqual([field]);
    expect(errorPaths(schema, { [field]: 123 })).toEqual([field]);
    expect(errorPaths(schema, { [field]: "x".repeat(256) })).toEqual([field]);
    expect(errorPaths(schema, { [field]: "x".repeat(255) })).toEqual([]);
  });

  it("getLsgStockpilingSchema defaults page 1 / pageSize 10 and bounds them", () => {
    expect(check(getLsgStockpilingSchema, { ticketId: "L1" }).value).toEqual({
      ticketId: "L1",
      page: 1,
      pageSize: 10,
    });
    expect(errorPaths(getLsgStockpilingSchema, { ticketId: "L1", page: 0, pageSize: 101 })).toEqual(
      ["page", "pageSize"],
    );
  });
});
