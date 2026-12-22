import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../../config/db.js", () => ({
  default: () => ({ query }),
  getPool: () => ({ query }),
}));

const model = await import("./payment-ticket.model.js");

/** Collapses whitespace so assertions don't depend on SQL indentation. */
const squash = (sql: unknown) => String(sql).replace(/\s+/g, " ").trim();

describe("detail queries", () => {
  beforeEach(() => {
    query.mockResolvedValue(queryResult([]));
  });

  it("queryPaymentTicketDetails matches col_id with a bound param", async () => {
    const result = queryResult([{ id: "PT1" }]);
    query.mockResolvedValue(result);

    await expect(model.queryPaymentTicketDetails("zebra42")).resolves.toBe(result);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_stl_payment_ticket pt WHERE pt.col_id = $1 LIMIT 1",
    );
    expect(squash(sql)).toContain('pt.col_bmcrf_createddateclone__c::text AS "Created Date"');
    expect(squash(sql)).toContain('pt.col_approver_comments AS "Approver\'s Comments"');
    expect(String(sql)).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("queryPendingPayments pages the lines of one ticket with bound LIMIT/OFFSET and a stable order", async () => {
    await model.queryPendingPayments("zebra42", 10, 20);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_stl_pending_payment pp WHERE pp.col_bmcrf_stl_payment_ticket__c = $1",
    );
    expect(squash(sql)).toContain(
      "ORDER BY pp.col_createddate ASC, pp.col_id ASC LIMIT $2 OFFSET $3",
    );
    expect(squash(sql)).toContain('pp.col_bmcrf_cuit__c::text AS "CUIT"');
    expect(String(sql)).not.toContain("zebra42");
    expect(params).toEqual(["zebra42", 10, 20]);
  });

  it("countPendingPayments counts the lines of one ticket", async () => {
    await model.countPendingPayments("zebra42");

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toBe(
      'SELECT COUNT(*) AS "total" FROM gost.tbl_gost_stl_pending_payment pp WHERE pp.col_bmcrf_stl_payment_ticket__c = $1',
    );
    expect(params).toEqual(["zebra42"]);
  });

  it("queryPendingPaymentDetails binds the id and returns all 15 bank slots", async () => {
    await model.queryPendingPaymentDetails("zebra42");

    const [sql, params] = query.mock.calls[0]!;
    const text = String(sql);
    expect(squash(sql)).toContain("FROM gost.tbl_gost_stl_pending_payment pp WHERE");
    expect(squash(sql)).toContain("= $1 LIMIT 1");
    expect(squash(sql)).toContain('pp.col_bmcrf_createddateclone__c::text AS "Created Date"');
    expect(text.match(/AS "Bank Account \d+"/g)).toHaveLength(15);
    expect(text.match(/AS "Quantity \d+"/g)).toHaveLength(15);
    expect(text.match(/AS "Payment Detail \d+"/g)).toHaveLength(15);
    expect(text).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("getAttachmentsModel returns the attachments of the ticket, newest first", async () => {
    query.mockResolvedValue(queryResult([{ attachmentId: "A1" }]));

    await expect(model.getAttachmentsModel("zebra42")).resolves.toEqual([{ attachmentId: "A1" }]);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_attachment WHERE col_parentid = $1",
    );
    expect(squash(sql)).toContain("ORDER BY col_createddate DESC NULLS LAST, col_id");
    expect(squash(sql)).toContain('col_bodylength::double precision AS "size"');
    expect(params).toEqual(["zebra42"]);
  });

  it("getAttachmentViewLogsModel returns the view logs of the ticket's attachments, newest first", async () => {
    const logs = [{ attachmentId: "A1", userName: "u1", viewedAt: "2026-11-10T10:00:00" }];
    query.mockResolvedValue(queryResult(logs));

    await expect(model.getAttachmentViewLogsModel("zebra42")).resolves.toEqual(logs);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain("FROM gost.tbl_gost_attachment_view_logs");
    expect(squash(sql)).toContain(
      "WHERE col_attachment_id IN ( SELECT col_id FROM gost.tbl_gost_attachment WHERE col_parentid = $1 )",
    );
    expect(squash(sql)).toContain('to_json(col_viewed_at) AS "viewedAt"');
    expect(squash(sql)).toContain("ORDER BY col_viewed_at DESC");
    expect(params).toEqual(["zebra42"]);
  });

  it("queryPaymentTicketHistory reads the history table newest first", async () => {
    await model.queryPaymentTicketHistory("zebra42");

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_stl_payment_ticket__history h WHERE h.col_parentid = $1",
    );
    expect(squash(sql)).toContain(
      "ORDER BY h.col_createddate DESC, h.col_seq DESC, h.col_historyid DESC",
    );
    expect(params).toEqual(["zebra42"]);
  });

  it.each([
    ["queryPaymentTicketDetails", () => model.queryPaymentTicketDetails("PT1")],
    ["queryPendingPayments", () => model.queryPendingPayments("PT1", 10, 0)],
    ["queryPendingPaymentDetails", () => model.queryPendingPaymentDetails("PT1")],
    ["countPendingPayments", () => model.countPendingPayments("PT1")],
    ["getAttachmentsModel", () => model.getAttachmentsModel("PT1")],
    ["getAttachmentViewLogsModel", () => model.getAttachmentViewLogsModel("PT1")],
    ["queryPaymentTicketHistory", () => model.queryPaymentTicketHistory("PT1")],
  ])("%s propagates a DB error", async (_name, run) => {
    query.mockRejectedValue(new Error("db down"));

    await expect(run()).rejects.toThrow("db down");
  });
});
