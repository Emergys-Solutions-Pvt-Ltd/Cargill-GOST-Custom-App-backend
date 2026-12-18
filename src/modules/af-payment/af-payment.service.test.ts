import { describe, expect, it, vi } from "vitest";
import type {
  AfPaymentAttachmentDetail,
  AfPaymentFilters,
  AfPaymentListRow,
  AfPaymentSortItem,
  AfPaymentStockpilingRow,
  AfPaymentTicketDetails,
} from "./af-payment.types.js";

vi.mock("./af-payment.model.js", () => ({
  getAfPaymentAttachmentsModel: vi.fn(),
  getAfPaymentBankAccountDetailsModel: vi.fn(),
  getAfPaymentDistinctModel: vi.fn(),
  getAfPaymentHistoryModel: vi.fn(),
  getAfPaymentListModel: vi.fn(),
  getAfPaymentStockpilingDetailsModel: vi.fn(),
  getAfPaymentTicketDetailsModel: vi.fn(),
}));

const model = await import("./af-payment.model.js");
const service = await import("./af-payment.service.js");

const filters: AfPaymentFilters = { team: ["T"], status: [], client: [] };
const TICKET = "a0B5g00000AbCdE";

describe("getAfPaymentListService", () => {
  it("splits paging/sort from the filters before calling the model", async () => {
    vi.mocked(model.getAfPaymentListModel).mockResolvedValue({ rows: [], total: 0 });
    const sort: AfPaymentSortItem[] = [{ col: "status", dir: "asc" }];

    await service.getAfPaymentListService({
      page: 2,
      pageSize: 10,
      sort,
      ...filters,
      createdDateFrom: "2026-01-01",
      globalSearch: "x",
    });

    expect(model.getAfPaymentListModel).toHaveBeenCalledWith(
      { ...filters, createdDateFrom: "2026-01-01", globalSearch: "x" },
      sort,
      2,
      10,
    );
  });

  it.each([
    ["no rows", 0, 1, { totalPages: 0, hasNextPage: false, hasPrevPage: false }],
    ["one partial page", 7, 1, { totalPages: 1, hasNextPage: false, hasPrevPage: false }],
    ["exactly one full page", 10, 1, { totalPages: 1, hasNextPage: false, hasPrevPage: false }],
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
    const rows: AfPaymentListRow[] = [
      {
        id: "P1",
        ticketNumber: "PAF-1",
        customer: null,
        team: null,
        assignedUser: null,
        status: null,
        createdDate: "2026-01-01",
      },
    ];
    vi.mocked(model.getAfPaymentListModel).mockResolvedValue({ rows, total });

    const result = await service.getAfPaymentListService({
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

  it("propagates a model error", async () => {
    vi.mocked(model.getAfPaymentListModel).mockRejectedValue(new Error("db down"));

    await expect(
      service.getAfPaymentListService({ page: 1, pageSize: 10, sort: [], ...filters }),
    ).rejects.toThrow("db down");
  });
});

describe("getAfPaymentFilterOptionsService", () => {
  it("loads the three dropdowns in parallel with the same filters", async () => {
    vi.mocked(model.getAfPaymentDistinctModel).mockImplementation(async (dropdown) => [
      `${dropdown}-1`,
    ]);

    await expect(service.getAfPaymentFilterOptionsService(filters)).resolves.toEqual({
      team: ["team-1"],
      status: ["status-1"],
      client: ["client-1"],
    });
    expect(model.getAfPaymentDistinctModel).toHaveBeenCalledTimes(3);
    expect(model.getAfPaymentDistinctModel).toHaveBeenCalledWith("team", filters);
    expect(model.getAfPaymentDistinctModel).toHaveBeenCalledWith("status", filters);
    expect(model.getAfPaymentDistinctModel).toHaveBeenCalledWith("client", filters);
  });

  it("starts all three queries before any of them finishes", async () => {
    const resolvers: (() => void)[] = [];
    vi.mocked(model.getAfPaymentDistinctModel).mockImplementation(
      () => new Promise<string[]>((resolve) => resolvers.push(() => resolve([]))),
    );

    const pending = service.getAfPaymentFilterOptionsService(filters);
    expect(model.getAfPaymentDistinctModel).toHaveBeenCalledTimes(3);
    resolvers.forEach((resolve) => resolve());

    await expect(pending).resolves.toEqual({ team: [], status: [], client: [] });
  });
});

describe("getAfPaymentTicketDetailsService", () => {
  const ticket = { ticketId: TICKET, ticketNumber: "PAF-1" } as AfPaymentTicketDetails;

  it("returns the ticket details with its attachments, loaded in parallel", async () => {
    const attachments = [{ attachmentId: "A1" }] as AfPaymentAttachmentDetail[];
    vi.mocked(model.getAfPaymentTicketDetailsModel).mockResolvedValue(ticket);
    vi.mocked(model.getAfPaymentAttachmentsModel).mockResolvedValue(attachments);

    await expect(service.getAfPaymentTicketDetailsService(TICKET)).resolves.toEqual({
      ticketDetails: ticket,
      attachmentDetails: attachments,
    });
    expect(model.getAfPaymentTicketDetailsModel).toHaveBeenCalledWith(TICKET);
    expect(model.getAfPaymentAttachmentsModel).toHaveBeenCalledWith(TICKET);
  });

  it("returns an empty attachment list when the ticket has none", async () => {
    vi.mocked(model.getAfPaymentTicketDetailsModel).mockResolvedValue(ticket);
    vi.mocked(model.getAfPaymentAttachmentsModel).mockResolvedValue([]);

    await expect(service.getAfPaymentTicketDetailsService(TICKET)).resolves.toEqual({
      ticketDetails: ticket,
      attachmentDetails: [],
    });
  });

  it("returns NOT_FOUND (without attachments) when the ticket does not exist", async () => {
    vi.mocked(model.getAfPaymentTicketDetailsModel).mockResolvedValue({ error: "NOT_FOUND" });
    vi.mocked(model.getAfPaymentAttachmentsModel).mockResolvedValue([]);

    await expect(service.getAfPaymentTicketDetailsService("missing")).resolves.toEqual({
      error: "NOT_FOUND",
    });
  });

  it("propagates a model error", async () => {
    vi.mocked(model.getAfPaymentTicketDetailsModel).mockResolvedValue(ticket);
    vi.mocked(model.getAfPaymentAttachmentsModel).mockRejectedValue(new Error("db down"));

    await expect(service.getAfPaymentTicketDetailsService(TICKET)).rejects.toThrow("db down");
  });
});

describe("getAfPaymentStockpilingDetailsService", () => {
  const rows = [{ lineId: "L1" }] as AfPaymentStockpilingRow[];

  it("passes the input to the model and wraps the rows", async () => {
    vi.mocked(model.getAfPaymentStockpilingDetailsModel).mockResolvedValue({
      rows,
      totalItems: 21,
    });
    const input = { ticketId: TICKET, page: 3, pageSize: 10 };

    await expect(service.getAfPaymentStockpilingDetailsService(input)).resolves.toEqual({
      stockpilingDetails: rows,
      pagination: { page: 3, pageSize: 10, totalItems: 21, totalPages: 3 },
    });
    expect(model.getAfPaymentStockpilingDetailsModel).toHaveBeenCalledWith(input);
  });

  it.each([
    ["no rows", 0, 0],
    ["one partial page", 3, 1],
    ["an exact multiple", 20, 2],
    ["one row over a multiple", 21, 3],
  ])("computes totalPages for %s", async (_label, totalItems, totalPages) => {
    vi.mocked(model.getAfPaymentStockpilingDetailsModel).mockResolvedValue({
      rows: [],
      totalItems,
    });

    const result = await service.getAfPaymentStockpilingDetailsService({
      ticketId: TICKET,
      page: 1,
      pageSize: 10,
    });

    expect(result.pagination).toEqual({ page: 1, pageSize: 10, totalItems, totalPages });
  });

  it("returns an empty list (no error) for an unknown ticket or a page past the end", async () => {
    vi.mocked(model.getAfPaymentStockpilingDetailsModel).mockResolvedValue({
      rows: [],
      totalItems: 5,
    });

    await expect(
      service.getAfPaymentStockpilingDetailsService({ ticketId: TICKET, page: 9, pageSize: 10 }),
    ).resolves.toEqual({
      stockpilingDetails: [],
      pagination: { page: 9, pageSize: 10, totalItems: 5, totalPages: 1 },
    });
  });
});

describe("getAfPaymentBankAccountDetailsService", () => {
  it("returns the model result unchanged", async () => {
    const result = { bankAccountDetails: { "Bank Account 1": "123" } } as Awaited<
      ReturnType<typeof model.getAfPaymentBankAccountDetailsModel>
    >;
    vi.mocked(model.getAfPaymentBankAccountDetailsModel).mockResolvedValue(result);

    await expect(service.getAfPaymentBankAccountDetailsService(TICKET)).resolves.toBe(result);
    expect(model.getAfPaymentBankAccountDetailsModel).toHaveBeenCalledWith(TICKET);
  });

  it("passes NOT_FOUND through", async () => {
    vi.mocked(model.getAfPaymentBankAccountDetailsModel).mockResolvedValue({
      error: "NOT_FOUND",
    });

    await expect(service.getAfPaymentBankAccountDetailsService("missing")).resolves.toEqual({
      error: "NOT_FOUND",
    });
  });
});

describe("getAfPaymentHistoryService", () => {
  it("wraps the history rows", async () => {
    const history = [{ createdDate: null, createdByName: "A", action: "Created." }];
    vi.mocked(model.getAfPaymentHistoryModel).mockResolvedValue(history);

    await expect(service.getAfPaymentHistoryService(TICKET)).resolves.toEqual({ history });
    expect(model.getAfPaymentHistoryModel).toHaveBeenCalledWith(TICKET);
  });

  it("returns an empty history for an unknown ticket", async () => {
    vi.mocked(model.getAfPaymentHistoryModel).mockResolvedValue([]);

    await expect(service.getAfPaymentHistoryService("missing")).resolves.toEqual({ history: [] });
  });
});
