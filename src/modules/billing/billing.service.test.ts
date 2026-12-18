import { describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";
import type { BillingFilters, BillingListRow, BillingSortItem } from "./billing.types.js";

vi.mock("./billing.model.js", () => ({
  getBillingDistinctModel: vi.fn(),
  getBillingListModel: vi.fn(),
  queryBillingHistory: vi.fn(),
  queryTicketBillingDetails: vi.fn(),
}));

const model = await import("./billing.model.js");
const service = await import("./billing.service.js");

const filters: BillingFilters = { team: ["T"], status: [], client: [] };

const row: BillingListRow = {
  id: "F1",
  ticketNumber: "FAC-1",
  customer: null,
  stockpiling: null,
  billingAction: null,
  team: null,
  assignedUser: null,
  status: "Open",
  createdDate: null,
};

describe("getBillingListService", () => {
  it("splits paging/sort from the filters before calling the model", async () => {
    vi.mocked(model.getBillingListModel).mockResolvedValue({ rows: [], total: 0 });
    const sort: BillingSortItem[] = [{ col: "status", dir: "asc" }];

    await service.getBillingListService({
      page: 2,
      pageSize: 10,
      sort,
      ...filters,
      createdDateFrom: "2026-01-01",
      globalSearch: "x",
    });

    expect(model.getBillingListModel).toHaveBeenCalledWith(
      { ...filters, createdDateFrom: "2026-01-01", globalSearch: "x" },
      sort,
      2,
      10,
    );
  });

  it.each([
    ["no rows", 0, 1, { totalPages: 0, hasNextPage: false, hasPrevPage: false }],
    ["one partial page", 7, 1, { totalPages: 1, hasNextPage: false, hasPrevPage: false }],
    ["exactly one page", 10, 1, { totalPages: 1, hasNextPage: false, hasPrevPage: false }],
    [
      "an exact multiple, first page",
      20,
      1,
      { totalPages: 2, hasNextPage: true, hasPrevPage: false },
    ],
    ["a middle page", 25, 2, { totalPages: 3, hasNextPage: true, hasPrevPage: true }],
    ["the last page", 25, 3, { totalPages: 3, hasNextPage: false, hasPrevPage: true }],
    ["a page past the end", 25, 9, { totalPages: 3, hasNextPage: false, hasPrevPage: true }],
    ["page 2 with no rows", 0, 2, { totalPages: 0, hasNextPage: false, hasPrevPage: true }],
  ])("builds pagination for %s", async (_label, total, page, expected) => {
    const rows = total ? [row] : [];
    vi.mocked(model.getBillingListModel).mockResolvedValue({ rows, total });

    const result = await service.getBillingListService({
      page,
      pageSize: 10,
      sort: [],
      ...filters,
    });

    expect(result).toEqual({
      tickets: rows,
      pagination: { total, page, pageSize: 10, ...expected },
    });
  });

  it("rounds totalPages up for an odd pageSize", async () => {
    vi.mocked(model.getBillingListModel).mockResolvedValue({ rows: [row], total: 100 });

    const { pagination } = await service.getBillingListService({
      page: 1,
      pageSize: 7,
      sort: [],
      ...filters,
    });

    expect(pagination.totalPages).toBe(15);
  });

  it("propagates a model error", async () => {
    vi.mocked(model.getBillingListModel).mockRejectedValue(new Error("db down"));

    await expect(
      service.getBillingListService({ page: 1, pageSize: 10, sort: [], ...filters }),
    ).rejects.toThrow("db down");
  });
});

describe("getBillingFilterOptionsService", () => {
  it("loads the three dropdowns in parallel with the same filters", async () => {
    const pending: string[] = [];
    vi.mocked(model.getBillingDistinctModel).mockImplementation(async (dropdown) => {
      pending.push(dropdown);
      // All three must have started before any one finishes.
      await Promise.resolve();
      expect(pending).toHaveLength(3);
      return [`${dropdown}-1`];
    });

    await expect(service.getBillingFilterOptionsService(filters)).resolves.toEqual({
      team: ["team-1"],
      status: ["status-1"],
      client: ["client-1"],
    });
    expect(model.getBillingDistinctModel).toHaveBeenCalledTimes(3);
    for (const dropdown of ["team", "status", "client"] as const) {
      expect(model.getBillingDistinctModel).toHaveBeenCalledWith(dropdown, filters);
    }
  });

  it("propagates a failure of any dropdown", async () => {
    vi.mocked(model.getBillingDistinctModel).mockImplementation(async (dropdown) => {
      if (dropdown === "client") throw new Error("db down");
      return [];
    });

    await expect(service.getBillingFilterOptionsService(filters)).rejects.toThrow("db down");
  });
});

describe("fetchTicketBillingDetails", () => {
  it("returns the billing rows of the ticket", async () => {
    vi.mocked(model.queryTicketBillingDetails).mockResolvedValue(queryResult([{ Id: "F1" }]));

    await expect(service.fetchTicketBillingDetails({ ticketId: "F1" })).resolves.toEqual([
      { Id: "F1" },
    ]);
    expect(model.queryTicketBillingDetails).toHaveBeenCalledWith("F1");
  });

  it("returns an empty array when the ticket does not exist", async () => {
    vi.mocked(model.queryTicketBillingDetails).mockResolvedValue(queryResult([]));

    await expect(service.fetchTicketBillingDetails({ ticketId: "missing" })).resolves.toEqual([]);
  });

  it("propagates a model error", async () => {
    vi.mocked(model.queryTicketBillingDetails).mockRejectedValue(new Error("db down"));

    await expect(service.fetchTicketBillingDetails({ ticketId: "F1" })).rejects.toThrow("db down");
  });
});

describe("fetchBillingHistory", () => {
  it("returns the history rows in the model's order", async () => {
    const rows = [{ Action: "b" }, { Action: "a" }];
    vi.mocked(model.queryBillingHistory).mockResolvedValue(queryResult(rows));

    await expect(service.fetchBillingHistory({ ticketHistoryId: "F1" })).resolves.toEqual(rows);
    expect(model.queryBillingHistory).toHaveBeenCalledWith("F1");
  });

  it("returns an empty array when there is no history", async () => {
    vi.mocked(model.queryBillingHistory).mockResolvedValue(queryResult([]));

    await expect(service.fetchBillingHistory({ ticketHistoryId: "missing" })).resolves.toEqual([]);
  });

  it("propagates a model error", async () => {
    vi.mocked(model.queryBillingHistory).mockRejectedValue(new Error("db down"));

    await expect(service.fetchBillingHistory({ ticketHistoryId: "F1" })).rejects.toThrow("db down");
  });
});
