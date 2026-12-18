import type { ObjectSchema } from "joi";
import { describe, expect, it } from "vitest";
import { getBillingHistorySchema, getTicketBillingSchema } from "./billing.schema.js";
import { BILLING_SORTABLE_COLS } from "./billing.types.js";
import { getBillingFilterOptionsSchema, getBillingListSchema } from "./billing.validation.js";

/** Same options as the validate middleware. */
const check = (schema: ObjectSchema, body: unknown) =>
  schema.validate(body, { abortEarly: false, stripUnknown: true, convert: true });

/** The distinct failing field paths (Joi may report a field twice). */
const errorPaths = (schema: ObjectSchema, body: unknown) => [
  ...new Set((check(schema, body).error?.details ?? []).map((d) => d.path.join("."))),
];

describe("getBillingListSchema", () => {
  it("fills defaults for an empty body", () => {
    expect(check(getBillingListSchema, {}).value).toEqual({
      page: 1,
      pageSize: 10,
      sort: [],
      team: [],
      status: [],
      client: [],
    });
  });

  it("accepts a full valid body, converts values and drops unknown fields", () => {
    const { error, value } = check(getBillingListSchema, {
      page: "2",
      pageSize: 100,
      sort: [{ col: "billingAction", dir: "DESC" }],
      team: [" Team A "],
      status: "Open",
      client: ["Farmer 1", "Farmer 2"],
      createdDateFrom: "2026-01-01",
      createdDateTo: " 2026-12-31 ",
      globalSearch: "  FAC-000001  ",
      col_isdeleted: true,
      unknown: "x",
    });

    expect(error).toBeUndefined();
    expect(value).toEqual({
      page: 2,
      pageSize: 100,
      sort: [{ col: "billingAction", dir: "desc" }],
      team: ["Team A"],
      status: ["Open"], // a single string becomes a one-item list
      client: ["Farmer 1", "Farmer 2"],
      createdDateFrom: "2026-01-01",
      createdDateTo: "2026-12-31",
      globalSearch: "FAC-000001",
    });
  });

  it("accepts the page/pageSize bounds", () => {
    expect(check(getBillingListSchema, { page: 1, pageSize: 1 }).error).toBeUndefined();
    expect(check(getBillingListSchema, { page: 99999, pageSize: 100 }).error).toBeUndefined();
  });

  it("allows an empty globalSearch and a 200-char one", () => {
    expect(check(getBillingListSchema, { globalSearch: "" }).error).toBeUndefined();
    expect(check(getBillingListSchema, { globalSearch: "a".repeat(200) }).error).toBeUndefined();
  });

  it("accepts every sortable column", () => {
    for (const col of BILLING_SORTABLE_COLS) {
      expect(check(getBillingListSchema, { sort: [{ col, dir: "asc" }] }).error).toBeUndefined();
    }
  });

  it("accepts up to 5 sort items", () => {
    const sort = BILLING_SORTABLE_COLS.slice(0, 5).map((col) => ({ col, dir: "Asc" }));
    const { error, value } = check(getBillingListSchema, { sort });

    expect(error).toBeUndefined();
    expect(value.sort.every((s: { dir: string }) => s.dir === "asc")).toBe(true);
  });

  it("accepts 100 selected values and a 255-char value", () => {
    expect(
      check(getBillingListSchema, { team: Array(100).fill("T"), client: ["c".repeat(255)] }).error,
    ).toBeUndefined();
  });

  it("accepts a leap day and the same from/to date", () => {
    expect(
      check(getBillingListSchema, { createdDateFrom: "2028-02-29", createdDateTo: "2028-02-29" })
        .error,
    ).toBeUndefined();
  });

  it.each([
    ["page 0", { page: 0 }, "page"],
    ["a negative page", { page: -1 }, "page"],
    ["a decimal page", { page: 1.5 }, "page"],
    ["a text page", { page: "first" }, "page"],
    ["a null page", { page: null }, "page"],
    ["pageSize 0", { pageSize: 0 }, "pageSize"],
    ["pageSize 101", { pageSize: 101 }, "pageSize"],
    ["a decimal pageSize", { pageSize: 2.5 }, "pageSize"],
    ["a text pageSize", { pageSize: "ten" }, "pageSize"],
    ["6 sort items", { sort: Array(6).fill({ col: "status", dir: "asc" }) }, "sort"],
    ["a DB column as sort column", { sort: [{ col: "col_name", dir: "asc" }] }, "sort.0.col"],
    ["SQL in a sort column", { sort: [{ col: "status; DROP TABLE x", dir: "asc" }] }, "sort.0.col"],
    ["a sort column in the wrong case", { sort: [{ col: "Status", dir: "asc" }] }, "sort.0.col"],
    ["a sort item without col", { sort: [{ dir: "asc" }] }, "sort.0.col"],
    ["an unknown sort direction", { sort: [{ col: "status", dir: "up" }] }, "sort.0.dir"],
    ["SQL in a sort direction", { sort: [{ col: "status", dir: "asc;--" }] }, "sort.0.dir"],
    ["a sort item without dir", { sort: [{ col: "status" }] }, "sort.0.dir"],
    ["a sort that is not a list", { sort: "status" }, "sort"],
    ["101 selected teams", { team: Array(101).fill("T") }, "team"],
    ["a 256-char status", { status: ["s".repeat(256)] }, "status.0"],
    ["a number in client", { client: [5] }, "client.0"],
    ["a null in team", { team: [null] }, "team.0"],
    ["a 201-char search", { globalSearch: "a".repeat(201) }, "globalSearch"],
    ["a non-string search", { globalSearch: 42 }, "globalSearch"],
    ["a DD-MM-YYYY date", { createdDateFrom: "31-12-2026" }, "createdDateFrom"],
    ["a YYYY/MM/DD date", { createdDateFrom: "2026/12/31" }, "createdDateFrom"],
    ["a date without padding", { createdDateFrom: "2026-1-5" }, "createdDateFrom"],
    ["a date with a time", { createdDateFrom: "2026-01-01T00:00:00Z" }, "createdDateFrom"],
    ["31 February", { createdDateFrom: "2026-02-31" }, "createdDateFrom"],
    ["31 April", { createdDateTo: "2026-04-31" }, "createdDateTo"],
    ["29 February in a non-leap year", { createdDateTo: "2026-02-29" }, "createdDateTo"],
    ["month 13", { createdDateTo: "2026-13-01" }, "createdDateTo"],
    ["month 00", { createdDateTo: "2026-00-10" }, "createdDateTo"],
    ["day 00", { createdDateTo: "2026-01-00" }, "createdDateTo"],
    ["year 0000 (Postgres has no year 0)", { createdDateFrom: "0000-01-01" }, "createdDateFrom"],
    ["a non-string date", { createdDateFrom: 20260101 }, "createdDateFrom"],
    ["an empty date", { createdDateTo: "" }, "createdDateTo"],
  ])("rejects %s", (_label, body, field) => {
    expect(errorPaths(getBillingListSchema, body)).toEqual([field]);
  });

  it("reports every invalid field at once", () => {
    expect(
      errorPaths(getBillingListSchema, { page: 0, pageSize: 101, createdDateFrom: "x" }),
    ).toEqual(["page", "pageSize", "createdDateFrom"]);
  });

  it("explains the allowed sort columns and the date format", () => {
    const sortMsg = check(getBillingListSchema, { sort: [{ col: "x", dir: "asc" }] }).error
      ?.details[0]?.message;
    const dateMsg = check(getBillingListSchema, { createdDateFrom: "2026-02-31" }).error?.details[0]
      ?.message;

    expect(sortMsg).toBe(`"col" must be one of: ${BILLING_SORTABLE_COLS.join(", ")}`);
    expect(dateMsg).toContain("must be a date in YYYY-MM-DD format");
  });
});

describe("getBillingFilterOptionsSchema", () => {
  it("fills the multi-select defaults for an empty body", () => {
    expect(check(getBillingFilterOptionsSchema, {}).value).toEqual({
      team: [],
      status: [],
      client: [],
    });
  });

  it("has the filters but drops paging and sort fields", () => {
    const { error, value } = check(getBillingFilterOptionsSchema, {
      page: 2,
      pageSize: 50,
      sort: [{ col: "status", dir: "asc" }],
      status: "Open",
      client: [" C1 "],
      createdDateFrom: "2026-01-01",
      globalSearch: " fac ",
    });

    expect(error).toBeUndefined();
    expect(value).toEqual({
      team: [],
      status: ["Open"],
      client: ["C1"],
      createdDateFrom: "2026-01-01",
      globalSearch: "fac",
    });
  });

  it.each([
    ["an impossible date", { createdDateTo: "2026-04-31" }, "createdDateTo"],
    ["101 selected clients", { client: Array(101).fill("C") }, "client"],
    ["a 201-char search", { globalSearch: "a".repeat(201) }, "globalSearch"],
  ])("rejects %s", (_label, body, field) => {
    expect(errorPaths(getBillingFilterOptionsSchema, body)).toEqual([field]);
  });
});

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
