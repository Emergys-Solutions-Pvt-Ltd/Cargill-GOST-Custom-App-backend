import type { Response } from "express";
import { describe, expect, it } from "vitest";
import { MESSAGES } from "../constants/message.constants.js";
import { mockNext, mockReq, mockRes } from "../test/helpers.js";
import { responseHelper } from "./responseHelper.js";

/** A response with responseHelper applied (sendResponse is the real one). */
const setup = () => {
  const { res, status, json } = mockRes();
  const next = mockNext();
  responseHelper(mockReq(), res, next);
  return { res: res as Response, status, json, next };
};

describe("responseHelper", () => {
  it("adds res.sendResponse and calls next", () => {
    const { res, next } = setup();

    expect(typeof res.sendResponse).toBe("function");
    expect(next).toHaveBeenCalledWith();
  });

  it("sends { success, message, data } with the message's status code", () => {
    const { res, status, json } = setup();

    res.sendResponse(MESSAGES.usersFetched, { users: [] });

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({
      success: true,
      message: MESSAGES.usersFetched.messageText,
      data: { users: [] },
    });
  });

  it("leaves data out when none is given", () => {
    const { res, status, json } = setup();

    res.sendResponse(MESSAGES.userNotFound);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: MESSAGES.userNotFound.messageText,
    });
  });

  it.each([
    ["an empty array", []],
    ["zero", 0],
    ["false", false],
    ["an empty string", ""],
  ])("keeps falsy data such as %s", (_label, data) => {
    const { res, json } = setup();

    res.sendResponse(MESSAGES.lsgDetailsFetched, data);

    expect(json).toHaveBeenCalledWith(expect.objectContaining({ data }));
  });
});
