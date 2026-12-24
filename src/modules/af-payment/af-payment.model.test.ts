import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../../config/db.js", () => ({
  default: () => ({ query }),
  getPool: () => ({ query }),
}));

const model = await import("./af-payment.model.js");

const TICKET = "zebra42ticket00";

/** Collapses whitespace so assertions don't depend on SQL indentation. */
const squash = (sql: unknown) => String(sql).replace(/\s+/g, " ").trim();

describe("getAfPaymentTicketDetailsModel", () => {
  it("returns the ticket row, matching col_id with a bound param", async () => {
    const row = { ticketId: TICKET, ticketNumber: "PAF-1" };
    query.mockResolvedValue(queryResult([row]));

    await expect(model.getAfPaymentTicketDetailsModel(TICKET)).resolves.toEqual(row);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain("FROM gost.tbl_gost_stl_pago_af WHERE col_id = $1");
    expect(String(sql)).not.toContain(TICKET);
    expect(params).toEqual([TICKET]);
  });

  it("maps the card fields, the date as text and unmapped bank accounts as NULL", async () => {
    query.mockResolvedValue(queryResult([]));

    await model.getAfPaymentTicketDetailsModel(TICKET);

    const sql = squash(query.mock.calls[0]![0]);
    expect(sql).toContain('col_id AS "ticketId"');
    expect(sql).toContain('col_name AS "ticketNumber"');
    expect(sql).toContain('col_ownerid AS "assignedEquipment"');
    expect(sql).toContain('col_bmcrf_bu_name__c AS "buName"');
    expect(sql).toContain('col_bmcrf_createddate_clone__c::text AS "creationDate"');
    expect(sql).toContain('col_bmcrf_bu_country_station__c AS "countryStation"');
    expect(sql).toContain('NULL::text AS "customerBankAccounts"');
    expect(sql).toContain('col_bmcrf_assigned_user__c AS "assignedUser"');
    expect(sql).toContain('col_bmcrf_estado__c AS "status"');
    expect(sql).toContain('col_bmcrf_bu_observation__c AS "buObservation"');
    expect(sql).toContain('col_bmcrf_payment_observation__c AS "paymentObservation"');
    expect(sql).toContain('col_bmcrf_control_observation__c AS "paymentControlObservation"');
    expect(sql).toMatch(/AS "client"/);
    expect(sql).toMatch(/AS "abNumber"/);
  });

  it("returns NOT_FOUND when no ticket matches", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getAfPaymentTicketDetailsModel("missing")).resolves.toEqual({
      error: "NOT_FOUND",
    });
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getAfPaymentTicketDetailsModel(TICKET)).rejects.toThrow("db down");
  });
});

describe("getAfPaymentAttachmentsModel", () => {
  it("returns the attachments of the ticket, newest first", async () => {
    query.mockResolvedValue(queryResult([{ attachmentId: "A1" }]));

    await expect(model.getAfPaymentAttachmentsModel(TICKET)).resolves.toEqual([
      { attachmentId: "A1" },
    ]);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_attachment WHERE col_parentid = $1",
    );
    expect(squash(sql)).toContain("ORDER BY col_createddate DESC NULLS LAST, col_id");
    expect(squash(sql)).toContain('col_bodylength::double precision AS "size"');
    expect(String(sql)).not.toContain(TICKET);
    expect(params).toEqual([TICKET]);
  });

  it("returns an empty list when the ticket has no attachments", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getAfPaymentAttachmentsModel(TICKET)).resolves.toEqual([]);
  });
});

describe("getAfPaymentStockpilingDetailsModel", () => {
  beforeEach(() => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)")
        ? queryResult([{ total: "21" }])
        : queryResult([{ lineId: "L1", stockpiling: "S1" }]),
    );
  });

  const rowsCall = () => query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
  const countCall = () => query.mock.calls.find((c) => String(c[0]).includes("COUNT(*)"))!;

  it("returns the rows and the count as a number", async () => {
    await expect(
      model.getAfPaymentStockpilingDetailsModel({ ticketId: TICKET, page: 1, pageSize: 10 }),
    ).resolves.toEqual({ rows: [{ lineId: "L1", stockpiling: "S1" }], totalItems: 21 });
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("pages with bound LIMIT/OFFSET, oldest first with a stable tiebreaker", async () => {
    await model.getAfPaymentStockpilingDetailsModel({ ticketId: TICKET, page: 3, pageSize: 10 });

    const [sql, params] = rowsCall();
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_stl_pago_af_line WHERE col_bmcrf_stl_pago_af__c = $1",
    );
    expect(squash(sql)).toContain(
      "ORDER BY col_createddate ASC NULLS LAST, col_id ASC LIMIT $2 OFFSET $3",
    );
    expect(squash(sql)).toContain('col_bmcrf_acopio__c AS "stockpiling"');
    expect(squash(sql)).toContain('col_bmcrf_prioridad_de_pago__c AS "paymentPriority"');
    expect(String(sql)).not.toContain(TICKET);
    expect(params).toEqual([TICKET, 10, 20]);
  });

  it("uses offset 0 for the first page", async () => {
    await model.getAfPaymentStockpilingDetailsModel({ ticketId: TICKET, page: 1, pageSize: 25 });

    expect(rowsCall()[1]).toEqual([TICKET, 25, 0]);
  });

  it("counts the lines of the same ticket without paging", async () => {
    await model.getAfPaymentStockpilingDetailsModel({ ticketId: TICKET, page: 2, pageSize: 5 });

    expect(squash(countCall()[0])).toBe(
      "SELECT COUNT(*) AS total FROM gost.tbl_gost_stl_pago_af_line WHERE col_bmcrf_stl_pago_af__c = $1",
    );
    expect(countCall()[1]).toEqual([TICKET]);
  });

  it("returns no rows and 0 for an unknown ticket", async () => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)") ? queryResult([{ total: "0" }]) : queryResult([]),
    );

    await expect(
      model.getAfPaymentStockpilingDetailsModel({ ticketId: "missing", page: 1, pageSize: 10 }),
    ).resolves.toEqual({ rows: [], totalItems: 0 });
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(
      model.getAfPaymentStockpilingDetailsModel({ ticketId: TICKET, page: 1, pageSize: 10 }),
    ).rejects.toThrow("db down");
  });
});

describe("getAfPaymentBankAccountDetailsModel", () => {
  it("returns the 15 bank accounts of the ticket", async () => {
    const row = { "Bank Account 1": "123", "Amount 1": "10.50", "Payment Detail 1": "x" };
    query.mockResolvedValue(queryResult([row]));

    await expect(model.getAfPaymentBankAccountDetailsModel(TICKET)).resolves.toEqual({
      bankAccountDetails: row,
    });

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain("FROM gost.tbl_gost_stl_pago_af WHERE col_id = $1");
    expect(String(sql).match(/AS "Bank Account \d+"/g)).toHaveLength(15);
    expect(String(sql).match(/AS "Amount \d+"/g)).toHaveLength(15);
    expect(String(sql).match(/AS "Payment Detail \d+"/g)).toHaveLength(15);
    expect(squash(sql)).toContain('col_bmcrf_bank_account_15__c AS "Bank Account 15"');
    expect(squash(sql)).toContain('col_bmcrf_cantidad_15__c AS "Amount 15"');
    expect(squash(sql)).toContain('col_bmcrf_payment_detail_15__c AS "Payment Detail 15"');
    expect(String(sql)).not.toContain(TICKET);
    expect(params).toEqual([TICKET]);
  });

  it("returns NOT_FOUND when no ticket matches", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getAfPaymentBankAccountDetailsModel("missing")).resolves.toEqual({
      error: "NOT_FOUND",
    });
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getAfPaymentBankAccountDetailsModel(TICKET)).rejects.toThrow("db down");
  });
});

describe("getAfPaymentHistoryModel", () => {
  it("reads the history table newest first, col_seq breaking ties", async () => {
    const rows = [{ createdDate: null, createdByName: "A", action: "Created." }];
    query.mockResolvedValue(queryResult(rows));

    await expect(model.getAfPaymentHistoryModel(TICKET)).resolves.toEqual(rows);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_bmcrf_stl_pago_af__history WHERE col_parentid = $1",
    );
    expect(squash(sql)).toContain("ORDER BY col_createddate DESC NULLS LAST, col_seq DESC");
    expect(String(sql)).not.toContain(TICKET);
    expect(params).toEqual([TICKET]);
  });

  it("returns an empty list for an unknown ticket", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getAfPaymentHistoryModel("missing")).resolves.toEqual([]);
  });
});
