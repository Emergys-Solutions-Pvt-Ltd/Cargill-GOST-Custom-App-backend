import type { RequestHandler } from "express";
import { describe, expect, it, vi } from "vitest";
import { MESSAGES } from "../../constants/message.constants.js";
import { flushPromises, mockNext, mockReq, mockRes } from "../../test/helpers.js";
import type {
  CountryDetailsList,
  GetPaymentTicketsBody,
  PaymentTicketDetails,
  PaymentTicketFilterOptions,
  PaymentTicketHistoryRow,
  PaymentTicketList,
  PaymentTicketRow,
  PendingPaymentDetailRow,
} from "./payment-ticket.types.js";

vi.mock("./payment-ticket.service.js", () => ({
  fetchCountryDetails: vi.fn(),
  fetchHistoryDetails: vi.fn(),
  fetchPaymentTicketDetails: vi.fn(),
  fetchPendingPaymentDetails: vi.fn(),
  getPaymentTicketFilterOptionsService: vi.fn(),
  getPaymentTicketsService: vi.fn(),
}));

const service = await import("./payment-ticket.service.js");
const controller = await import("./payment-ticket.controller.js");

const call = async (handler: RequestHandler, body: unknown) => {
  const { res, sendResponse, status, json } = mockRes();
  const next = mockNext();
  handler(mockReq({ body }), res, next);
  await flushPromises();
  return { sendResponse, status, json, next };
};

const pagination = {
  total: 0,
  page: 1,
  pageSize: 10,
  totalPages: 0,
  hasNextPage: false,
  hasPrevPage: false,
};

describe("payment ticket controller", () => {
  it("getPaymentTickets sends the service result as ticketsFetched", async () => {
    const body: GetPaymentTicketsBody = {
      page: 1,
      pageSize: 10,
      sort: [],
      team: [],
      status: [],
      client: [],
    };
    const result: PaymentTicketList = { tickets: [], pagination };
    vi.mocked(service.getPaymentTicketsService).mockResolvedValue(result);

    const { sendResponse, next } = await call(controller.getPaymentTickets, body);

    expect(service.getPaymentTicketsService).toHaveBeenCalledWith(body);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.ticketsFetched, result);
    expect(next).not.toHaveBeenCalled();
  });

  it("getPaymentTicketFilterOptions sends the dropdown lists", async () => {
    const body = { team: ["T"], status: [], client: [] };
    const result: PaymentTicketFilterOptions = { team: ["T"], status: ["S"], client: ["C"] };
    vi.mocked(service.getPaymentTicketFilterOptionsService).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getPaymentTicketFilterOptions, body);

    expect(service.getPaymentTicketFilterOptionsService).toHaveBeenCalledWith(body);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.filterOptionsFetched, result);
  });

  it("getPaymentTicketDetails sends the ticket and its attachments", async () => {
    const result: PaymentTicketDetails = {
      ticketDetails: { id: "PT1" } as PaymentTicketRow,
      attachments: [],
    };
    vi.mocked(service.fetchPaymentTicketDetails).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getPaymentTicketDetails, {
      ticketId: "PT1",
      extra: "ignored",
    });

    expect(service.fetchPaymentTicketDetails).toHaveBeenCalledWith({ ticketId: "PT1" });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.paymentTicketDetailsFetched, result);
  });

  it("getPaymentTicketDetails answers notFound (404) when the ticket does not exist", async () => {
    vi.mocked(service.fetchPaymentTicketDetails).mockResolvedValue(null);

    const { sendResponse } = await call(controller.getPaymentTicketDetails, {
      ticketId: "missing",
    });

    expect(sendResponse).toHaveBeenCalledTimes(1);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.notFound);
    expect(MESSAGES.notFound.statusCode).toBe(404);
  });

  it("getCountryDetails passes ticketId, page and pageSize only", async () => {
    const result: CountryDetailsList = { countryDetails: [], pagination };
    vi.mocked(service.fetchCountryDetails).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getCountryDetails, {
      ticketId: "PT1",
      page: 2,
      pageSize: 5,
      extra: true,
    });

    expect(service.fetchCountryDetails).toHaveBeenCalledWith({
      ticketId: "PT1",
      page: 2,
      pageSize: 5,
    });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.countryDetailsFetched, result);
  });

  it("getCountryDetails returns 200 with an empty list when the ticket has no lines", async () => {
    const result: CountryDetailsList = { countryDetails: [], pagination };
    vi.mocked(service.fetchCountryDetails).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getCountryDetails, {
      ticketId: "missing",
      page: 1,
      pageSize: 10,
    });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.countryDetailsFetched, result);
  });

  it("getHistoryDetails sends the history rows", async () => {
    const rows: PaymentTicketHistoryRow[] = [
      { "Created Date": "2026-11-10", "Created By": "u1", Action: "Created" },
    ];
    vi.mocked(service.fetchHistoryDetails).mockResolvedValue(rows);

    const { sendResponse } = await call(controller.getHistoryDetails, { ticketId: "PT1" });

    expect(service.fetchHistoryDetails).toHaveBeenCalledWith({ ticketId: "PT1" });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.historyDetailsFetched, rows);
  });

  it("getHistoryDetails returns 200 with an empty array when there is no history", async () => {
    vi.mocked(service.fetchHistoryDetails).mockResolvedValue([]);

    const { sendResponse } = await call(controller.getHistoryDetails, { ticketId: "missing" });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.historyDetailsFetched, []);
  });

  it("getPendingPaymentDetails sends the pending-payment row", async () => {
    const row = { id: "PP1" } as PendingPaymentDetailRow;
    vi.mocked(service.fetchPendingPaymentDetails).mockResolvedValue(row);

    const { sendResponse } = await call(controller.getPendingPaymentDetails, { ticketId: "PT1" });

    expect(service.fetchPendingPaymentDetails).toHaveBeenCalledWith({ ticketId: "PT1" });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.pendingPaymentDetailsFetched, row);
  });

  it("getPendingPaymentDetails answers notFound (404) when nothing matches", async () => {
    vi.mocked(service.fetchPendingPaymentDetails).mockResolvedValue(null);

    const { sendResponse } = await call(controller.getPendingPaymentDetails, {
      ticketId: "missing",
    });

    expect(sendResponse).toHaveBeenCalledTimes(1);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.notFound);
  });

  it.each([
    ["getPaymentTickets", controller.getPaymentTickets, service.getPaymentTicketsService],
    [
      "getPaymentTicketFilterOptions",
      controller.getPaymentTicketFilterOptions,
      service.getPaymentTicketFilterOptionsService,
    ],
    [
      "getPaymentTicketDetails",
      controller.getPaymentTicketDetails,
      service.fetchPaymentTicketDetails,
    ],
    ["getCountryDetails", controller.getCountryDetails, service.fetchCountryDetails],
    ["getHistoryDetails", controller.getHistoryDetails, service.fetchHistoryDetails],
    [
      "getPendingPaymentDetails",
      controller.getPendingPaymentDetails,
      service.fetchPendingPaymentDetails,
    ],
  ] as const)("%s passes a service error to next() and sends nothing", async (_n, h, fn) => {
    const error = new Error("db down");
    vi.mocked(fn).mockRejectedValue(error);

    const { sendResponse, status, json, next } = await call(h as RequestHandler, {
      ticketId: "PT1",
      page: 1,
      pageSize: 10,
    });

    expect(next).toHaveBeenCalledWith(error);
    expect(sendResponse).not.toHaveBeenCalled();
    expect(status).not.toHaveBeenCalled();
    expect(json).not.toHaveBeenCalled();
  });
});
