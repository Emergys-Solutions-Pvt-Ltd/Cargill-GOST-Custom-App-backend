import type { ObjectSchema } from "joi";
import { describe, expect, it } from "vitest";
import { getBillingHistorySchema, getTicketBillingSchema } from "./billing.schema.js";

/** Same options as the validate middleware. */
const check = (schema: ObjectSchema, body: unknown) =>
  schema.validate(body, { abortEarly: false, stripUnknown: true, convert: true });

/** The distinct failing field paths (Joi may report a field twice). */
const errorPaths = (schema: ObjectSchema, body: unknown) => [
  ...new Set((check(schema, body).error?.details ?? []).map((d) => d.path.join("."))),
];

describe("billing detail schemas", () => {
  it.each([
    ["getTicketBillingSchema", getTicketBillingSchema, "ticketId"],
    ["getBillingHistorySchema", getBillingHistorySchema, "ticketHistoryId"],
  ] as const)("%s requires a trimmed, non-empty string id", (_name, schema, field) => {
    const { error, value } = check(schema, { [field]: "  DEMOFAC0001  ", extra: 1 });
    expect(error).toBeUndefined();
    expect(value).toEqual({ [field]: "DEMOFAC0001" });

    expect(errorPaths(schema, {})).toEqual([field]);
    expect(errorPaths(schema, { [field]: "" })).toEqual([field]);
    expect(errorPaths(schema, { [field]: "   " })).toEqual([field]);
    expect(errorPaths(schema, { [field]: null })).toEqual([field]);
    expect(errorPaths(schema, { [field]: 123 })).toEqual([field]);
    expect(errorPaths(schema, { [field]: ["A"] })).toEqual([field]);
  });

  it("getTicketBillingSchema does not accept ticketHistoryId instead of ticketId", () => {
    expect(errorPaths(getTicketBillingSchema, { ticketHistoryId: "A" })).toEqual(["ticketId"]);
  });

  it("getBillingHistorySchema does not accept ticketId instead of ticketHistoryId", () => {
    expect(errorPaths(getBillingHistorySchema, { ticketId: "A" })).toEqual(["ticketHistoryId"]);
  });
});
