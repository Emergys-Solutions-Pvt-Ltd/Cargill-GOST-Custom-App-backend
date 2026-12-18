import type { RequestHandler } from "express";
import { describe, expect, it, vi } from "vitest";
import { MESSAGES } from "../../constants/message.constants.js";
import { flushPromises, mockNext, mockReq, mockRes } from "../../test/helpers.js";
import type { GetRtListBody, RtList, RtTicketDetails, RtTicketPage } from "./rt.types.js";

vi.mock("./rt.service.js", () => ({
  getRtFilterOptionsService: vi.fn(),
  getRtHistoryService: vi.fn(),
  getRtListService: vi.fn(),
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

  it("getRtHistory sends the history", async () => {
    const result = { history: [{ createdDate: null, createdByName: "U", action: "Edit" }] };
    vi.mocked(service.getRtHistoryService).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getRtHistory, { ticketId: TICKET_ID });

    expect(service.getRtHistoryService).toHaveBeenCalledWith(TICKET_ID);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.historyFetched, result);
  });

  it("getRtHistory returns 200 with an empty history for an unknown ticket", async () => {
    vi.mocked(service.getRtHistoryService).mockResolvedValue({ history: [] });

    const { sendResponse } = await call(controller.getRtHistory, { ticketId: "missing" });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.historyFetched, { history: [] });
  });

  it("getRtList passes the whole body and sends ticketsFetched", async () => {
    const body: GetRtListBody = {
      page: 1,
      pageSize: 10,
      sort: [],
      team: [],
      status: [],
      client: [],
    };
    const result: RtList = {
      tickets: [],
      pagination: {
        total: 0,
        page: 1,
        pageSize: 10,
        totalPages: 0,
        hasNextPage: false,
        hasPrevPage: false,
      },
    };
    vi.mocked(service.getRtListService).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getRtList, body);

    expect(service.getRtListService).toHaveBeenCalledWith(body);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.ticketsFetched, result);
  });

  it("getRtFilterOptions sends the dropdown lists", async () => {
    const body = { team: [], status: ["Open"], client: [] };
    const result = { team: ["T"], status: ["Open"], client: [] };
    vi.mocked(service.getRtFilterOptionsService).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getRtFilterOptions, body);

    expect(service.getRtFilterOptionsService).toHaveBeenCalledWith(body);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.filterOptionsFetched, result);
  });

  it.each([
    ["getRtTicketDetails", () => service.getRtTicketDetailsService, controller.getRtTicketDetails],
    ["getRtHistory", () => service.getRtHistoryService, controller.getRtHistory],
    ["getRtList", () => service.getRtListService, controller.getRtList],
    ["getRtFilterOptions", () => service.getRtFilterOptionsService, controller.getRtFilterOptions],
  ] as const)("%s passes a service crash to the error handler", async (_name, fn, handler) => {
    const err = new Error("db down");
    vi.mocked(fn()).mockRejectedValue(err);

    const { next, sendResponse } = await call(handler as RequestHandler, { ticketId: TICKET_ID });

    expect(next).toHaveBeenCalledWith(err);
    expect(sendResponse).not.toHaveBeenCalled();
  });
});
