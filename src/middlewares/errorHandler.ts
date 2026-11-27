import type { ErrorRequestHandler } from "express";
import { MESSAGES } from "../constants/message.constants.js";
import { isAppError } from "../utils/AppError.js";
import logger from "../utils/logger.js";

/** Global error handler — must be registered last. Express needs the 4-arg signature. */
export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  // Operational error (thrown via AppError) — safe to expose message to client
  if (isAppError(err)) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
    return;
  }

  // Client error raised by express.json() / body-parser (malformed JSON, body too large,
  // bad encoding, ...). These carry `type`, a 4xx `status` and `expose: true`.
  const httpErr = err as { type?: unknown; status?: unknown; expose?: unknown };
  if (
    typeof httpErr.type === "string" &&
    typeof httpErr.status === "number" &&
    httpErr.status >= 400 &&
    httpErr.status < 500 &&
    httpErr.expose === true
  ) {
    logger.warn({ type: httpErr.type, status: httpErr.status }, "Rejected request body");
    const message =
      httpErr.type === "entity.parse.failed"
        ? MESSAGES.invalidJson.messageText
        : httpErr.type === "entity.too.large"
          ? MESSAGES.payloadTooLarge.messageText
          : MESSAGES.badRequest.messageText;
    res.status(httpErr.status).json({ success: false, message });
    return;
  }

  // Unexpected crash — log full stack, never leak internals to client
  logger.error({ err }, "Unhandled error");

  res.status(MESSAGES.internalServerError.statusCode).json({
    success: MESSAGES.internalServerError.statusFlag,
    message: MESSAGES.internalServerError.messageText,
  });
};

export default errorHandler;
