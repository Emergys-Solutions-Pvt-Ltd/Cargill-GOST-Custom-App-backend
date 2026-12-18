import { describe, expect, it } from "vitest";
import { isErrorResult } from "./common.js";

describe("isErrorResult", () => {
  it("is true for an object with an error key", () => {
    expect(isErrorResult({ error: "USER_NOT_FOUND" })).toBe(true);
  });

  it("is true even when error is undefined (the key decides)", () => {
    expect(isErrorResult({ error: undefined })).toBe(true);
  });

  it.each([
    ["a success result", { userGuid: "x" }],
    ["null", null],
    ["undefined", undefined],
    ["a string", "error"],
    ["an array", []],
  ])("is false for %s", (_label, value) => {
    expect(isErrorResult(value)).toBe(false);
  });
});
