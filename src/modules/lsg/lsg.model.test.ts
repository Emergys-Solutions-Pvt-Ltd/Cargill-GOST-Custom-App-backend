import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../../config/db.js", () => ({
  default: () => ({ query }),
  getPool: () => ({ query }),
}));

const model = await import("./lsg.model.js");

/** Collapses whitespace so assertions don't depend on SQL indentation. */
const squash = (sql: unknown) => String(sql).replace(/\s+/g, " ").trim();

describe("detail queries", () => {
  beforeEach(() => {
    query.mockResolvedValue(queryResult([]));
  });

  it("queryLsgDetail matches col_id exactly with a bound param", async () => {
    await model.queryLsgDetail("DEMOLSG1");

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain("FROM gost.tbl_gost_stl_lsg l WHERE l.col_id = $1");
    expect(params).toEqual(["DEMOLSG1"]);
  });

  it("getAttachmentsModel returns the attachments, newest first", async () => {
    query.mockResolvedValue(queryResult([{ attachmentId: "A1" }]));

    await expect(model.getAttachmentsModel("DEMOLSG1")).resolves.toEqual([{ attachmentId: "A1" }]);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_attachment WHERE col_parentid = $1",
    );
    expect(squash(sql)).toContain("ORDER BY col_createddate DESC NULLS LAST, col_id");
    expect(params).toEqual(["DEMOLSG1"]);
  });

  it("queryLsgHistory reads the history table newest first", async () => {
    await model.queryLsgHistory("DEMOLSG1");

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_bmcrf_stl_lsg__history h WHERE h.col_parentid = $1",
    );
    expect(squash(sql)).toContain("ORDER BY h.col_createddate DESC, h.col_seq DESC");
    expect(params).toEqual(["DEMOLSG1"]);
  });

  it("queryLsgStockpiling pages with bound LIMIT/OFFSET and a stable order", async () => {
    await model.queryLsgStockpiling("DEMOLSG1", 10, 20);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain("ORDER BY ll.col_name, ll.col_id LIMIT $2 OFFSET $3");
    expect(params).toEqual(["DEMOLSG1", 10, 20]);
  });

  it("countLsgStockpiling counts the lines of one LSG", async () => {
    await model.countLsgStockpiling("DEMOLSG1");

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "SELECT COUNT(*) AS total FROM gost.tbl_gost_stl_lsg_line ll WHERE ll.col_bmcrf_stl_lsg__c = $1",
    );
    expect(params).toEqual(["DEMOLSG1"]);
  });

  it("queryLsgFarmerBankAccounts returns all 15 accounts", async () => {
    await model.queryLsgFarmerBankAccounts("DEMOLSG1");

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain("WHERE l.col_id = $1");
    expect(String(sql).match(/AS "Bank Account \d+"/g)).toHaveLength(15);
    expect(params).toEqual(["DEMOLSG1"]);
  });
});
