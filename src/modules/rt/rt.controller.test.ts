import type { RequestHandler } from "express";
import { describe, expect, it, vi } from "vitest";
import { MESSAGES } from "../../constants/message.constants.js";
import { flushPromises, mockNext, mockReq, mockRes } from "../../test/helpers.js";
import type { RtTicketDetails, RtTicketPage } from "./rt.types.js";

vi.mock("./rt.service.js", () => ({
  getRtTicketDetailsService: vi.fn(),
}));

const service = await import("./rt.service.js");
const controller = await import("./rt.controller.js");

const TICKET_ID = "a0B5g00000AbCdEFGH";

const call = async (handler: RequestHandler, body: unknown) => {
  const { res, sendResponse } = mockRes();
  const next = mockNext();
  handler(mockReq({ body }), res, next);
  await flushPromises();
  return { sendResponse, next };
};

describe("RT controller", () => {
  it("getRtTicketDetails sends the ticket page as ticketDetailsFetched", async () => {
    const page: RtTicketPage = {
      ticketDetails: { ticketId: TICKET_ID } as RtTicketDetails,
      attachmentDetails: [],
    };
    vi.mocked(service.getRtTicketDetailsService).mockResolvedValue(page);

    const { sendResponse, next } = await call(controller.getRtTicketDetails, {
      ticketId: TICKET_ID,
    });

    expect(service.getRtTicketDetailsService).toHaveBeenCalledWith(TICKET_ID);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.ticketDetailsFetched, page);
    expect(next).not.toHaveBeenCalled();
  });

  it("getRtTicketDetails maps NOT_FOUND to the 404 rtNotFound message", async () => {
    vi.mocked(service.getRtTicketDetailsService).mockResolvedValue({ error: "NOT_FOUND" });

    const { sendResponse } = await call(controller.getRtTicketDetails, { ticketId: "missing" });

    expect(sendResponse).toHaveBeenCalledTimes(1);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.rtNotFound);
    expect(MESSAGES.rtNotFound.statusCode).toBe(404);
  });

  it("getRtTicketDetails passes a service crash to the error handler", async () => {
    const err = new Error("db down");
    vi.mocked(service.getRtTicketDetailsService).mockRejectedValue(err);

    const { next, sendResponse } = await call(controller.getRtTicketDetails, {
      ticketId: TICKET_ID,
    });

    expect(next).toHaveBeenCalledWith(err);
    expect(sendResponse).not.toHaveBeenCalled();
  });
});
