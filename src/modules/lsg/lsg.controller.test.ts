import type { RequestHandler } from "express";
import { describe, expect, it, vi } from "vitest";
import { MESSAGES } from "../../constants/message.constants.js";
import { flushPromises, mockNext, mockReq, mockRes } from "../../test/helpers.js";

vi.mock("./lsg.service.js", () => ({
  fetchLsgDetail: vi.fn(),
  fetchLsgFarmerBankAccounts: vi.fn(),
  fetchLsgHistory: vi.fn(),
  fetchLsgStockpiling: vi.fn(),
  getLsgFilterOptionsService: vi.fn(),
  getLsgListService: vi.fn(),
}));

const service = await import("./lsg.service.js");
const controller = await import("./lsg.controller.js");

const call = async (handler: RequestHandler, body: unknown) => {
  const { res, sendResponse } = mockRes();
  const next = mockNext();
  handler(mockReq({ body }), res, next);
  await flushPromises();
  return { sendResponse, next };
};

describe("LSG controller", () => {
  it("getLsgList sends the service result as ticketsFetched", async () => {
    const body = { page: 1, pageSize: 10, sort: [], team: [], status: [], client: [] };
    const result = { tickets: [], pagination: {} } as never;
    vi.mocked(service.getLsgListService).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getLsgList, body);

    expect(service.getLsgListService).toHaveBeenCalledWith(body);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.ticketsFetched, result);
  });

  it("getLsgFilterOptions sends the dropdown lists", async () => {
    const result = { team: [], status: [], client: [] };
    vi.mocked(service.getLsgFilterOptionsService).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getLsgFilterOptions, {});

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.filterOptionsFetched, result);
  });

  it("getLsgDetail returns 200 with an empty array when no LSG matches", async () => {
    vi.mocked(service.fetchLsgDetail).mockResolvedValue([]);

    const { sendResponse } = await call(controller.getLsgDetail, { ticketId: "missing" });

    expect(service.fetchLsgDetail).toHaveBeenCalledWith({ ticketId: "missing" });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.lsgDetailsFetched, []);
  });

  it("getLsgHistory sends the history rows", async () => {
    vi.mocked(service.fetchLsgHistory).mockResolvedValue([]);

    const { sendResponse } = await call(controller.getLsgHistory, { ticketId: "L1" });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.lsgHistoryFetched, []);
  });

  it("getLsgStockpiling passes ticketId, page and pageSize", async () => {
    const result = { stockpiling: [], pagination: {} } as never;
    vi.mocked(service.fetchLsgStockpiling).mockResolvedValue(result);

    const { sendResponse } = await call(controller.getLsgStockpiling, {
      ticketId: "L1",
      page: 2,
      pageSize: 5,
    });

    expect(service.fetchLsgStockpiling).toHaveBeenCalledWith({
      ticketId: "L1",
      page: 2,
      pageSize: 5,
    });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.lsgStockpilingFetched, result);
  });

  it("getLsgFarmerBankAccounts sends the accounts", async () => {
    const accounts = { "Bank Account 1": "123" } as never;
    vi.mocked(service.fetchLsgFarmerBankAccounts).mockResolvedValue(accounts);

    const { sendResponse } = await call(controller.getLsgFarmerBankAccounts, { FarmerId: "L1" });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.lsgFarmerBankAccountsFetched, accounts);
  });

  it("getLsgFarmerBankAccounts returns 404 when the LSG does not exist", async () => {
    vi.mocked(service.fetchLsgFarmerBankAccounts).mockResolvedValue(null);

    const { sendResponse } = await call(controller.getLsgFarmerBankAccounts, {
      FarmerId: "missing",
    });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.lsgNotFound);
    expect(MESSAGES.lsgNotFound.statusCode).toBe(404);
  });

  it("passes a service crash to the error handler", async () => {
    const err = new Error("db down");
    vi.mocked(service.getLsgListService).mockRejectedValue(err);

    const { next, sendResponse } = await call(controller.getLsgList, {});

    expect(next).toHaveBeenCalledWith(err);
    expect(sendResponse).not.toHaveBeenCalled();
  });
});
