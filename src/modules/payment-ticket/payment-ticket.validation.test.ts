import type { ObjectSchema } from "joi";
import { describe, expect, it } from "vitest";
import {
  getPaginatedTicketSchema,
  getPaymentTicketDetailsSchema,
  getPendingPaymentDetailsSchema,
} from "./payment-ticket.schema.js";

/** Same options as the validate middleware. */
const check = (schema: ObjectSchema, body: unknown) =>
  schema.validate(body, { abortEarly: false, stripUnknown: true, convert: true });

/** The distinct failing field paths (Joi may report a field twice). */
const errorPaths = (schema: ObjectSchema, body: unknown) => [
  ...new Set((check(schema, body).error?.details ?? []).map((d) => d.path.join("."))),
];

describe("payment ticket detail schemas", () => {
  it.each([
    ["getPaymentTicketDetailsSchema", getPaymentTicketDetailsSchema],
    ["getPaginatedTicketSchema", getPaginatedTicketSchema],
    ["getPendingPaymentDetailsSchema", getPendingPaymentDetailsSchema],
  ] as const)("%s requires a trimmed ticketId of at most 255 chars", (_name, schema) => {
    expect(check(schema, { ticketId: "  DEMOPTK00000000001  " }).value.ticketId).toBe(
      "DEMOPTK00000000001",
    );
    expect(errorPaths(schema, {})).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "" })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "   " })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: null })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: 123 })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: ["A"] })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "x".repeat(256) })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "x".repeat(255) })).toEqual([]);
  });

  it.each([
    ["getPaymentTicketDetailsSchema", getPaymentTicketDetailsSchema],
    ["getPendingPaymentDetailsSchema", getPendingPaymentDetailsSchema],
  ] as const)("%s drops unknown fields, including paging", (_name, schema) => {
    expect(check(schema, { ticketId: "PT1", page: 2, extra: "x" }).value).toEqual({
      ticketId: "PT1",
    });
  });

  it("getPaginatedTicketSchema defaults page 1 / pageSize 10 and drops unknown fields", () => {
    expect(check(getPaginatedTicketSchema, { ticketId: "PT1", extra: 1 }).value).toEqual({
      ticketId: "PT1",
      page: 1,
      pageSize: 10,
    });
  });

  it("getPaginatedTicketSchema converts numeric strings and accepts the bounds", () => {
    expect(
      check(getPaginatedTicketSchema, { ticketId: "PT1", page: "3", pageSize: "100" }).value,
    ).toEqual({ ticketId: "PT1", page: 3, pageSize: 100 });
    expect(
      check(getPaginatedTicketSchema, { ticketId: "PT1", page: 1, pageSize: 1 }).error,
    ).toBeUndefined();
  });

  it.each([
    ["page 0 and pageSize 101", { page: 0, pageSize: 101 }, ["page", "pageSize"]],
    ["decimals", { page: 1.5, pageSize: 2.5 }, ["page", "pageSize"]],
    ["text", { page: "one", pageSize: "ten" }, ["page", "pageSize"]],
    ["pageSize 0", { pageSize: 0 }, ["pageSize"]],
  ])("getPaginatedTicketSchema rejects %s", (_label, paging, fields) => {
    expect(errorPaths(getPaginatedTicketSchema, { ticketId: "PT1", ...paging })).toEqual(fields);
  });
});
