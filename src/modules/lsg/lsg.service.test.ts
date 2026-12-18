import { describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";

vi.mock("./lsg.model.js", () => ({
  countLsgStockpiling: vi.fn(),
  getAttachmentsModel: vi.fn(),
  getLsgDistinctModel: vi.fn(),
  getLsgListModel: vi.fn(),
  queryLsgDetail: vi.fn(),
  queryLsgFarmerBankAccounts: vi.fn(),
  queryLsgHistory: vi.fn(),
  queryLsgStockpiling: vi.fn(),
}));

const model = await import("./lsg.model.js");
const service = await import("./lsg.service.js");

const filters = { team: ["T"], status: [], client: [] };

describe("getLsgListService", () => {
  it("splits paging/sort from the filters before calling the model", async () => {
    vi.mocked(model.getLsgListModel).mockResolvedValue({ rows: [], total: 0 });
    const sort = [{ col: "status" as const, dir: "asc" as const }];

    await service.getLsgListService({ page: 2, pageSize: 10, sort, ...filters, globalSearch: "x" });

    expect(model.getLsgListModel).toHaveBeenCalledWith(
      { ...filters, globalSearch: "x" },
      sort,
      2,
      10,
    );
  });

  it.each([
    ["no rows", 0, 1, { totalPages: 0, hasNextPage: false, hasPrevPage: false }],
    ["one partial page", 7, 1, { totalPages: 1, hasNextPage: false, hasPrevPage: false }],
    [
      "an exact multiple, first page",
      20,
      1,
      { totalPages: 2, hasNextPage: true, hasPrevPage: false },
    ],
    ["a middle page", 25, 2, { totalPages: 3, hasNextPage: true, hasPrevPage: true }],
    ["the last page", 25, 3, { totalPages: 3, hasNextPage: false, hasPrevPage: true }],
    ["a page past the end", 25, 9, { totalPages: 3, hasNextPage: false, hasPrevPage: true }],
  ])("builds pagination for %s", async (_label, total, page, expected) => {
    const rows = [{ id: "L1" }] as never[];
    vi.mocked(model.getLsgListModel).mockResolvedValue({ rows, total });

    const result = await service.getLsgListService({ page, pageSize: 10, sort: [], ...filters });

    expect(result).toEqual({
      tickets: rows,
      pagination: { total, page, pageSize: 10, ...expected },
    });
  });
});

describe("getLsgFilterOptionsService", () => {
  it("loads the three dropdowns in parallel with the same filters", async () => {
    vi.mocked(model.getLsgDistinctModel).mockImplementation(async (dropdown) => [`${dropdown}-1`]);

    await expect(service.getLsgFilterOptionsService(filters)).resolves.toEqual({
      team: ["team-1"],
      status: ["status-1"],
      client: ["client-1"],
    });
    expect(model.getLsgDistinctModel).toHaveBeenCalledTimes(3);
    expect(model.getLsgDistinctModel).toHaveBeenCalledWith("status", filters);
  });
});

describe("fetchLsgDetail", () => {
  it("adds the attachments to the LSG row", async () => {
    const attachments = [{ attachmentId: "A1" }] as never[];
    vi.mocked(model.queryLsgDetail).mockResolvedValue(
      queryResult([{ lsgDetails: { lsgId: "L1" } }]) as never,
    );
    vi.mocked(model.getAttachmentsModel).mockResolvedValue(attachments);

    await expect(service.fetchLsgDetail({ ticketId: "L1" })).resolves.toEqual([
      { lsgDetails: { lsgId: "L1" }, attachments },
    ]);
    expect(model.getAttachmentsModel).toHaveBeenCalledWith("L1");
  });

  it("returns an empty array when the LSG does not exist", async () => {
    vi.mocked(model.queryLsgDetail).mockResolvedValue(queryResult([]) as never);
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([]);

    await expect(service.fetchLsgDetail({ ticketId: "missing" })).resolves.toEqual([]);
  });
});

describe("fetchLsgHistory", () => {
  it("returns the history rows (empty when none)", async () => {
    vi.mocked(model.queryLsgHistory).mockResolvedValue(queryResult([]) as never);

    await expect(service.fetchLsgHistory({ ticketId: "L1" })).resolves.toEqual([]);
    expect(model.queryLsgHistory).toHaveBeenCalledWith("L1");
  });
});

describe("fetchLsgStockpiling", () => {
  it("computes the offset and parses the text count", async () => {
    vi.mocked(model.queryLsgStockpiling).mockResolvedValue(queryResult([{ lineId: "1" }]) as never);
    vi.mocked(model.countLsgStockpiling).mockResolvedValue(queryResult([{ total: "21" }]));

    const result = await service.fetchLsgStockpiling({ ticketId: "L1", page: 3, pageSize: 10 });

    expect(model.queryLsgStockpiling).toHaveBeenCalledWith("L1", 10, 20);
    expect(result).toEqual({
      stockpiling: [{ lineId: "1" }],
      pagination: {
        total: 21,
        page: 3,
        pageSize: 10,
        totalPages: 3,
        hasNextPage: false,
        hasPrevPage: true,
      },
    });
  });

  it("treats a missing count row as 0", async () => {
    vi.mocked(model.queryLsgStockpiling).mockResolvedValue(queryResult([]) as never);
    vi.mocked(model.countLsgStockpiling).mockResolvedValue(queryResult([]));

    const result = await service.fetchLsgStockpiling({ ticketId: "L1", page: 1, pageSize: 10 });

    expect(result.pagination).toMatchObject({ total: 0, totalPages: 0, hasNextPage: false });
  });
});

describe("fetchLsgFarmerBankAccounts", () => {
  it("returns the first row", async () => {
    vi.mocked(model.queryLsgFarmerBankAccounts).mockResolvedValue(
      queryResult([{ "Bank Account 1": "123" }]) as never,
    );

    await expect(service.fetchLsgFarmerBankAccounts({ FarmerId: "L1" })).resolves.toEqual({
      "Bank Account 1": "123",
    });
  });

  it("returns null when the LSG does not exist", async () => {
    vi.mocked(model.queryLsgFarmerBankAccounts).mockResolvedValue(queryResult([]) as never);

    await expect(service.fetchLsgFarmerBankAccounts({ FarmerId: "missing" })).resolves.toBeNull();
  });
});
