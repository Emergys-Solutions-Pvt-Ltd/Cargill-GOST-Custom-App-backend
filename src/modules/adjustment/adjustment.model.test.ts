import { describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../../config/db.js", () => ({
  default: () => ({ query }),
  getPool: () => ({ query }),
}));

const model = await import("./adjustment.model.js");

/** Collapses whitespace so assertions don't depend on SQL indentation. */
const squash = (sql: unknown) => String(sql).replace(/\s+/g, " ").trim();

describe("getTicketDetailsModel", () => {
  it("returns the ticket row, matched on col_id with a bound param", async () => {
    query.mockResolvedValue(queryResult([{ ticketId: "zebra42", ticketNumber: "RAL-1" }]));

    await expect(model.getTicketDetailsModel("zebra42")).resolves.toEqual({
      ticketId: "zebra42",
      ticketNumber: "RAL-1",
    });

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_stl_request_adjustment_load WHERE col_id = $1",
    );
    expect(sql).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("selects the mapped columns, total as text", async () => {
    query.mockResolvedValue(queryResult([{ ticketId: "X" }]));

    await model.getTicketDetailsModel("X");

    const sql = squash(query.mock.calls[0]![0]);
    expect(sql).toContain('SELECT col_id AS "ticketId"');
    expect(sql).toContain('col_stl_cliente_name__c AS "client"');
    expect(sql).toContain('col_stl_cliente__c AS "abNumber"');
    expect(sql).toContain('col_stl_total__c::text AS "total"');
    expect(sql).toContain('col_createddate AS "creationDate"');
    expect(sql).toContain('col_stl_status__c AS "status"');
    expect(sql).toContain('col_stl_control_de_pagos__c AS "lastPaymentControlUser"');
    expect(sql.match(/ AS "/g)).toHaveLength(33);
  });

  it("returns NOT_FOUND when no ticket matches", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getTicketDetailsModel("missing")).resolves.toEqual({ error: "NOT_FOUND" });
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getTicketDetailsModel("X")).rejects.toThrow("db down");
  });
});

describe("getAttachmentsModel", () => {
  it("returns the attachments of the ticket, newest first", async () => {
    query.mockResolvedValue(queryResult([{ attachmentId: "AT1" }]));

    await expect(model.getAttachmentsModel("zebra42")).resolves.toEqual([{ attachmentId: "AT1" }]);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_attachment WHERE col_parentid = $1",
    );
    expect(squash(sql)).toContain("ORDER BY col_createddate DESC NULLS LAST, col_id");
    expect(squash(sql)).toContain('col_bodylength::double precision AS "size"');
    expect(squash(sql)).toContain('col_s3relativepath AS "relativePath"');
    expect(sql).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("returns an empty list when there are none", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getAttachmentsModel("X")).resolves.toEqual([]);
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getAttachmentsModel("X")).rejects.toThrow("db down");
  });
});

describe("getBankAccountDetailsModel", () => {
  it("returns the 15 bank account slots of the ticket", async () => {
    const row = { "Bank Account 1": "123", "Amount 1": "10", "Payment Detail 1": "Wire" };
    query.mockResolvedValue(queryResult([row]));

    await expect(model.getBankAccountDetailsModel("zebra42")).resolves.toEqual({
      bankAccountDetails: row,
    });

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_stl_request_adjustment_load WHERE col_id = $1",
    );
    expect(String(sql).match(/AS "Bank Account \d+"/g)).toHaveLength(15);
    expect(String(sql).match(/AS "Amount \d+"/g)).toHaveLength(15);
    expect(String(sql).match(/AS "Payment Detail \d+"/g)).toHaveLength(15);
    expect(squash(sql)).toContain('col_bmcrf_bank_account_15__c AS "Bank Account 15"');
    expect(squash(sql)).toContain('col_bmcrf_cantidad_7__c AS "Amount 7"');
    expect(sql).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("returns NOT_FOUND when the ticket does not exist", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getBankAccountDetailsModel("missing")).resolves.toEqual({
      error: "NOT_FOUND",
    });
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getBankAccountDetailsModel("X")).rejects.toThrow("db down");
  });
});

describe("getHistoryModel", () => {
  it("reads the history table newest first, with col_seq as tiebreaker", async () => {
    const rows = [{ createdDate: null, createdByName: "Ana", action: "Created." }];
    query.mockResolvedValue(queryResult(rows));

    await expect(model.getHistoryModel("zebra42")).resolves.toEqual(rows);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_bmcrf_stl_request_adjustment_load__history WHERE col_parentid = $1",
    );
    expect(squash(sql)).toContain("ORDER BY col_createddate DESC NULLS LAST, col_seq DESC");
    expect(squash(sql)).toContain('col_createdbyname AS "createdByName"');
    expect(sql).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("returns an empty list for an unknown ticket", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getHistoryModel("missing")).resolves.toEqual([]);
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getHistoryModel("X")).rejects.toThrow("db down");
  });
});
