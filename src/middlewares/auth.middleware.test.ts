import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MESSAGES } from "../constants/message.constants.js";
import { flushPromises, mockNext, mockReq, mockRes } from "../test/helpers.js";

type KeyCallback = (err: Error | null, key?: string) => void;
type GetKey = (header: { kid?: string }, cb: KeyCallback) => void;
type VerifyCallback = (err: Error | null, decoded?: unknown) => void;

const { verify, getSigningKey, jwksClient } = vi.hoisted(() => {
  const getSigningKey = vi.fn();
  return {
    verify: vi.fn(),
    getSigningKey,
    jwksClient: vi.fn(() => ({ getSigningKey })),
  };
});

vi.mock("jsonwebtoken", () => ({ default: { verify } }));
vi.mock("jwks-rsa", () => ({ default: jwksClient }));
vi.mock("../modules/auth/auth.service.js", () => ({ isTokenRevokedService: vi.fn() }));

const { authenticateJwt } = await import("./auth.middleware.js");
const { isTokenRevokedService } = await import("../modules/auth/auth.service.js");

/** SHA-256 (hex) of "abc.def.ghi", the token used below. */
const TOKEN_HASH = createHash("sha256").update("abc.def.ghi").digest("hex");

const run = async (authorization?: string) => {
  const req = mockReq({ headers: authorization === undefined ? {} : { authorization } });
  const { res, sendResponse } = mockRes();
  const next = mockNext();
  authenticateJwt(req, res, next);
  await flushPromises();
  return { req, sendResponse, next };
};

/** verify() that resolves the signing key through the real getKey, then returns `payload`. */
const verifyWithKey = (header: { kid?: string }, payload: unknown) =>
  verify.mockImplementation(
    (_token: string, getKey: GetKey, _opts: unknown, cb: VerifyCallback) => {
      getKey(header, (err) => (err ? cb(err) : cb(null, payload)));
    },
  );

describe("authenticateJwt", () => {
  beforeEach(() => {
    jwksClient.mockImplementation(() => ({ getSigningKey }));
    getSigningKey.mockImplementation((_kid: string, cb: (e: Error | null, k?: unknown) => void) =>
      cb(null, { getPublicKey: () => "PUBLIC KEY" }),
    );
    vi.mocked(isTokenRevokedService).mockResolvedValue(false);
  });

  it.each([
    ["no Authorization header", undefined],
    ["a non-Bearer scheme", "Basic dXNlcjpwYXNz"],
    ["lowercase bearer", "bearer abc.def.ghi"],
    ["Bearer with no token", "Bearer "],
  ])("returns 401 for %s without verifying anything", async (_label, header) => {
    const { sendResponse, next } = await run(header);

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.unauthorized);
    expect(next).not.toHaveBeenCalled();
    expect(verify).not.toHaveBeenCalled();
  });

  it("verifies RS256 tokens against the Azure AD audience and v1.0 issuer", async () => {
    verifyWithKey({ kid: "k1" }, { unique_name: "a@cargill.com" });

    await run("Bearer abc.def.ghi");

    expect(verify).toHaveBeenCalledWith(
      "abc.def.ghi",
      expect.any(Function),
      {
        audience: "api://test-client",
        issuer: ["https://sts.windows.net/test-tenant/"],
        algorithms: ["RS256"],
      },
      expect.any(Function),
    );
    expect(jwksClient).toHaveBeenCalledWith(
      expect.objectContaining({
        jwksUri: "https://login.microsoftonline.com/test-tenant/discovery/v2.0/keys",
      }),
    );
    expect(getSigningKey).toHaveBeenCalledWith("k1", expect.any(Function));
  });

  it("sets req.user (email from unique_name) and calls next on a valid token", async () => {
    verifyWithKey({ kid: "k1" }, { unique_name: "a@cargill.com", oid: "123" });

    const { req, next, sendResponse } = await run("Bearer abc.def.ghi");

    expect(next).toHaveBeenCalledWith();
    expect(sendResponse).not.toHaveBeenCalled();
    expect(req.user).toEqual({
      unique_name: "a@cargill.com",
      oid: "123",
      email: "a@cargill.com",
      tokenHash: TOKEN_HASH,
    });
  });

  it("checks the token's SHA-256 hash against the logged-out tokens", async () => {
    verifyWithKey({ kid: "k1" }, { unique_name: "a@cargill.com" });

    await run("Bearer abc.def.ghi");

    expect(isTokenRevokedService).toHaveBeenCalledWith(TOKEN_HASH);
    expect(TOKEN_HASH).toMatch(/^[0-9a-f]{64}$/);
  });

  it("returns 401 for a token that was logged out", async () => {
    verifyWithKey({ kid: "k1" }, { unique_name: "a@cargill.com" });
    vi.mocked(isTokenRevokedService).mockResolvedValue(true);

    const { req, sendResponse, next } = await run("Bearer abc.def.ghi");

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.unauthorized);
    expect(next).not.toHaveBeenCalled();
    expect(req.user).toBeUndefined();
  });

  it("passes a failed logged-out check (DB down) to the error handler", async () => {
    verifyWithKey({ kid: "k1" }, { unique_name: "a@cargill.com" });
    const err = new Error("db down");
    vi.mocked(isTokenRevokedService).mockRejectedValue(err);

    const { req, sendResponse, next } = await run("Bearer abc.def.ghi");

    expect(next).toHaveBeenCalledWith(err);
    expect(sendResponse).not.toHaveBeenCalled();
    expect(req.user).toBeUndefined();
  });

  it("does not check logged-out tokens when verification fails", async () => {
    verify.mockImplementation((_t: string, _k: GetKey, _o: unknown, cb: VerifyCallback) =>
      cb(new Error("jwt expired")),
    );

    await run("Bearer abc.def.ghi");

    expect(isTokenRevokedService).not.toHaveBeenCalled();
  });

  it("returns 401 when the token header has no kid", async () => {
    verifyWithKey({}, { unique_name: "a@cargill.com" });

    const { sendResponse, next } = await run("Bearer abc.def.ghi");

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.unauthorized);
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 401 when the signing key cannot be fetched", async () => {
    getSigningKey.mockImplementation((_kid: string, cb: (e: Error | null) => void) =>
      cb(new Error("JWKS unreachable")),
    );
    verifyWithKey({ kid: "k1" }, { unique_name: "a@cargill.com" });

    const { sendResponse } = await run("Bearer abc.def.ghi");

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.unauthorized);
  });

  it("returns 401 when the signing key is missing without an error", async () => {
    getSigningKey.mockImplementation((_kid: string, cb: (e: Error | null) => void) => cb(null));
    verifyWithKey({ kid: "k1" }, { unique_name: "a@cargill.com" });

    const { sendResponse } = await run("Bearer abc.def.ghi");

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.unauthorized);
  });

  it("returns 401 when verification fails (expired, wrong audience, bad signature)", async () => {
    verify.mockImplementation((_t: string, _k: GetKey, _o: unknown, cb: VerifyCallback) =>
      cb(new Error("jwt expired")),
    );

    const { sendResponse, next } = await run("Bearer abc.def.ghi");

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.unauthorized);
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 401 when the decoded payload is a string", async () => {
    verify.mockImplementation((_t: string, _k: GetKey, _o: unknown, cb: VerifyCallback) =>
      cb(null, "not-an-object"),
    );

    const { sendResponse } = await run("Bearer abc.def.ghi");

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.unauthorized);
  });

  it.each([
    ["missing", {}],
    ["not a string", { unique_name: 123 }],
    ["empty", { unique_name: "" }],
  ])("returns 401 when unique_name is %s", async (_label, payload) => {
    verifyWithKey({ kid: "k1" }, payload);

    const { sendResponse, next } = await run("Bearer abc.def.ghi");

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.unauthorized);
    expect(next).not.toHaveBeenCalled();
  });
});
