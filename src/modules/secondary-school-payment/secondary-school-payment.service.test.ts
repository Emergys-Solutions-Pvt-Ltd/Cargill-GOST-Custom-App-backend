import { describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";
import type {
  AttachmentRow,
  AttachmentViewLogRow,
  SecTicketFilters,
  SecTicketRow,
  SspDetailRow,
} from "./secondary-school-payment.types.js";

vi.mock("./secondary-school-payment.model.js", () => ({
  countSspElevatorDetails: vi.fn(),
  getAttachmentsModel: vi.fn(),
  getAttachmentViewLogsModel: vi.fn(),
  getSecTicketDistinctModel: vi.fn(),
  getSecTicketsModel: vi.fn(),
  querySspElevatorDetails: vi.fn(),
  querySspTicketDetail: vi.fn(),
  querySspTicketHistory: vi.fn(),
}));

const model = await import("./secondary-school-payment.model.js");
const service = await import("./secondary-school-payment.service.js");

const filters: SecTicketFilters = { team: ["T"], status: [], beneficiary: [] };

const ticketRow: SecTicketRow = {
  id: "S1",
  ticketNumber: "PSE-1",
  broker: null,
  beneficiary: "Ben",
  createdDate: "2026-11-17",
  status: "Pendiente",
  team: "T",
  assignedUser: null,
};

const attachment = (attachmentId: string): AttachmentRow => ({
  attachmentId,
  fileName: `${attachmentId}.pdf`,
  relativePath: null,
  contentType: "application/pdf",
  size: 10,
  createdDate: null,
  lastModifiedDate: null,
  createdBy: null,
  filePath: null,
  downloadCount: 0,
});

const viewLog = (
  attachmentId: string,
  userName: string,
  viewedAt: string,
): AttachmentViewLogRow => ({
  attachmentId,
  userName,
  viewedAt,
});

describe("getSecTicketsService", () => {
  it("splits paging/sort from the filters before calling the model", async () => {
    vi.mocked(model.getSecTicketsModel).mockResolvedValue({ rows: [], total: 0 });
    const sort = [{ col: "status" as const, dir: "asc" as const }];

    await service.getSecTicketsService({
      page: 2,
      pageSize: 10,
      sort,
      ...filters,
      createdDateFrom: "2026-01-01",
      globalSearch: "x",
    });

    expect(model.getSecTicketsModel).toHaveBeenCalledWith(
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
    const rows = [ticketRow];
    vi.mocked(model.getSecTicketsModel).mockResolvedValue({ rows, total });

    const result = await service.getSecTicketsService({ page, pageSize: 10, sort: [], ...filters });

    expect(result).toEqual({
      tickets: rows,
      pagination: { total, page, pageSize: 10, ...expected },
    });
  });

  it("propagates a model error", async () => {
    vi.mocked(model.getSecTicketsModel).mockRejectedValue(new Error("db down"));

    await expect(
      service.getSecTicketsService({ page: 1, pageSize: 10, sort: [], ...filters }),
    ).rejects.toThrow("db down");
  });
});

describe("getSecTicketFilterOptionsService", () => {
  it("loads the three dropdowns in parallel with the same filters", async () => {
    vi.mocked(model.getSecTicketDistinctModel).mockImplementation(async (dropdown) => [
      `${dropdown}-1`,
    ]);

    await expect(service.getSecTicketFilterOptionsService(filters)).resolves.toEqual({
      team: ["team-1"],
      status: ["status-1"],
      beneficiary: ["beneficiary-1"],
    });
    expect(model.getSecTicketDistinctModel).toHaveBeenCalledTimes(3);
    expect(model.getSecTicketDistinctModel).toHaveBeenCalledWith("team", filters);
    expect(model.getSecTicketDistinctModel).toHaveBeenCalledWith("status", filters);
    expect(model.getSecTicketDistinctModel).toHaveBeenCalledWith("beneficiary", filters);
  });

  it("starts all three queries before any finishes", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    vi.mocked(model.getSecTicketDistinctModel).mockImplementation(async () => {
      await gate;
      return [];
    });

    const pending = service.getSecTicketFilterOptionsService(filters);
    expect(model.getSecTicketDistinctModel).toHaveBeenCalledTimes(3);
    release();

    await expect(pending).resolves.toEqual({ team: [], status: [], beneficiary: [] });
  });

  it("fails when one dropdown query fails", async () => {
    vi.mocked(model.getSecTicketDistinctModel).mockImplementation(async (dropdown) => {
      if (dropdown === "status") throw new Error("db down");
      return [];
    });

    await expect(service.getSecTicketFilterOptionsService(filters)).rejects.toThrow("db down");
  });
});

describe("fetchSecondaryTicketDetails", () => {
  it("returns the ticket with each attachment's own view logs as previewList", async () => {
    const ticket: SspDetailRow = { ticketId: "S1", "Ticket Number": "PSE-1" };
    vi.mocked(model.querySspTicketDetail).mockResolvedValue(queryResult([ticket]));
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([attachment("A1"), attachment("A2")]);
    vi.mocked(model.getAttachmentViewLogsModel).mockResolvedValue([
      viewLog("A1", "ana", "2026-01-02T10:00:00"),
      viewLog("A2", "bob", "2026-01-02T09:00:00"),
      viewLog("A1", "carl", "2026-01-01T08:00:00"),
      viewLog("OTHER", "dan", "2026-01-01T07:00:00"),
    ]);

    await expect(service.fetchSecondaryTicketDetails({ ticketId: "S1" })).resolves.toEqual({
      ticket,
      attachments: [
        {
          ...attachment("A1"),
          previewList: [
            { userName: "ana", viewedAt: "2026-01-02T10:00:00" },
            { userName: "carl", viewedAt: "2026-01-01T08:00:00" },
          ],
        },
        {
          ...attachment("A2"),
          previewList: [{ userName: "bob", viewedAt: "2026-01-02T09:00:00" }],
        },
      ],
    });
    expect(model.querySspTicketDetail).toHaveBeenCalledWith("S1");
    expect(model.getAttachmentsModel).toHaveBeenCalledWith("S1");
    expect(model.getAttachmentViewLogsModel).toHaveBeenCalledWith("S1");
  });

  it("gives a never-viewed attachment an empty previewList", async () => {
    vi.mocked(model.querySspTicketDetail).mockResolvedValue(queryResult([{ ticketId: "S1" }]));
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([attachment("A1")]);
    vi.mocked(model.getAttachmentViewLogsModel).mockResolvedValue([]);

    const result = await service.fetchSecondaryTicketDetails({ ticketId: "S1" });

    expect(result?.attachments).toEqual([{ ...attachment("A1"), previewList: [] }]);
  });

  it("returns an empty attachments list when the ticket has none", async () => {
    vi.mocked(model.querySspTicketDetail).mockResolvedValue(queryResult([{ ticketId: "S1" }]));
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([]);
    vi.mocked(model.getAttachmentViewLogsModel).mockResolvedValue([]);

    await expect(service.fetchSecondaryTicketDetails({ ticketId: "S1" })).resolves.toEqual({
      ticket: { ticketId: "S1" },
      attachments: [],
    });
  });

  it("returns null when the ticket does not exist (or is deleted)", async () => {
    vi.mocked(model.querySspTicketDetail).mockResolvedValue(queryResult([]));
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([attachment("A1")]);
    vi.mocked(model.getAttachmentViewLogsModel).mockResolvedValue([]);

    await expect(service.fetchSecondaryTicketDetails({ ticketId: "missing" })).resolves.toBeNull();
  });

  it("runs the three queries in parallel", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    vi.mocked(model.querySspTicketDetail).mockImplementation(async () => {
      await gate;
      return queryResult([]);
    });
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([]);
    vi.mocked(model.getAttachmentViewLogsModel).mockResolvedValue([]);

    const pending = service.fetchSecondaryTicketDetails({ ticketId: "S1" });
    expect(model.getAttachmentsModel).toHaveBeenCalled();
    expect(model.getAttachmentViewLogsModel).toHaveBeenCalled();
    release();

    await expect(pending).resolves.toBeNull();
  });

  it("propagates a model error", async () => {
    vi.mocked(model.querySspTicketDetail).mockResolvedValue(queryResult([]));
    vi.mocked(model.getAttachmentsModel).mockRejectedValue(new Error("db down"));
    vi.mocked(model.getAttachmentViewLogsModel).mockResolvedValue([]);

    await expect(service.fetchSecondaryTicketDetails({ ticketId: "S1" })).rejects.toThrow(
      "db down",
    );
  });
});

describe("fetchSecondaryElevatorDetails", () => {
  it("computes the offset and parses the text count", async () => {
    vi.mocked(model.querySspElevatorDetails).mockResolvedValue(
      queryResult([{ elevatorDetailId: "E1" }]),
    );
    vi.mocked(model.countSspElevatorDetails).mockResolvedValue(queryResult([{ total: "21" }]));

    const result = await service.fetchSecondaryElevatorDetails({
      ticketId: "S1",
      page: 3,
      pageSize: 10,
    });

    expect(model.querySspElevatorDetails).toHaveBeenCalledWith("S1", 10, 20);
    expect(model.countSspElevatorDetails).toHaveBeenCalledWith("S1");
    expect(result).toEqual({
      rows: [{ elevatorDetailId: "E1" }],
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
    ["no rows", "0", 1, { totalPages: 0, hasNextPage: false, hasPrevPage: false }],
    ["one partial page", "4", 1, { totalPages: 1, hasNextPage: false, hasPrevPage: false }],
    ["an exact multiple", "20", 1, { totalPages: 2, hasNextPage: true, hasPrevPage: false }],
    ["a middle page", "25", 2, { totalPages: 3, hasNextPage: true, hasPrevPage: true }],
    ["a page past the end", "25", 9, { totalPages: 3, hasNextPage: false, hasPrevPage: true }],
  ])("builds pagination for %s", async (_label, total, page, expected) => {
    vi.mocked(model.querySspElevatorDetails).mockResolvedValue(queryResult([]));
    vi.mocked(model.countSspElevatorDetails).mockResolvedValue(queryResult([{ total }]));

    const result = await service.fetchSecondaryElevatorDetails({
      ticketId: "S1",
      page,
      pageSize: 10,
    });

    expect(model.querySspElevatorDetails).toHaveBeenCalledWith("S1", 10, (page - 1) * 10);
    expect(result.pagination).toEqual({ total: Number(total), page, pageSize: 10, ...expected });
  });

  it("treats a missing count row as 0", async () => {
    vi.mocked(model.querySspElevatorDetails).mockResolvedValue(queryResult([]));
    vi.mocked(model.countSspElevatorDetails).mockResolvedValue(queryResult([]));

    const result = await service.fetchSecondaryElevatorDetails({
      ticketId: "S1",
      page: 1,
      pageSize: 10,
    });

    expect(result).toEqual({
      rows: [],
      pagination: {
        total: 0,
        page: 1,
        pageSize: 10,
        totalPages: 0,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
  });

  it("propagates a model error", async () => {
    vi.mocked(model.querySspElevatorDetails).mockResolvedValue(queryResult([]));
    vi.mocked(model.countSspElevatorDetails).mockRejectedValue(new Error("db down"));

    await expect(
      service.fetchSecondaryElevatorDetails({ ticketId: "S1", page: 1, pageSize: 10 }),
    ).rejects.toThrow("db down");
  });
});

describe("fetchSecondaryTicketHistory", () => {
  it("returns the history rows", async () => {
    const rows: SspDetailRow[] = [{ historyId: "H1" }, { historyId: "H2" }];
    vi.mocked(model.querySspTicketHistory).mockResolvedValue(queryResult(rows));

    await expect(service.fetchSecondaryTicketHistory({ ticketId: "S1" })).resolves.toEqual(rows);
    expect(model.querySspTicketHistory).toHaveBeenCalledWith("S1");
  });

  it("returns an empty array when there is no history", async () => {
    vi.mocked(model.querySspTicketHistory).mockResolvedValue(queryResult([]));

    await expect(service.fetchSecondaryTicketHistory({ ticketId: "S1" })).resolves.toEqual([]);
  });

  it("propagates a model error", async () => {
    vi.mocked(model.querySspTicketHistory).mockRejectedValue(new Error("db down"));

    await expect(service.fetchSecondaryTicketHistory({ ticketId: "S1" })).rejects.toThrow(
      "db down",
    );
  });
});
