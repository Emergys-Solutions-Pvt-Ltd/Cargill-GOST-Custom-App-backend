import type { RequestHandler } from "express";
import { describe, expect, it, vi } from "vitest";
import { MESSAGES } from "../../constants/message.constants.js";
import { flushPromises, mockNext, mockReq, mockRes } from "../../test/helpers.js";
import type {
  DailyActionList,
  GetDailyActionListBody,
  TicketDetails,
} from "./daily-action-entries.types.js";

vi.mock("./daily-action-entries.service.js", () => ({
  fetchAttachments: vi.fn(),
  fetchAuthorizationSalesOutstanding: vi.fn(),
  fetchBalanceProducer: vi.fn(),
  fetchBillPendingFreights: vi.fn(),
  fetchHistory: vi.fn(),
  fetchServicesPendingBills: vi.fn(),
  fetchTicketDetails: vi.fn(),
  fetchUnsoldStocks: vi.fn(),
  getDailyActionFilterOptionsService: vi.fn(),
  getDailyActionListService: vi.fn(),
}));

const service = await import("./daily-action-entries.service.js");
const controller = await import("./daily-action-entries.controller.js");

/** Calls a handler with the body and waits for its async work. */
const call = async (handler: RequestHandler, body: unknown) => {
  const { res, sendResponse, status, json } = mockRes();
  const next = mockNext();
  handler(mockReq({ body }), res, next);
  await flushPromises();
  return { sendResponse, status, json, next };
};

const pagination = {
  total: 1,
  page: 1,
  pageSize: 10,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

describe("landing page", () => {
  it("getDailyActionList sends the service result as ticketsFetched", async () => {
    const body: GetDailyActionListBody = {
      page: 1,
      pageSize: 10,
      sort: [],
      team: [],
      status: [],
      subsidiary: [],
      farmerName: "Juan",
    };
    const result: DailyActionList = { tickets: [], pagination };
    vi.mocked(service.getDailyActionListService).mockResolvedValue(result);

    const { sendResponse, next } = await call(controller.getDailyActionList, body);

    expect(service.getDailyActionListService).toHaveBeenCalledWith(body);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.ticketsFetched, result);
    expect(next).not.toHaveBeenCalled();
  });

  it("getDailyActionFilterOptions sends the dropdown lists", async () => {
    const body = { team: ["T"], status: [], subsidiary: [] };
    const result = { team: ["T"], status: ["Open"], subsidiary: [] };
    vi.mocked(service.getDailyActionFilterOptionsService).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getDailyActionFilterOptions, body);

    expect(service.getDailyActionFilterOptionsService).toHaveBeenCalledWith(body);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.filterOptionsFetched, result);
  });
});

describe("getTicketDetails", () => {
  it("sends the ticket and attachments", async () => {
    const result = { ticket: { id: "D1" }, attachments: [] } as unknown as TicketDetails;
    vi.mocked(service.fetchTicketDetails).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getTicketDetails, {
      ticketId: "D1",
      extra: "ignored",
    });

    expect(service.fetchTicketDetails).toHaveBeenCalledWith({ ticketId: "D1" });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.dailyActionTicketDetailsFetched, result);
  });

  it("returns 404 when the ticket does not exist", async () => {
    vi.mocked(service.fetchTicketDetails).mockResolvedValue(null);

    const { sendResponse } = await call(controller.getTicketDetails, { ticketId: "missing" });

    expect(sendResponse).toHaveBeenCalledTimes(1);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.dailyActionTicketNotFound);
    expect(MESSAGES.dailyActionTicketNotFound.statusCode).toBe(404);
  });
});

describe("getAttachments", () => {
  it("sends the attachments", async () => {
    const result = { attachments: [] };
    vi.mocked(service.fetchAttachments).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getAttachments, { ticketId: "D1" });

    expect(service.fetchAttachments).toHaveBeenCalledWith({ ticketId: "D1" });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.dailyActionTicketAttachmentsFetched, result);
  });

  it("returns 404 when the ticket does not exist", async () => {
    vi.mocked(service.fetchAttachments).mockResolvedValue(null);

    const { sendResponse } = await call(controller.getAttachments, { ticketId: "missing" });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.dailyActionTicketNotFound);
  });
});

describe("getHistory", () => {
  it("sends the history", async () => {
    const result = { history: [] };
    vi.mocked(service.fetchHistory).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getHistory, { ticketId: "D1" });

    expect(service.fetchHistory).toHaveBeenCalledWith({ ticketId: "D1" });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.dailyActionTicketHistoryFetched, result);
  });

  it("returns 404 when the ticket does not exist", async () => {
    vi.mocked(service.fetchHistory).mockResolvedValue(null);

    const { sendResponse } = await call(controller.getHistory, { ticketId: "missing" });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.dailyActionTicketNotFound);
  });
});

type SectionFetch = (body: {
  ticketId: string;
  page: number;
  pageSize: number;
}) => Promise<unknown>;

/** Each drill-down section: handler, service function, success message, response key. */
const SECTIONS: [string, RequestHandler, SectionFetch, keyof typeof MESSAGES, string][] = [
  [
    "getAuthorizationSalesOutstanding",
    controller.getAuthorizationSalesOutstanding as RequestHandler,
    service.fetchAuthorizationSalesOutstanding,
    "authorizationSalesOutstandingFetched",
    "authorizationSalesOutstanding",
  ],
  [
    "getBalanceProducer",
    controller.getBalanceProducer as RequestHandler,
    service.fetchBalanceProducer,
    "balanceProducerFetched",
    "balanceProducer",
  ],
  [
    "getServicesPendingBills",
    controller.getServicesPendingBills as RequestHandler,
    service.fetchServicesPendingBills,
    "servicesPendingBillsFetched",
    "servicesPendingBills",
  ],
  [
    "getBillPendingFreights",
    controller.getBillPendingFreights as RequestHandler,
    service.fetchBillPendingFreights,
    "billPendingFreightsFetched",
    "billPendingFreights",
  ],
  [
    "getUnsoldStocks",
    controller.getUnsoldStocks as RequestHandler,
    service.fetchUnsoldStocks,
    "unsoldStocksFetched",
    "unsoldStocks",
  ],
];

describe.each(SECTIONS)("%s", (_name, handler, fetch, message, key) => {
  it("passes only ticketId, page and pageSize and sends the page", async () => {
    const result = { [key]: [{ id: "R1" }], pagination };
    vi.mocked(fetch).mockResolvedValue(result);

    const { sendResponse } = await call(handler, {
      ticketId: "D1",
      page: 2,
      pageSize: 5,
      extra: "ignored",
    });

    expect(fetch).toHaveBeenCalledWith({ ticketId: "D1", page: 2, pageSize: 5 });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES[message], result);
  });

  it("returns 404 when the ticket does not exist", async () => {
    vi.mocked(fetch).mockResolvedValue(null);

    const { sendResponse } = await call(handler, { ticketId: "missing", page: 1, pageSize: 10 });

    expect(sendResponse).toHaveBeenCalledTimes(1);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.dailyActionTicketNotFound);
  });
});

describe("errors", () => {
  /** Every handler with the service function it calls. */
  const HANDLERS: [string, RequestHandler, () => unknown][] = [
    [
      "getDailyActionList",
      controller.getDailyActionList as RequestHandler,
      () => vi.mocked(service.getDailyActionListService),
    ],
    [
      "getDailyActionFilterOptions",
      controller.getDailyActionFilterOptions as RequestHandler,
      () => vi.mocked(service.getDailyActionFilterOptionsService),
    ],
    [
      "getTicketDetails",
      controller.getTicketDetails as RequestHandler,
      () => vi.mocked(service.fetchTicketDetails),
    ],
    [
      "getAttachments",
      controller.getAttachments as RequestHandler,
      () => vi.mocked(service.fetchAttachments),
    ],
    ["getHistory", controller.getHistory as RequestHandler, () => vi.mocked(service.fetchHistory)],
    ...SECTIONS.map(([name, handler, fetch]): [string, RequestHandler, () => unknown] => [
      name,
      handler,
      () => vi.mocked(fetch),
    ]),
  ];

  it.each(HANDLERS)("%s passes a service crash to the error handler", async (_n, handler, fn) => {
    const err = new Error("db down");
    (fn() as ReturnType<typeof vi.fn>).mockRejectedValue(err);

    const { next, sendResponse, status, json } = await call(handler, { ticketId: "D1" });

    expect(next).toHaveBeenCalledWith(err);
    expect(sendResponse).not.toHaveBeenCalled();
    expect(status).not.toHaveBeenCalled();
    expect(json).not.toHaveBeenCalled();
  });
});
