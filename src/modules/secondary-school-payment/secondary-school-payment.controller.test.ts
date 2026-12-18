import type { RequestHandler } from "express";
import { describe, expect, it, vi } from "vitest";
import { MESSAGES } from "../../constants/message.constants.js";
import { flushPromises, mockNext, mockReq, mockRes } from "../../test/helpers.js";
import type {
  GetSecTicketsBody,
  SecTicketFilterOptions,
  SecTicketList,
  SspElevatorDetails,
  SspTicketDetails,
} from "./secondary-school-payment.types.js";

vi.mock("./secondary-school-payment.service.js", () => ({
  fetchSecondaryElevatorDetails: vi.fn(),
  fetchSecondaryTicketDetails: vi.fn(),
  fetchSecondaryTicketHistory: vi.fn(),
  getSecTicketFilterOptionsService: vi.fn(),
  getSecTicketsService: vi.fn(),
}));

const service = await import("./secondary-school-payment.service.js");
const controller = await import("./secondary-school-payment.controller.js");

const call = async (handler: RequestHandler, body: unknown) => {
  const { res, sendResponse } = mockRes();
  const next = mockNext();
  handler(mockReq({ body }), res, next);
  await flushPromises();
  return { sendResponse, next };
};

const pagination = {
  total: 0,
  page: 1,
  pageSize: 10,
  totalPages: 0,
  hasNextPage: false,
  hasPrevPage: false,
};

describe("Secondary School Payment controller", () => {
  it("getSecTickets sends the service result as ticketsFetched", async () => {
    const body: GetSecTicketsBody = {
      page: 1,
      pageSize: 10,
      sort: [],
      team: [],
      status: [],
      beneficiary: [],
    };
    const result: SecTicketList = { tickets: [], pagination };
    vi.mocked(service.getSecTicketsService).mockResolvedValue(result);

    const { sendResponse, next } = await call(controller.getSecTickets, body);

    expect(service.getSecTicketsService).toHaveBeenCalledWith(body);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.ticketsFetched, result);
    expect(next).not.toHaveBeenCalled();
  });

  it("getSecTicketFilterOptions sends the dropdown lists", async () => {
    const body = { team: ["T"], status: [], beneficiary: [] };
    const result: SecTicketFilterOptions = { team: ["T"], status: ["S"], beneficiary: [] };
    vi.mocked(service.getSecTicketFilterOptionsService).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getSecTicketFilterOptions, body);

    expect(service.getSecTicketFilterOptionsService).toHaveBeenCalledWith(body);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.filterOptionsFetched, result);
  });

  it("getSecondaryTicketDetails sends the ticket and attachments", async () => {
    const result: SspTicketDetails = { ticket: { ticketId: "S1" }, attachments: [] };
    vi.mocked(service.fetchSecondaryTicketDetails).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getSecondaryTicketDetails, {
      ticketId: "S1",
    });

    expect(service.fetchSecondaryTicketDetails).toHaveBeenCalledWith({ ticketId: "S1" });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.ticketDetailsFetched, result);
  });

  it("getSecondaryTicketDetails returns 404 notFound when the ticket does not exist", async () => {
    vi.mocked(service.fetchSecondaryTicketDetails).mockResolvedValue(null);

    const { sendResponse } = await call(controller.getSecondaryTicketDetails, {
      ticketId: "missing",
    });

    expect(sendResponse).toHaveBeenCalledTimes(1);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.notFound);
    expect(MESSAGES.notFound.statusCode).toBe(404);
  });

  it("getSecondaryElevatorDetails passes ticketId, page and pageSize only", async () => {
    const result: SspElevatorDetails = { rows: [], pagination };
    vi.mocked(service.fetchSecondaryElevatorDetails).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getSecondaryElevatorDetails, {
      ticketId: "S1",
      page: 2,
      pageSize: 5,
      extra: "ignored",
    });

    expect(service.fetchSecondaryElevatorDetails).toHaveBeenCalledWith({
      ticketId: "S1",
      page: 2,
      pageSize: 5,
    });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.elevatorDetailsFetched, result);
  });

  it("getSecondaryElevatorDetails returns 200 with empty rows when there are none", async () => {
    const result: SspElevatorDetails = { rows: [], pagination };
    vi.mocked(service.fetchSecondaryElevatorDetails).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getSecondaryElevatorDetails, {
      ticketId: "missing",
      page: 1,
      pageSize: 10,
    });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.elevatorDetailsFetched, result);
  });

  it("getSecondaryTicketHistory sends the history rows", async () => {
    const rows = [{ historyId: "H1" }];
    vi.mocked(service.fetchSecondaryTicketHistory).mockResolvedValue(rows);

    const { sendResponse } = await call(controller.getSecondaryTicketHistory, {
      ticketId: "S1",
    });

    expect(service.fetchSecondaryTicketHistory).toHaveBeenCalledWith({ ticketId: "S1" });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.ticketHistoryFetched, rows);
  });

  it("getSecondaryTicketHistory returns 200 with an empty array when there is no history", async () => {
    vi.mocked(service.fetchSecondaryTicketHistory).mockResolvedValue([]);

    const { sendResponse } = await call(controller.getSecondaryTicketHistory, {
      ticketId: "missing",
    });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.ticketHistoryFetched, []);
  });

  it.each([
    ["getSecTickets", () => vi.mocked(service.getSecTicketsService), controller.getSecTickets],
    [
      "getSecTicketFilterOptions",
      () => vi.mocked(service.getSecTicketFilterOptionsService),
      controller.getSecTicketFilterOptions,
    ],
    [
      "getSecondaryTicketDetails",
      () => vi.mocked(service.fetchSecondaryTicketDetails),
      controller.getSecondaryTicketDetails,
    ],
    [
      "getSecondaryElevatorDetails",
      () => vi.mocked(service.fetchSecondaryElevatorDetails),
      controller.getSecondaryElevatorDetails,
    ],
    [
      "getSecondaryTicketHistory",
      () => vi.mocked(service.fetchSecondaryTicketHistory),
      controller.getSecondaryTicketHistory,
    ],
  ] as const)("%s passes a service crash to the error handler", async (_name, fn, handler) => {
    const err = new Error("db down");
    fn().mockRejectedValue(err);

    const { next, sendResponse } = await call(handler as RequestHandler, { ticketId: "S1" });

    expect(next).toHaveBeenCalledWith(err);
    expect(sendResponse).not.toHaveBeenCalled();
  });
});
