import { describe, expect, it, vi } from "vitest";
import type { RtAttachmentDetail, RtTicketDetails } from "./rt.types.js";

vi.mock("./rt.model.js", () => ({
  getRtAttachmentsModel: vi.fn(),
  getRtTicketDetailsModel: vi.fn(),
}));

const model = await import("./rt.model.js");
const service = await import("./rt.service.js");

const TICKET_ID = "a0B5g00000AbCdEFGH";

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
