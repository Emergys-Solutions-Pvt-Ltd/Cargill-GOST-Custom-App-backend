import type { RequestHandler } from "express";
import { describe, expect, it, vi } from "vitest";
import { MESSAGES } from "../../constants/message.constants.js";
import { flushPromises, mockNext, mockReq, mockRes } from "../../test/helpers.js";
import type {
  AfPaymentBankAccountDetailsResponse,
  AfPaymentList,
  AfPaymentStockpilingDetailsPage,
  AfPaymentTicketPage,
  GetAfPaymentListBody,
} from "./af-payment.types.js";

vi.mock("./af-payment.service.js", () => ({
  getAfPaymentBankAccountDetailsService: vi.fn(),
  getAfPaymentFilterOptionsService: vi.fn(),
  getAfPaymentHistoryService: vi.fn(),
  getAfPaymentListService: vi.fn(),
  getAfPaymentStockpilingDetailsService: vi.fn(),
  getAfPaymentTicketDetailsService: vi.fn(),
}));

const service = await import("./af-payment.service.js");
const controller = await import("./af-payment.controller.js");

const TICKET = "a0B5g00000AbCdE";

const call = async (handler: RequestHandler, body: unknown) => {
  const { res, sendResponse } = mockRes();
  const next = mockNext();
  handler(mockReq({ body }), res, next);
  await flushPromises();
  return { sendResponse, next };
};

describe("AF payment controller — landing page", () => {
  it("getAfPaymentList sends the service result as ticketsFetched", async () => {
    const body: GetAfPaymentListBody = {
      page: 1,
      pageSize: 10,
      sort: [],
      team: [],
      status: [],
      client: [],
    };
    const result: AfPaymentList = {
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
    vi.mocked(service.getAfPaymentListService).mockResolvedValue(result);

    const { sendResponse, next } = await call(controller.getAfPaymentList, body);

    expect(service.getAfPaymentListService).toHaveBeenCalledWith(body);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.ticketsFetched, result);
    expect(next).not.toHaveBeenCalled();
  });

  it("getAfPaymentFilterOptions sends the dropdown lists", async () => {
    const body = { team: [], status: ["Open"], client: [] };
    const result = { team: ["T"], status: ["Open"], client: [] };
    vi.mocked(service.getAfPaymentFilterOptionsService).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getAfPaymentFilterOptions, body);

    expect(service.getAfPaymentFilterOptionsService).toHaveBeenCalledWith(body);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.filterOptionsFetched, result);
  });
});

describe("AF payment controller — ticket page", () => {
  it("getAfPaymentTicketDetails sends the ticket page as ticketDetailsFetched", async () => {
    const result = {
      ticketDetails: { ticketId: TICKET },
      attachmentDetails: [],
    } as unknown as AfPaymentTicketPage;
    vi.mocked(service.getAfPaymentTicketDetailsService).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getAfPaymentTicketDetails, {
      ticketId: TICKET,
    });

    expect(service.getAfPaymentTicketDetailsService).toHaveBeenCalledWith(TICKET);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.ticketDetailsFetched, result);
  });

  it("getAfPaymentTicketDetails returns 404 when the ticket does not exist", async () => {
    vi.mocked(service.getAfPaymentTicketDetailsService).mockResolvedValue({ error: "NOT_FOUND" });

    const { sendResponse } = await call(controller.getAfPaymentTicketDetails, {
      ticketId: TICKET,
    });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.afPaymentNotFound);
    expect(MESSAGES.afPaymentNotFound.statusCode).toBe(404);
  });

  it("getAfPaymentStockpilingDetails passes only ticketId, page and pageSize", async () => {
    const result: AfPaymentStockpilingDetailsPage = {
      stockpilingDetails: [],
      pagination: { page: 2, pageSize: 5, totalItems: 0, totalPages: 0 },
    };
    vi.mocked(service.getAfPaymentStockpilingDetailsService).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getAfPaymentStockpilingDetails, {
      ticketId: TICKET,
      page: 2,
      pageSize: 5,
      extra: "ignored",
    });

    expect(service.getAfPaymentStockpilingDetailsService).toHaveBeenCalledWith({
      ticketId: TICKET,
      page: 2,
      pageSize: 5,
    });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.stockpilingDetailsFetched, result);
  });

  it("getAfPaymentBankAccountDetails sends the accounts as bankAccountDetailsFetched", async () => {
    const result = {
      bankAccountDetails: { "Bank Account 1": "123" },
    } as unknown as AfPaymentBankAccountDetailsResponse;
    vi.mocked(service.getAfPaymentBankAccountDetailsService).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getAfPaymentBankAccountDetails, {
      ticketId: TICKET,
    });

    expect(service.getAfPaymentBankAccountDetailsService).toHaveBeenCalledWith(TICKET);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.bankAccountDetailsFetched, result);
  });

  it("getAfPaymentBankAccountDetails returns 404 when the ticket does not exist", async () => {
    vi.mocked(service.getAfPaymentBankAccountDetailsService).mockResolvedValue({
      error: "NOT_FOUND",
    });

    const { sendResponse } = await call(controller.getAfPaymentBankAccountDetails, {
      ticketId: TICKET,
    });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.afPaymentNotFound);
  });

  it("getAfPaymentHistory sends the history (200 with an empty list when none)", async () => {
    vi.mocked(service.getAfPaymentHistoryService).mockResolvedValue({ history: [] });

    const { sendResponse } = await call(controller.getAfPaymentHistory, { ticketId: TICKET });

    expect(service.getAfPaymentHistoryService).toHaveBeenCalledWith(TICKET);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.historyFetched, { history: [] });
  });
});

describe("AF payment controller — errors", () => {
  it.each([
    ["getAfPaymentList", () => service.getAfPaymentListService, controller.getAfPaymentList],
    [
      "getAfPaymentFilterOptions",
      () => service.getAfPaymentFilterOptionsService,
      controller.getAfPaymentFilterOptions,
    ],
    [
      "getAfPaymentTicketDetails",
      () => service.getAfPaymentTicketDetailsService,
      controller.getAfPaymentTicketDetails,
    ],
    [
      "getAfPaymentStockpilingDetails",
      () => service.getAfPaymentStockpilingDetailsService,
      controller.getAfPaymentStockpilingDetails,
    ],
    [
      "getAfPaymentBankAccountDetails",
      () => service.getAfPaymentBankAccountDetailsService,
      controller.getAfPaymentBankAccountDetails,
    ],
    [
      "getAfPaymentHistory",
      () => service.getAfPaymentHistoryService,
      controller.getAfPaymentHistory,
    ],
  ] as const)(
    "%s passes a service crash to the error handler",
    async (_name, serviceFn, handler) => {
      const err = new Error("db down");
      vi.mocked(serviceFn()).mockRejectedValue(err);

      const { next, sendResponse } = await call(handler as RequestHandler, {
        ticketId: TICKET,
      });

      expect(next).toHaveBeenCalledWith(err);
      expect(sendResponse).not.toHaveBeenCalled();
    },
  );
});
