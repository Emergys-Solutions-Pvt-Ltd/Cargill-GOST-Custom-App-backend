import type { RequestHandler } from "express";
import { describe, expect, it, vi } from "vitest";
import { MESSAGES } from "../../constants/message.constants.js";
import { flushPromises, mockNext, mockReq, mockRes } from "../../test/helpers.js";
import type {
  AdjustmentList,
  AdjustmentTicketDetails,
  BankAccountDetail,
  CountryDetailsPage,
  GetAdjustmentListBody,
} from "./adjustment.types.js";

vi.mock("./adjustment.service.js", () => ({
  getAdjustmentFilterOptionsService: vi.fn(),
  getAdjustmentListService: vi.fn(),
  getBankAccountDetailsService: vi.fn(),
  getCountryDetailsService: vi.fn(),
  getHistoryService: vi.fn(),
  getTicketDetailsService: vi.fn(),
}));

const service = await import("./adjustment.service.js");
const controller = await import("./adjustment.controller.js");

const call = async (handler: RequestHandler, body: unknown) => {
  const { res, sendResponse } = mockRes();
  const next = mockNext();
  handler(mockReq({ body }), res, next);
  await flushPromises();
  return { sendResponse, next };
};

describe("Adjustment controller", () => {
  it("getTicketDetails sends both sections as ticketDetailsFetched", async () => {
    const result = {
      ticketDetails: { ticketId: "A1" } as AdjustmentTicketDetails,
      attachmentDetails: [],
    };
    vi.mocked(service.getTicketDetailsService).mockResolvedValue(result);

    const { sendResponse, next } = await call(controller.getTicketDetails, { ticketId: "A1" });

    expect(service.getTicketDetailsService).toHaveBeenCalledWith("A1");
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.ticketDetailsFetched, result);
    expect(next).not.toHaveBeenCalled();
  });

  it("getTicketDetails maps NOT_FOUND to adjustmentNotFound (404, no data)", async () => {
    vi.mocked(service.getTicketDetailsService).mockResolvedValue({ error: "NOT_FOUND" });

    const { sendResponse } = await call(controller.getTicketDetails, { ticketId: "missing" });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.adjustmentNotFound);
    expect(MESSAGES.adjustmentNotFound.statusCode).toBe(404);
  });

  it("getCountryDetails passes only ticketId, page and pageSize", async () => {
    const result: CountryDetailsPage = {
      countryDetails: [],
      pagination: { page: 2, pageSize: 5, totalItems: 0, totalPages: 0 },
    };
    vi.mocked(service.getCountryDetailsService).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getCountryDetails, {
      ticketId: "A1",
      page: 2,
      pageSize: 5,
      extra: "ignored",
    });

    expect(service.getCountryDetailsService).toHaveBeenCalledWith({
      ticketId: "A1",
      page: 2,
      pageSize: 5,
    });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.countryDetailsFetched, result);
  });

  it("getBankAccountDetails sends the accounts as bankAccountDetailsFetched", async () => {
    const result = { bankAccountDetails: { "Bank Account 1": "123" } as BankAccountDetail };
    vi.mocked(service.getBankAccountDetailsService).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getBankAccountDetails, { ticketId: "A1" });

    expect(service.getBankAccountDetailsService).toHaveBeenCalledWith("A1");
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.bankAccountDetailsFetched, result);
  });

  it("getBankAccountDetails maps NOT_FOUND to adjustmentNotFound", async () => {
    vi.mocked(service.getBankAccountDetailsService).mockResolvedValue({ error: "NOT_FOUND" });

    const { sendResponse } = await call(controller.getBankAccountDetails, { ticketId: "missing" });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.adjustmentNotFound);
  });

  it("getHistory sends the history, 200 even when empty", async () => {
    vi.mocked(service.getHistoryService).mockResolvedValue({ history: [] });

    const { sendResponse } = await call(controller.getHistory, { ticketId: "missing" });

    expect(service.getHistoryService).toHaveBeenCalledWith("missing");
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.historyFetched, { history: [] });
  });

  it("getAdjustmentList sends the service result as ticketsFetched", async () => {
    const body: GetAdjustmentListBody = {
      page: 1,
      pageSize: 10,
      sort: [],
      team: [],
      status: [],
      client: [],
      adjustmentConcept: [],
    };
    const result: AdjustmentList = {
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
    vi.mocked(service.getAdjustmentListService).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getAdjustmentList, body);

    expect(service.getAdjustmentListService).toHaveBeenCalledWith(body);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.ticketsFetched, result);
  });

  it("getAdjustmentFilterOptions sends the dropdown lists", async () => {
    const body = { team: [], status: ["Open"], client: [], adjustmentConcept: [] };
    const result = { team: ["T"], status: ["Open"], client: [], adjustmentConcept: [] };
    vi.mocked(service.getAdjustmentFilterOptionsService).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getAdjustmentFilterOptions, body);

    expect(service.getAdjustmentFilterOptionsService).toHaveBeenCalledWith(body);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.filterOptionsFetched, result);
  });

  it.each([
    ["getTicketDetails", controller.getTicketDetails, service.getTicketDetailsService],
    ["getCountryDetails", controller.getCountryDetails, service.getCountryDetailsService],
    [
      "getBankAccountDetails",
      controller.getBankAccountDetails,
      service.getBankAccountDetailsService,
    ],
    ["getHistory", controller.getHistory, service.getHistoryService],
    ["getAdjustmentList", controller.getAdjustmentList, service.getAdjustmentListService],
    [
      "getAdjustmentFilterOptions",
      controller.getAdjustmentFilterOptions,
      service.getAdjustmentFilterOptionsService,
    ],
  ])("%s passes a service crash to the error handler", async (_name, handler, serviceFn) => {
    const err = new Error("db down");
    vi.mocked(serviceFn).mockRejectedValue(err);

    const { next, sendResponse } = await call(handler as RequestHandler, { ticketId: "A1" });

    expect(next).toHaveBeenCalledWith(err);
    expect(sendResponse).not.toHaveBeenCalled();
  });
});
