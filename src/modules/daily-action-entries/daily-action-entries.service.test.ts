import type { QueryResult } from "pg";
import { describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";
import type {
  AttachmentRow,
  DailyActionFilters,
  DailyActionRow,
  DailyActionSortItem,
  HistoryRow,
  TicketDetailsRow,
  TicketListBody,
} from "./daily-action-entries.types.js";

vi.mock("./daily-action-entries.model.js", () => ({
  countAuthorizationSalesOutstanding: vi.fn(),
  countBalanceProducer: vi.fn(),
  countBillPendingFreights: vi.fn(),
  countServicesPendingBills: vi.fn(),
  countUnsoldStocks: vi.fn(),
  getDailyActionDistinctModel: vi.fn(),
  getDailyActionListModel: vi.fn(),
  getAttachmentsModel: vi.fn(),
  queryAuthorizationSalesOutstanding: vi.fn(),
  queryBalanceProducer: vi.fn(),
  queryBillPendingFreights: vi.fn(),
  queryHistory: vi.fn(),
  queryServicesPendingBills: vi.fn(),
  queryTicketDetails: vi.fn(),
  queryTicketExists: vi.fn(),
  queryUnsoldStocks: vi.fn(),
}));

const model = await import("./daily-action-entries.model.js");
const service = await import("./daily-action-entries.service.js");

const filters: DailyActionFilters = { team: ["T"], status: [], subsidiary: [] };

const attachment: AttachmentRow = {
  attachmentId: "A1",
  fileName: "invoice.pdf",
  contentType: "application/pdf",
  size: 1024,
  relativePath: "gost/D1/invoice.pdf",
  createdDate: null,
  createdBy: "user",
};

/** pg result for queryTicketExists: one row when the ticket exists. */
const exists = (found: boolean) => queryResult(found ? [{ "?column?": 1 }] : []);

describe("getDailyActionListService", () => {
  it("splits paging/sort from the filters before calling the model", async () => {
    vi.mocked(model.getDailyActionListModel).mockResolvedValue({ rows: [], total: 0 });
    const sort: DailyActionSortItem[] = [{ col: "status", dir: "asc" }];

    await service.getDailyActionListService({
      page: 2,
      pageSize: 10,
      sort,
      ...filters,
      farmerName: "Juan",
      globalSearch: "x",
    });

    expect(model.getDailyActionListModel).toHaveBeenCalledWith(
      { ...filters, farmerName: "Juan", globalSearch: "x" },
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
    [
      "an exact multiple, last page",
      20,
      2,
      { totalPages: 2, hasNextPage: false, hasPrevPage: true },
    ],
    ["a middle page", 25, 2, { totalPages: 3, hasNextPage: true, hasPrevPage: true }],
    ["the last page", 25, 3, { totalPages: 3, hasNextPage: false, hasPrevPage: true }],
    ["a page past the end", 25, 9, { totalPages: 3, hasNextPage: false, hasPrevPage: true }],
  ])("builds pagination for %s", async (_label, total, page, expected) => {
    const rows = [{ id: "D1" } as DailyActionRow];
    vi.mocked(model.getDailyActionListModel).mockResolvedValue({ rows, total });

    const result = await service.getDailyActionListService({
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
    vi.mocked(model.getDailyActionListModel).mockRejectedValue(new Error("db down"));

    await expect(
      service.getDailyActionListService({ page: 1, pageSize: 10, sort: [], ...filters }),
    ).rejects.toThrow("db down");
  });
});

describe("getDailyActionFilterOptionsService", () => {
  it("loads the three dropdowns in parallel with the same filters", async () => {
    vi.mocked(model.getDailyActionDistinctModel).mockImplementation(async (dropdown) => [
      `${dropdown}-1`,
    ]);

    await expect(service.getDailyActionFilterOptionsService(filters)).resolves.toEqual({
      team: ["team-1"],
      status: ["status-1"],
      subsidiary: ["subsidiary-1"],
    });
    expect(model.getDailyActionDistinctModel).toHaveBeenCalledTimes(3);
    for (const dropdown of ["team", "status", "subsidiary"]) {
      expect(model.getDailyActionDistinctModel).toHaveBeenCalledWith(dropdown, filters);
    }
  });

  it("starts all three queries before any finishes", async () => {
    let started = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    vi.mocked(model.getDailyActionDistinctModel).mockImplementation(async () => {
      started += 1;
      await gate;
      return [];
    });

    const pending = service.getDailyActionFilterOptionsService(filters);
    expect(started).toBe(3);
    release();
    await expect(pending).resolves.toEqual({ team: [], status: [], subsidiary: [] });
  });

  it("propagates a model error", async () => {
    vi.mocked(model.getDailyActionDistinctModel).mockRejectedValue(new Error("db down"));

    await expect(service.getDailyActionFilterOptionsService(filters)).rejects.toThrow("db down");
  });
});

describe("fetchTicketDetails", () => {
  it("returns the ticket header with its attachments, loaded in parallel", async () => {
    const ticket = { id: "D1", "Ticket Number": "DAT-1" } as TicketDetailsRow;
    vi.mocked(model.queryTicketDetails).mockResolvedValue(queryResult([ticket]));
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([attachment]);

    await expect(service.fetchTicketDetails({ ticketId: "D1" })).resolves.toEqual({
      ticket,
      attachments: [attachment],
    });
    expect(model.queryTicketDetails).toHaveBeenCalledWith("D1");
    expect(model.getAttachmentsModel).toHaveBeenCalledWith("D1");
  });

  it("returns an empty attachments list when the ticket has none", async () => {
    const ticket = { id: "D1" } as TicketDetailsRow;
    vi.mocked(model.queryTicketDetails).mockResolvedValue(queryResult([ticket]));
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([]);

    await expect(service.fetchTicketDetails({ ticketId: "D1" })).resolves.toEqual({
      ticket,
      attachments: [],
    });
  });

  it("returns null when the ticket does not exist", async () => {
    vi.mocked(model.queryTicketDetails).mockResolvedValue(queryResult<TicketDetailsRow>([]));
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([attachment]);

    await expect(service.fetchTicketDetails({ ticketId: "missing" })).resolves.toBeNull();
  });

  it("propagates a model error", async () => {
    vi.mocked(model.queryTicketDetails).mockRejectedValue(new Error("db down"));
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([]);

    await expect(service.fetchTicketDetails({ ticketId: "D1" })).rejects.toThrow("db down");
  });
});

describe("fetchAttachments", () => {
  it("returns the attachments when the ticket exists", async () => {
    vi.mocked(model.queryTicketExists).mockResolvedValue(exists(true));
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([attachment]);

    await expect(service.fetchAttachments({ ticketId: "D1" })).resolves.toEqual({
      attachments: [attachment],
    });
    expect(model.queryTicketExists).toHaveBeenCalledWith("D1");
    expect(model.getAttachmentsModel).toHaveBeenCalledWith("D1");
  });

  it("returns an empty list for an existing ticket without attachments", async () => {
    vi.mocked(model.queryTicketExists).mockResolvedValue(exists(true));
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([]);

    await expect(service.fetchAttachments({ ticketId: "D1" })).resolves.toEqual({
      attachments: [],
    });
  });

  it("returns null when the ticket does not exist", async () => {
    vi.mocked(model.queryTicketExists).mockResolvedValue(exists(false));
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([attachment]);

    await expect(service.fetchAttachments({ ticketId: "missing" })).resolves.toBeNull();
  });

  it("treats a null rowCount as not found", async () => {
    vi.mocked(model.queryTicketExists).mockResolvedValue({
      ...exists(true),
      rowCount: null,
    } as QueryResult);
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([]);

    await expect(service.fetchAttachments({ ticketId: "D1" })).resolves.toBeNull();
  });
});

describe("fetchHistory", () => {
  it("returns the history rows when the ticket exists", async () => {
    const history: HistoryRow[] = [
      { createdDate: new Date("2026-01-02T00:00:00Z"), createdByName: "Ana", action: "Created" },
    ];
    vi.mocked(model.queryTicketExists).mockResolvedValue(exists(true));
    vi.mocked(model.queryHistory).mockResolvedValue(queryResult(history));

    await expect(service.fetchHistory({ ticketId: "D1" })).resolves.toEqual({ history });
    expect(model.queryTicketExists).toHaveBeenCalledWith("D1");
    expect(model.queryHistory).toHaveBeenCalledWith("D1");
  });

  it("returns an empty history for an existing ticket without entries", async () => {
    vi.mocked(model.queryTicketExists).mockResolvedValue(exists(true));
    vi.mocked(model.queryHistory).mockResolvedValue(queryResult<HistoryRow>([]));

    await expect(service.fetchHistory({ ticketId: "D1" })).resolves.toEqual({ history: [] });
  });

  it("returns null when the ticket does not exist", async () => {
    vi.mocked(model.queryTicketExists).mockResolvedValue(exists(false));
    vi.mocked(model.queryHistory).mockResolvedValue(queryResult<HistoryRow>([]));

    await expect(service.fetchHistory({ ticketId: "missing" })).resolves.toBeNull();
  });

  it("propagates a model error", async () => {
    vi.mocked(model.queryTicketExists).mockRejectedValue(new Error("db down"));
    vi.mocked(model.queryHistory).mockResolvedValue(queryResult<HistoryRow>([]));

    await expect(service.fetchHistory({ ticketId: "D1" })).rejects.toThrow("db down");
  });
});

type SectionFetch = (body: TicketListBody) => Promise<Record<string, unknown> | null>;
type PageQuery = (ticketId: string, pageSize: number, offset: number) => Promise<QueryResult>;
type CountQuery = (ticketId: string) => Promise<QueryResult>;

/** Each drill-down section: service function, model page/count queries, response key. */
const SECTIONS: [string, SectionFetch, PageQuery, CountQuery, string][] = [
  [
    "fetchAuthorizationSalesOutstanding",
    service.fetchAuthorizationSalesOutstanding as SectionFetch,
    model.queryAuthorizationSalesOutstanding,
    model.countAuthorizationSalesOutstanding,
    "authorizationSalesOutstanding",
  ],
  [
    "fetchBalanceProducer",
    service.fetchBalanceProducer as SectionFetch,
    model.queryBalanceProducer,
    model.countBalanceProducer,
    "balanceProducer",
  ],
  [
    "fetchServicesPendingBills",
    service.fetchServicesPendingBills as SectionFetch,
    model.queryServicesPendingBills,
    model.countServicesPendingBills,
    "servicesPendingBills",
  ],
  [
    "fetchBillPendingFreights",
    service.fetchBillPendingFreights as SectionFetch,
    model.queryBillPendingFreights,
    model.countBillPendingFreights,
    "billPendingFreights",
  ],
  [
    "fetchUnsoldStocks",
    service.fetchUnsoldStocks as SectionFetch,
    model.queryUnsoldStocks,
    model.countUnsoldStocks,
    "unsoldStocks",
  ],
];

describe.each(SECTIONS)("%s", (_name, fetch, pageQuery, countQuery, key) => {
  /** Mocks the three parallel model calls. */
  const mockModel = (found: boolean, rows: { id: string }[], countRows: { total: string }[]) => {
    vi.mocked(model.queryTicketExists).mockResolvedValue(exists(found));
    vi.mocked(pageQuery).mockResolvedValue(queryResult(rows));
    vi.mocked(countQuery).mockResolvedValue(queryResult(countRows));
  };

  it("computes the offset, runs the three queries and parses the text count", async () => {
    mockModel(true, [{ id: "R1" }], [{ total: "21" }]);

    const result = await fetch({ ticketId: "D1", page: 3, pageSize: 10 });

    expect(model.queryTicketExists).toHaveBeenCalledWith("D1");
    expect(pageQuery).toHaveBeenCalledWith("D1", 10, 20);
    expect(countQuery).toHaveBeenCalledWith("D1");
    expect(result).toEqual({
      [key]: [{ id: "R1" }],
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

  it.each([
    [1, 10, 0],
    [2, 25, 25],
    [5, 100, 400],
  ])("page %i / pageSize %i → offset %i", async (page, pageSize, offset) => {
    mockModel(true, [], [{ total: "0" }]);

    await fetch({ ticketId: "D1", page, pageSize });

    expect(pageQuery).toHaveBeenCalledWith("D1", pageSize, offset);
  });

  it.each([
    ["no rows", "0", 1, { totalPages: 0, hasNextPage: false, hasPrevPage: false }],
    [
      "an exact multiple, first page",
      "20",
      1,
      { totalPages: 2, hasNextPage: true, hasPrevPage: false },
    ],
    ["a middle page", "25", 2, { totalPages: 3, hasNextPage: true, hasPrevPage: true }],
    ["a page past the end", "25", 9, { totalPages: 3, hasNextPage: false, hasPrevPage: true }],
  ])("builds pagination for %s", async (_label, total, page, expected) => {
    mockModel(true, [], [{ total }]);

    const result = await fetch({ ticketId: "D1", page, pageSize: 10 });

    expect(result).toEqual({
      [key]: [],
      pagination: { total: Number(total), page, pageSize: 10, ...expected },
    });
  });

  it("treats a missing count row as 0", async () => {
    mockModel(true, [], []);

    const result = await fetch({ ticketId: "D1", page: 1, pageSize: 10 });

    expect(result?.pagination).toMatchObject({ total: 0, totalPages: 0, hasNextPage: false });
  });

  it("returns null when the ticket does not exist", async () => {
    mockModel(false, [{ id: "R1" }], [{ total: "1" }]);

    await expect(fetch({ ticketId: "missing", page: 1, pageSize: 10 })).resolves.toBeNull();
  });

  it("propagates a model error", async () => {
    mockModel(true, [], [{ total: "0" }]);
    vi.mocked(countQuery).mockRejectedValue(new Error("db down"));

    await expect(fetch({ ticketId: "D1", page: 1, pageSize: 10 })).rejects.toThrow("db down");
  });
});
