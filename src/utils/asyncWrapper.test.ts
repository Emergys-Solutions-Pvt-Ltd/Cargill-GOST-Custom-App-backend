import { describe, expect, it, vi } from "vitest";
import { flushPromises, mockNext, mockReq, mockRes } from "../test/helpers.js";
import asyncWrapper from "./asyncWrapper.js";

describe("asyncWrapper", () => {
  it("runs the handler with req, res and next", async () => {
    const fn = vi.fn(async () => "ok");
    const req = mockReq();
    const { res } = mockRes();
    const next = mockNext();

    asyncWrapper(fn)(req, res, next);
    await flushPromises();

    expect(fn).toHaveBeenCalledWith(req, res, next);
    expect(next).not.toHaveBeenCalled();
  });

  it("passes a rejected promise to next(err)", async () => {
    const error = new Error("db down");
    const next = mockNext();

    asyncWrapper(async () => {
      throw error;
    })(mockReq(), mockRes().res, next);
    await flushPromises();

    expect(next).toHaveBeenCalledWith(error);
  });

  it("accepts a synchronous handler that returns a value", async () => {
    const next = mockNext();

    asyncWrapper(() => 42)(mockReq(), mockRes().res, next);
    await flushPromises();

    expect(next).not.toHaveBeenCalled();
  });

  it("does not swallow a handler that calls next() itself", async () => {
    const next = mockNext();

    asyncWrapper(async (_req, _res, n) => n())(mockReq(), mockRes().res, next);
    await flushPromises();

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
  });
});
