import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../../config/db.js", () => ({
  default: () => ({ query }),
  getPool: () => ({ query }),
}));

const model = await import("./billing.model.js");

/** Collapses whitespace so assertions don't depend on SQL indentation. */
const squash = (sql: unknown) => String(sql).replace(/\s+/g, " ").trim();

describe("detail queries", () => {
  beforeEach(() => {
    query.mockResolvedValue(queryResult([]));
  });

  it("queryTicketBillingDetails matches col_id exactly with a bound param", async () => {
    const result = queryResult([{ Id: "F1" }]);
    query.mockResolvedValue(result);

    await expect(model.queryTicketBillingDetails("zebra42'; --")).resolves.toBe(result);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain("FROM gost.tbl_gost_stl_facturacion b WHERE b.col_id = $1");
    expect(sql).not.toContain("zebra42");
    expect(params).toEqual(["zebra42'; --"]);
  });

  it("queryTicketBillingDetails selects every mapped detail field", async () => {
    await model.queryTicketBillingDetails("F1");

    const sql = squash(query.mock.calls[0]![0]);
    for (const fragment of [
      'b.col_id AS "Id"',
      'b.col_name AS "Ticket Number"',
      'b.col_stl_farmer_name__c AS "Client"',
      'b.col_createddate AS "Creation Date"',
      'b.col_stl_acopio__c AS "Collection"',
      'b.col_stl_cosecha__c AS "Harvest"',
      'b.col_stl_assigned_user__c AS "Assigned User"',
      'b.col_stl_certification_observation__c AS "Certification Observation"',
      'b.col_ownerid AS "Assigned Equipment"',
      'b.col_stl_bu_name__c AS "BU Name"',
      'b.col_stl_accion_de_facturacion__c AS "Billing Action"',
      'b.col_stl_contrato_de_servicio__c AS "Service Contract"',
      'b.col_stl_producto__c AS "Product"',
      'b.col_stl_estado__c AS "Status"',
    ]) {
      expect(sql).toContain(fragment);
    }
  });

  it("queryBillingHistory reads the history table newest first", async () => {
    await model.queryBillingHistory("zebra42");

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_bmcrf_stl_facturacion__history h WHERE h.col_parentid = $1 ORDER BY h.col_createddate DESC",
    );
    expect(squash(sql)).toContain('h.col_createddate AS "Creation Date"');
    expect(squash(sql)).toContain('h.col_createdbyname AS "Created By"');
    expect(squash(sql)).toContain('h.col_action AS "Action"');
    expect(sql).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("propagates a DB error from the detail queries", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.queryTicketBillingDetails("F1")).rejects.toThrow("db down");
    await expect(model.queryBillingHistory("F1")).rejects.toThrow("db down");
  });
});
