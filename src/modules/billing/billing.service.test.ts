import { describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";

vi.mock("./billing.model.js", () => ({
  queryBillingHistory: vi.fn(),
  queryTicketBillingDetails: vi.fn(),
}));

const model = await import("./billing.model.js");
const service = await import("./billing.service.js");

describe("fetchTicketBillingDetails", () => {
  it("returns the billing rows of the ticket", async () => {
    vi.mocked(model.queryTicketBillingDetails).mockResolvedValue(queryResult([{ Id: "F1" }]));

    await expect(service.fetchTicketBillingDetails({ ticketId: "F1" })).resolves.toEqual([
      { Id: "F1" },
    ]);
    expect(model.queryTicketBillingDetails).toHaveBeenCalledWith("F1");
  });

  it("returns an empty array when the ticket does not exist", async () => {
    vi.mocked(model.queryTicketBillingDetails).mockResolvedValue(queryResult([]));

    await expect(service.fetchTicketBillingDetails({ ticketId: "missing" })).resolves.toEqual([]);
  });

  it("propagates a model error", async () => {
    vi.mocked(model.queryTicketBillingDetails).mockRejectedValue(new Error("db down"));

    await expect(service.fetchTicketBillingDetails({ ticketId: "F1" })).rejects.toThrow("db down");
  });
});

describe("fetchBillingHistory", () => {
  it("returns the history rows in the model's order", async () => {
    const rows = [{ Action: "b" }, { Action: "a" }];
    vi.mocked(model.queryBillingHistory).mockResolvedValue(queryResult(rows));

    await expect(service.fetchBillingHistory({ ticketHistoryId: "F1" })).resolves.toEqual(rows);
    expect(model.queryBillingHistory).toHaveBeenCalledWith("F1");
  });

  it("returns an empty array when there is no history", async () => {
    vi.mocked(model.queryBillingHistory).mockResolvedValue(queryResult([]));

    await expect(service.fetchBillingHistory({ ticketHistoryId: "missing" })).resolves.toEqual([]);
  });

  it("propagates a model error", async () => {
    vi.mocked(model.queryBillingHistory).mockRejectedValue(new Error("db down"));

    await expect(service.fetchBillingHistory({ ticketHistoryId: "F1" })).rejects.toThrow("db down");
  });
});
