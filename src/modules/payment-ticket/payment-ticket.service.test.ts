import { describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";
import type {
  AttachmentRow,
  AttachmentViewLogRow,
  CountRow,
  PaymentTicketHistoryRow,
  PaymentTicketRow,
  PendingPaymentDetailRow,
  PendingPaymentRow,
} from "./payment-ticket.types.js";

vi.mock("./payment-ticket.model.js", () => ({
  countPendingPayments: vi.fn(),
  getAttachmentsModel: vi.fn(),
  getAttachmentViewLogsModel: vi.fn(),
  queryPaymentTicketDetails: vi.fn(),
  queryPaymentTicketHistory: vi.fn(),
  queryPendingPaymentDetails: vi.fn(),
  queryPendingPayments: vi.fn(),
}));

const model = await import("./payment-ticket.model.js");
const service = await import("./payment-ticket.service.js");

const attachment = (attachmentId: string): AttachmentRow => ({
  attachmentId,
  fileName: `${attachmentId}.pdf`,
  relativePath: `path/${attachmentId}.pdf`,
  contentType: "application/pdf",
  size: 1024,
  createdDate: null,
  lastModifiedDate: null,
  createdBy: "user1",
  filePath: null,
  downloadCount: 0,
});

describe("fetchPaymentTicketDetails", () => {
  const ticket = { id: "PT1", "Ticket Number": "PTK-000001" } as PaymentTicketRow;

  it("returns the ticket with each attachment's view logs as its previewList", async () => {
    const logs: AttachmentViewLogRow[] = [
      { attachmentId: "A1", userName: "u1", viewedAt: "2026-11-10T10:00:00" },
      { attachmentId: "A2", userName: "u2", viewedAt: "2026-11-09T09:00:00" },
      { attachmentId: "A1", userName: "u3", viewedAt: "2026-11-08T08:00:00" },
      { attachmentId: "OTHER", userName: "u4", viewedAt: "2026-11-07T07:00:00" },
    ];
    vi.mocked(model.queryPaymentTicketDetails).mockResolvedValue(queryResult([ticket]));
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([
      attachment("A1"),
      attachment("A2"),
      attachment("A3"),
    ]);
    vi.mocked(model.getAttachmentViewLogsModel).mockResolvedValue(logs);

    await expect(service.fetchPaymentTicketDetails({ ticketId: "PT1" })).resolves.toEqual({
      ticketDetails: ticket,
      attachments: [
        {
          ...attachment("A1"),
          previewList: [
            { userName: "u1", viewedAt: "2026-11-10T10:00:00" },
            { userName: "u3", viewedAt: "2026-11-08T08:00:00" },
          ],
        },
        {
          ...attachment("A2"),
          previewList: [{ userName: "u2", viewedAt: "2026-11-09T09:00:00" }],
        },
        { ...attachment("A3"), previewList: [] },
      ],
    });
    expect(model.queryPaymentTicketDetails).toHaveBeenCalledWith("PT1");
    expect(model.getAttachmentsModel).toHaveBeenCalledWith("PT1");
    expect(model.getAttachmentViewLogsModel).toHaveBeenCalledWith("PT1");
  });

  it("returns an empty attachments list when the ticket has none", async () => {
    vi.mocked(model.queryPaymentTicketDetails).mockResolvedValue(queryResult([ticket]));
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([]);
    vi.mocked(model.getAttachmentViewLogsModel).mockResolvedValue([]);

    await expect(service.fetchPaymentTicketDetails({ ticketId: "PT1" })).resolves.toEqual({
      ticketDetails: ticket,
      attachments: [],
    });
  });

  it("returns null when the ticket does not exist", async () => {
    vi.mocked(model.queryPaymentTicketDetails).mockResolvedValue(queryResult<PaymentTicketRow>([]));
    vi.mocked(model.getAttachmentsModel).mockResolvedValue([attachment("A1")]);
    vi.mocked(model.getAttachmentViewLogsModel).mockResolvedValue([]);

    await expect(service.fetchPaymentTicketDetails({ ticketId: "missing" })).resolves.toBeNull();
  });

  it("propagates a model error", async () => {
    vi.mocked(model.queryPaymentTicketDetails).mockResolvedValue(queryResult([ticket]));
    vi.mocked(model.getAttachmentsModel).mockRejectedValue(new Error("db down"));
    vi.mocked(model.getAttachmentViewLogsModel).mockResolvedValue([]);

    await expect(service.fetchPaymentTicketDetails({ ticketId: "PT1" })).rejects.toThrow("db down");
  });
});

describe("fetchCountryDetails", () => {
  const lines = [{ id: "PP1" } as PendingPaymentRow];

  it.each([
    ["page 1", 1, 10, 0],
    ["page 3 of size 20", 3, 20, 40],
    ["page 2 of size 1", 2, 1, 1],
  ])("computes the offset for %s", async (_label, page, pageSize, offset) => {
    vi.mocked(model.queryPendingPayments).mockResolvedValue(queryResult(lines));
    vi.mocked(model.countPendingPayments).mockResolvedValue(queryResult([{ total: "5" }]));

    await service.fetchCountryDetails({ ticketId: "PT1", page, pageSize });

    expect(model.queryPendingPayments).toHaveBeenCalledWith("PT1", pageSize, offset);
    expect(model.countPendingPayments).toHaveBeenCalledWith("PT1");
  });

  it.each([
    ["no lines", "0", 1, { totalPages: 0, hasNextPage: false, hasPrevPage: false }],
    ["one partial page", "7", 1, { totalPages: 1, hasNextPage: false, hasPrevPage: false }],
    [
      "an exact multiple, first page",
      "20",
      1,
      { totalPages: 2, hasNextPage: true, hasPrevPage: false },
    ],
    ["a middle page", "25", 2, { totalPages: 3, hasNextPage: true, hasPrevPage: true }],
    ["the last page", "25", 3, { totalPages: 3, hasNextPage: false, hasPrevPage: true }],
    ["a page past the end", "25", 9, { totalPages: 3, hasNextPage: false, hasPrevPage: true }],
  ])("builds pagination for %s (count parsed from text)", async (_l, total, page, expected) => {
    vi.mocked(model.queryPendingPayments).mockResolvedValue(queryResult(lines));
    vi.mocked(model.countPendingPayments).mockResolvedValue(queryResult([{ total }]));

    await expect(
      service.fetchCountryDetails({ ticketId: "PT1", page, pageSize: 10 }),
    ).resolves.toEqual({
      countryDetails: lines,
      pagination: { total: Number(total), page, pageSize: 10, ...expected },
    });
  });

  it("treats a missing count row as 0", async () => {
    vi.mocked(model.queryPendingPayments).mockResolvedValue(queryResult<PendingPaymentRow>([]));
    vi.mocked(model.countPendingPayments).mockResolvedValue(queryResult<CountRow>([]));

    await expect(
      service.fetchCountryDetails({ ticketId: "PT1", page: 1, pageSize: 10 }),
    ).resolves.toEqual({
      countryDetails: [],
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
    vi.mocked(model.queryPendingPayments).mockResolvedValue(queryResult(lines));
    vi.mocked(model.countPendingPayments).mockRejectedValue(new Error("db down"));

    await expect(
      service.fetchCountryDetails({ ticketId: "PT1", page: 1, pageSize: 10 }),
    ).rejects.toThrow("db down");
  });
});

describe("fetchHistoryDetails", () => {
  it("returns the history rows as they come from the model", async () => {
    const rows: PaymentTicketHistoryRow[] = [
      { "Created Date": "2026-11-10", "Created By": "u1", Action: "Created" },
    ];
    vi.mocked(model.queryPaymentTicketHistory).mockResolvedValue(queryResult(rows));

    await expect(service.fetchHistoryDetails({ ticketId: "PT1" })).resolves.toEqual(rows);
    expect(model.queryPaymentTicketHistory).toHaveBeenCalledWith("PT1");
  });

  it("returns an empty array when there is no history", async () => {
    vi.mocked(model.queryPaymentTicketHistory).mockResolvedValue(
      queryResult<PaymentTicketHistoryRow>([]),
    );

    await expect(service.fetchHistoryDetails({ ticketId: "PT1" })).resolves.toEqual([]);
  });
});

describe("fetchPendingPaymentDetails", () => {
  it("returns the first row", async () => {
    const row = { id: "PP1", Harvest: "2026" } as PendingPaymentDetailRow;
    vi.mocked(model.queryPendingPaymentDetails).mockResolvedValue(queryResult([row]));

    await expect(service.fetchPendingPaymentDetails({ ticketId: "PT1" })).resolves.toBe(row);
    expect(model.queryPendingPaymentDetails).toHaveBeenCalledWith("PT1");
  });

  it("returns null when nothing matches", async () => {
    vi.mocked(model.queryPendingPaymentDetails).mockResolvedValue(
      queryResult<PendingPaymentDetailRow>([]),
    );

    await expect(service.fetchPendingPaymentDetails({ ticketId: "missing" })).resolves.toBeNull();
  });
});
