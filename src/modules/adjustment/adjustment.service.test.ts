import { describe, expect, it, vi } from "vitest";
import type {
  AdjustmentFilters,
  AdjustmentListRow,
  AdjustmentSortItem,
  AdjustmentTicketDetails,
  AttachmentDetail,
  BankAccountDetail,
  CountryDetailRow,
  HistoryEntry,
} from "./adjustment.types.js";

vi.mock("./adjustment.model.js", () => ({
  getAdjustmentDistinctModel: vi.fn(),
  getAdjustmentListModel: vi.fn(),
  getAttachmentsModel: vi.fn(),
  getBankAccountDetailsModel: vi.fn(),
  getCountryDetailsModel: vi.fn(),
  getHistoryModel: vi.fn(),
  getTicketDetailsModel: vi.fn(),
}));

const model = await import("./adjustment.model.js");
const service = await import("./adjustment.service.js");

const filters: AdjustmentFilters = { team: ["T"], status: [], client: [], adjustmentConcept: [] };

describe("getTicketDetailsService", () => {
  it("loads the ticket and its attachments in parallel and returns both sections", async () => {
    const ticketDetails = { ticketId: "A1", ticketNumber: "RAL-1" } as AdjustmentTicketDetails;
    const attachmentDetails = [{ attachmentId: "AT1" }] as AttachmentDetail[];
    vi.mocked(model.getTicketDetailsModel).mockResolvedValue(ticketDetails);
    vi.mocked(model.getAttachmentsModel).mockResolvedValue(attachmentDetails);

    await expect(service.getTicketDetailsService("A1")).resolves.toEqual({
      ticketDetails,
      attachmentDetails,
    });
    expect(model.getTicketDetailsModel).toHaveBeenCalledWith("A1");
    expect(model.getAttachmentsModel).toHaveBeenCalledWith("A1");
  });

  it("returns an empty attachment list when the ticket has none", async () => {
    const ticketDetails = { ticketId: "A1" } as AdjustmentTicketDetails;
    vi.mocked(model.getTicketDetailsModel).mockResolvedValue(ticketDetails);
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([]);

    await expect(service.getTicketDetailsService("A1")).resolves.toEqual({
      ticketDetails,
      attachmentDetails: [],
    });
  });

  it("passes NOT_FOUND through when the ticket does not exist", async () => {
    vi.mocked(model.getTicketDetailsModel).mockResolvedValue({ error: "NOT_FOUND" });
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([]);

    await expect(service.getTicketDetailsService("missing")).resolves.toEqual({
      error: "NOT_FOUND",
    });
  });

  it("propagates a model error", async () => {
    vi.mocked(model.getTicketDetailsModel).mockRejectedValue(new Error("db down"));
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([]);

    await expect(service.getTicketDetailsService("A1")).rejects.toThrow("db down");
  });
});

describe("getCountryDetailsService", () => {
  it("passes the input to the model", async () => {
    vi.mocked(model.getCountryDetailsModel).mockResolvedValue({ rows: [], totalItems: 0 });
    const input = { ticketId: "A1", page: 2, pageSize: 5 };

    await service.getCountryDetailsService(input);

    expect(model.getCountryDetailsModel).toHaveBeenCalledWith(input);
  });

  it.each([
    ["no rows", 0, 1, 0],
    ["one partial page", 7, 1, 1],
    ["an exact multiple", 20, 2, 2],
    ["a middle page", 25, 2, 3],
    ["a page past the end", 25, 9, 3],
  ])("builds pagination for %s", async (_label, totalItems, page, totalPages) => {
    const rows = [{ countryStation: "Rosario" }] as CountryDetailRow[];
    vi.mocked(model.getCountryDetailsModel).mockResolvedValue({ rows, totalItems });

    await expect(
      service.getCountryDetailsService({ ticketId: "A1", page, pageSize: 10 }),
    ).resolves.toEqual({
      countryDetails: rows,
      pagination: { page, pageSize: 10, totalItems, totalPages },
    });
  });
});

describe("getBankAccountDetailsService", () => {
  it("returns the model result", async () => {
    const result = { bankAccountDetails: { "Bank Account 1": "123" } as BankAccountDetail };
    vi.mocked(model.getBankAccountDetailsModel).mockResolvedValue(result);

    await expect(service.getBankAccountDetailsService("A1")).resolves.toBe(result);
    expect(model.getBankAccountDetailsModel).toHaveBeenCalledWith("A1");
  });

  it("passes NOT_FOUND through", async () => {
    vi.mocked(model.getBankAccountDetailsModel).mockResolvedValue({ error: "NOT_FOUND" });

    await expect(service.getBankAccountDetailsService("missing")).resolves.toEqual({
      error: "NOT_FOUND",
    });
  });
});

describe("getHistoryService", () => {
  it("wraps the history rows", async () => {
    const history = [
      { createdDate: null, createdByName: "Ana", action: "Created." },
    ] as HistoryEntry[];
    vi.mocked(model.getHistoryModel).mockResolvedValue(history);

    await expect(service.getHistoryService("A1")).resolves.toEqual({ history });
    expect(model.getHistoryModel).toHaveBeenCalledWith("A1");
  });

  it("returns an empty history for an unknown ticket", async () => {
    vi.mocked(model.getHistoryModel).mockResolvedValue([]);

    await expect(service.getHistoryService("missing")).resolves.toEqual({ history: [] });
  });
});

describe("getAdjustmentListService", () => {
  it("splits paging/sort from the filters before calling the model", async () => {
    vi.mocked(model.getAdjustmentListModel).mockResolvedValue({ rows: [], total: 0 });
    const sort: AdjustmentSortItem[] = [{ col: "status", dir: "asc" }];

    await service.getAdjustmentListService({
      page: 2,
      pageSize: 10,
      sort,
      ...filters,
      createdDateFrom: "2026-01-01",
      globalSearch: "x",
    });

    expect(model.getAdjustmentListModel).toHaveBeenCalledWith(
      { ...filters, createdDateFrom: "2026-01-01", globalSearch: "x" },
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
    const rows = [{ id: "A1" }] as AdjustmentListRow[];
    vi.mocked(model.getAdjustmentListModel).mockResolvedValue({ rows, total });

    const result = await service.getAdjustmentListService({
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
});

describe("getAdjustmentFilterOptionsService", () => {
  it("loads the four dropdowns in parallel with the same filters", async () => {
    vi.mocked(model.getAdjustmentDistinctModel).mockImplementation(async (dropdown) => [
      `${dropdown}-1`,
    ]);

    await expect(service.getAdjustmentFilterOptionsService(filters)).resolves.toEqual({
      team: ["team-1"],
      status: ["status-1"],
      client: ["client-1"],
      adjustmentConcept: ["adjustmentConcept-1"],
    });
    expect(model.getAdjustmentDistinctModel).toHaveBeenCalledTimes(4);
    for (const dropdown of ["team", "status", "client", "adjustmentConcept"] as const) {
      expect(model.getAdjustmentDistinctModel).toHaveBeenCalledWith(dropdown, filters);
    }
  });

  it("propagates a model error", async () => {
    vi.mocked(model.getAdjustmentDistinctModel).mockRejectedValue(new Error("db down"));

    await expect(service.getAdjustmentFilterOptionsService(filters)).rejects.toThrow("db down");
  });
});
