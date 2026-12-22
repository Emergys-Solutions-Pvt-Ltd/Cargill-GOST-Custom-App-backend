import { describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";

vi.mock("./lsg.model.js", () => ({
  countLsgStockpiling: vi.fn(),
  getAttachmentsModel: vi.fn(),
  queryLsgDetail: vi.fn(),
  queryLsgFarmerBankAccounts: vi.fn(),
  queryLsgHistory: vi.fn(),
  queryLsgStockpiling: vi.fn(),
}));

const model = await import("./lsg.model.js");
const service = await import("./lsg.service.js");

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
