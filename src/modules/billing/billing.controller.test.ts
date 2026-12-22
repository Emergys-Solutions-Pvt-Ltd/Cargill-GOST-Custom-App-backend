import type { RequestHandler } from "express";
import { describe, expect, it, vi } from "vitest";
import { MESSAGES } from "../../constants/message.constants.js";
import { flushPromises, mockNext, mockReq, mockRes } from "../../test/helpers.js";

vi.mock("./billing.service.js", () => ({
  fetchBillingHistory: vi.fn(),
  fetchTicketBillingDetails: vi.fn(),
}));

const service = await import("./billing.service.js");
const controller = await import("./billing.controller.js");

const call = async (handler: RequestHandler, body: unknown) => {
  const { res, sendResponse, status, json } = mockRes();
  const next = mockNext();
  handler(mockReq({ body }), res, next);
  await flushPromises();
  return { sendResponse, status, json, next };
};

describe("billing controller", () => {
  it("getTicketBillingDetails passes only ticketId and sends the rows", async () => {
    const rows = [{ Id: "F1" }];
    vi.mocked(service.fetchTicketBillingDetails).mockResolvedValue(rows);

    const { sendResponse } = await call(controller.getTicketBillingDetails, {
      ticketId: "F1",
      extra: "ignored",
    });

    expect(service.fetchTicketBillingDetails).toHaveBeenCalledWith({ ticketId: "F1" });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.billingDetailsFetched, rows);
  });

  it("getTicketBillingDetails returns 200 with an empty array when no ticket matches", async () => {
    vi.mocked(service.fetchTicketBillingDetails).mockResolvedValue([]);

    const { sendResponse, status } = await call(controller.getTicketBillingDetails, {
      ticketId: "missing",
    });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.billingDetailsFetched, []);
    expect(MESSAGES.billingDetailsFetched.statusCode).toBe(200);
    expect(status).not.toHaveBeenCalled();
  });

  it("getBillingHistory passes only ticketHistoryId and sends the rows", async () => {
    const rows = [{ Action: "Changed Status" }];
    vi.mocked(service.fetchBillingHistory).mockResolvedValue(rows);

    const { sendResponse } = await call(controller.getBillingHistory, {
      ticketHistoryId: "F1",
      ticketId: "ignored",
    });

    expect(service.fetchBillingHistory).toHaveBeenCalledWith({ ticketHistoryId: "F1" });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.billingHistoryFetched, rows);
  });

  it("getBillingHistory returns 200 with an empty array when there is no history", async () => {
    vi.mocked(service.fetchBillingHistory).mockResolvedValue([]);

    const { sendResponse } = await call(controller.getBillingHistory, { ticketHistoryId: "x" });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.billingHistoryFetched, []);
    expect(MESSAGES.billingHistoryFetched.statusCode).toBe(200);
  });

  it.each([
    [
      "getTicketBillingDetails",
      () => service.fetchTicketBillingDetails,
      () => controller.getTicketBillingDetails,
    ],
    ["getBillingHistory", () => service.fetchBillingHistory, () => controller.getBillingHistory],
  ] as const)("%s passes a service crash to the error handler", async (_name, fn, handler) => {
    const err = new Error("db down");
    vi.mocked(fn()).mockRejectedValue(err);

    const { next, sendResponse } = await call(handler(), { ticketId: "F1", ticketHistoryId: "F1" });

    expect(next).toHaveBeenCalledWith(err);
    expect(sendResponse).not.toHaveBeenCalled();
  });
});
