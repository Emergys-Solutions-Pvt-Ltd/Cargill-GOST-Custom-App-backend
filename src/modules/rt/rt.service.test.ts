import { describe, expect, it, vi } from "vitest";
import type {
  RtAttachmentDetail,
  RtFilters,
  RtHistoryEntry,
  RtListRow,
  RtSortItem,
  RtTicketDetails,
} from "./rt.types.js";

vi.mock("./rt.model.js", () => ({
  getRtAttachmentsModel: vi.fn(),
  getRtDistinctModel: vi.fn(),
  getRtHistoryModel: vi.fn(),
  getRtListModel: vi.fn(),
  getRtTicketDetailsModel: vi.fn(),
}));

const model = await import("./rt.model.js");
const service = await import("./rt.service.js");

const TICKET_ID = "a0B5g00000AbCdEFGH";
const filters: RtFilters = { team: ["T"], status: [], client: [] };

/** Resolves after the given ms, so a test can see whether two calls overlap. */
const later = <T>(value: T, ms = 5): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

describe("getRtTicketDetailsService", () => {
  const details = { ticketId: TICKET_ID, ticketNumber: "RT-1" } as RtTicketDetails;
  const attachments: RtAttachmentDetail[] = [
    {
      attachmentId: "A1",
      fileName: "a.pdf",
      relativePath: "x/a.pdf",
      contentType: "application/pdf",
      size: 10,
      createdDate: null,
    },
  ];

  it("returns the ticket details and attachments, keyed by page section", async () => {
    vi.mocked(model.getRtTicketDetailsModel).mockResolvedValue(details);
    vi.mocked(model.getRtAttachmentsModel).mockResolvedValue(attachments);

    await expect(service.getRtTicketDetailsService(TICKET_ID)).resolves.toEqual({
      ticketDetails: details,
      attachmentDetails: attachments,
    });
    expect(model.getRtTicketDetailsModel).toHaveBeenCalledWith(TICKET_ID);
    expect(model.getRtAttachmentsModel).toHaveBeenCalledWith(TICKET_ID);
  });

  it("returns an empty attachment list when the ticket has none", async () => {
    vi.mocked(model.getRtTicketDetailsModel).mockResolvedValue(details);
    vi.mocked(model.getRtAttachmentsModel).mockResolvedValue([]);

    await expect(service.getRtTicketDetailsService(TICKET_ID)).resolves.toEqual({
      ticketDetails: details,
      attachmentDetails: [],
    });
  });

  it("returns NOT_FOUND when the ticket does not exist", async () => {
    vi.mocked(model.getRtTicketDetailsModel).mockResolvedValue({ error: "NOT_FOUND" });
    vi.mocked(model.getRtAttachmentsModel).mockResolvedValue([]);

    await expect(service.getRtTicketDetailsService("missing")).resolves.toEqual({
      error: "NOT_FOUND",
    });
  });

  it("loads details and attachments in parallel", async () => {
    let attachmentsStarted = false;
    vi.mocked(model.getRtTicketDetailsModel).mockImplementation(async () => {
      // The attachments query has already started while the details query is still running.
      await later(null);
      expect(attachmentsStarted).toBe(true);
      return details;
    });
    vi.mocked(model.getRtAttachmentsModel).mockImplementation(async () => {
      attachmentsStarted = true;
      return attachments;
    });

    await service.getRtTicketDetailsService(TICKET_ID);

    expect(attachmentsStarted).toBe(true);
  });

  it("propagates a model error", async () => {
    vi.mocked(model.getRtTicketDetailsModel).mockResolvedValue(details);
    vi.mocked(model.getRtAttachmentsModel).mockRejectedValue(new Error("db down"));

    await expect(service.getRtTicketDetailsService(TICKET_ID)).rejects.toThrow("db down");
  });
});

describe("getRtHistoryService", () => {
  it("wraps the history rows in { history }", async () => {
    const history: RtHistoryEntry[] = [{ createdDate: null, createdByName: "U", action: "Edit" }];
    vi.mocked(model.getRtHistoryModel).mockResolvedValue(history);

    await expect(service.getRtHistoryService(TICKET_ID)).resolves.toEqual({ history });
    expect(model.getRtHistoryModel).toHaveBeenCalledWith(TICKET_ID);
  });

  it("returns an empty history for an unknown ticket", async () => {
    vi.mocked(model.getRtHistoryModel).mockResolvedValue([]);

    await expect(service.getRtHistoryService("missing")).resolves.toEqual({ history: [] });
  });
});

describe("getRtListService", () => {
  it("splits paging/sort from the filters before calling the model", async () => {
    vi.mocked(model.getRtListModel).mockResolvedValue({ rows: [], total: 0 });
    const sort: RtSortItem[] = [{ col: "status", dir: "asc" }];

    await service.getRtListService({
      page: 2,
      pageSize: 10,
      sort,
      ...filters,
      createdDateFrom: "2026-01-01",
      globalSearch: "x",
    });

    expect(model.getRtListModel).toHaveBeenCalledWith(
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
    const rows = [{ id: "R1" }] as RtListRow[];
    vi.mocked(model.getRtListModel).mockResolvedValue({ rows, total });

    const result = await service.getRtListService({ page, pageSize: 10, sort: [], ...filters });

    expect(result).toEqual({
      tickets: rows,
      pagination: { total, page, pageSize: 10, ...expected },
    });
  });

  it("rounds totalPages up for pageSize 1 and 100", async () => {
    vi.mocked(model.getRtListModel).mockResolvedValue({ rows: [], total: 101 });

    const big = await service.getRtListService({ page: 1, pageSize: 100, sort: [], ...filters });
    const small = await service.getRtListService({ page: 1, pageSize: 1, sort: [], ...filters });

    expect(big.pagination.totalPages).toBe(2);
    expect(small.pagination.totalPages).toBe(101);
  });

  it("propagates a model error", async () => {
    vi.mocked(model.getRtListModel).mockRejectedValue(new Error("db down"));

    await expect(
      service.getRtListService({ page: 1, pageSize: 10, sort: [], ...filters }),
    ).rejects.toThrow("db down");
  });
});

describe("getRtFilterOptionsService", () => {
  it("loads the three dropdowns in parallel with the same filters", async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    vi.mocked(model.getRtDistinctModel).mockImplementation(async (dropdown) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await later(null);
      inFlight -= 1;
      return [`${dropdown}-1`];
    });

    await expect(service.getRtFilterOptionsService(filters)).resolves.toEqual({
      team: ["team-1"],
      status: ["status-1"],
      client: ["client-1"],
    });
    expect(maxInFlight).toBe(3);
    expect(model.getRtDistinctModel).toHaveBeenCalledTimes(3);
    for (const dropdown of ["team", "status", "client"]) {
      expect(model.getRtDistinctModel).toHaveBeenCalledWith(dropdown, filters);
    }
  });

  it("returns empty lists when nothing matches", async () => {
    vi.mocked(model.getRtDistinctModel).mockResolvedValue([]);

    await expect(service.getRtFilterOptionsService(filters)).resolves.toEqual({
      team: [],
      status: [],
      client: [],
    });
  });

  it("propagates a model error", async () => {
    vi.mocked(model.getRtDistinctModel).mockRejectedValue(new Error("db down"));

    await expect(service.getRtFilterOptionsService(filters)).rejects.toThrow("db down");
  });
});
