import { describe, expect, it } from "vitest";
import { hashToken } from "./tokenHash.js";

describe("hashToken", () => {
  it("returns the SHA-256 of the token as 64 lowercase hex characters", () => {
    // Known SHA-256 of "abc"
    expect(hashToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("gives different hashes for different tokens and the same hash for the same token", () => {
    expect(hashToken("a.b.c")).toBe(hashToken("a.b.c"));
    expect(hashToken("a.b.c")).not.toBe(hashToken("a.b.d"));
  });
});
