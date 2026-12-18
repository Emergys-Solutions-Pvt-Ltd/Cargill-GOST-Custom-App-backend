import { describe, expect, it, vi } from "vitest";
import { MESSAGES } from "../constants/message.constants.js";
import { mockNext, mockReq, mockRes } from "../test/helpers.js";
import { AppError } from "../utils/AppError.js";
import logger from "../utils/logger.js";
import { errorHandler } from "./errorHandler.js";

const run = (err: unknown) => {
  const { res, status, json } = mockRes();
  errorHandler(err, mockReq(), res, mockNext());
  return { status, json };
};

/** The shape body-parser gives its errors. */
const bodyParserError = (type: string, status: number) =>
  Object.assign(new Error(type), { type, status, expose: true });

describe("errorHandler", () => {
  it("sends an AppError's own status and message", () => {
    const { status, json } = run(new AppError("Ticket not found", 404));

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({ success: false, message: "Ticket not found" });
  });

  it.each([
    ["malformed JSON", "entity.parse.failed", 400, MESSAGES.invalidJson.messageText],
    ["a body over the size limit", "entity.too.large", 413, MESSAGES.payloadTooLarge.messageText],
    ["an unsupported charset", "charset.unsupported", 415, MESSAGES.badRequest.messageText],
  ])("turns %s into a clean 4xx", (_label, type, code, message) => {
    const warn = vi.spyOn(logger, "warn");
    const { status, json } = run(bodyParserError(type, code));

    expect(status).toHaveBeenCalledWith(code);
    expect(json).toHaveBeenCalledWith({ success: false, message });
    expect(warn).toHaveBeenCalled();
  });

  it("treats a body-parser-like error with a 5xx status as an unexpected crash", () => {
    const { status } = run(bodyParserError("stream.not.readable", 500));

    expect(status).toHaveBeenCalledWith(500);
  });

  it("treats a 4xx error that is not marked expose: true as an unexpected crash", () => {
    const { status } = run({ type: "entity.parse.failed", status: 400, expose: false });

    expect(status).toHaveBeenCalledWith(500);
  });

  it("logs an unexpected error and returns a generic 500 without internal details", () => {
    const error = vi.spyOn(logger, "error");
    const crash = new Error('relation "gost.secret_table" does not exist');

    const { status, json } = run(crash);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: MESSAGES.internalServerError.messageText,
    });
    expect(JSON.stringify(json.mock.calls[0])).not.toContain("secret_table");
    expect(error).toHaveBeenCalledWith({ err: crash }, "Unhandled error");
  });

  // null/undefined never reach here: Express treats next(null) as "no error".
  it.each([
    ["a thrown string", "boom"],
    ["a thrown number", 42],
    ["a plain object", { message: "x" }],
  ])("handles %s as a 500", (_label, err) => {
    expect(run(err).status).toHaveBeenCalledWith(500);
  });
});
