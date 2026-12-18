import { describe, expect, it } from "vitest";
import { AppError, isAppError } from "./AppError.js";

describe("AppError", () => {
  it("keeps the message and status code and marks itself operational", () => {
    const err = new AppError("Ticket not found", 404);

    expect(err).toBeInstanceOf(Error);
    expect(err.message).toBe("Ticket not found");
    expect(err.statusCode).toBe(404);
    expect(err.statusFlag).toBe(false);
    expect(err.isOperational).toBe(true);
    expect(err.name).toBe("AppError");
    expect(err.stack).toBeDefined();
  });

  it("defaults the status code to 500", () => {
    expect(new AppError("Boom").statusCode).toBe(500);
  });
});

describe("isAppError", () => {
  it("is true for an AppError instance", () => {
    expect(isAppError(new AppError("x", 400))).toBe(true);
  });

  it("is true for any object flagged isOperational: true (e.g. from another copy of the class)", () => {
    expect(isAppError({ isOperational: true, statusCode: 400, message: "x" })).toBe(true);
  });

  it.each([
    ["a plain Error", new Error("x")],
    ["null", null],
    ["undefined", undefined],
    ["a string", "AppError"],
    ["isOperational not exactly true", { isOperational: "true" }],
  ])("is false for %s", (_label, value) => {
    expect(isAppError(value)).toBe(false);
  });
});
