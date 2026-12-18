import { describe, expect, it, vi } from "vitest";
import type { UserProfileRow } from "./auth.types.js";

vi.mock("./auth.model.js", () => ({
  addLastLoginModel: vi.fn(),
  getUserByEmailModel: vi.fn(),
  updateLanguageModel: vi.fn(),
}));

const model = await import("./auth.model.js");
const { addLastLoginService, getUserByEmailService, updateLanguageService } =
  await import("./auth.service.js");

const EMAIL = "virat@cargill.com";

describe("getUserByEmailService", () => {
  it("returns the model's profile", async () => {
    const profile: UserProfileRow = {
      userId: "7",
      userName: "Virat",
      roleCode: "user",
      roleName: "user",
      language: "en",
    };
    vi.mocked(model.getUserByEmailModel).mockResolvedValue(profile);

    await expect(getUserByEmailService(EMAIL)).resolves.toBe(profile);
    expect(model.getUserByEmailModel).toHaveBeenCalledWith(EMAIL);
  });

  it("returns null when the user is not found", async () => {
    vi.mocked(model.getUserByEmailModel).mockResolvedValue(undefined);

    await expect(getUserByEmailService(EMAIL)).resolves.toBeNull();
  });

  it("propagates model errors", async () => {
    const err = new Error("db down");
    vi.mocked(model.getUserByEmailModel).mockRejectedValue(err);

    await expect(getUserByEmailService(EMAIL)).rejects.toBe(err);
  });
});

describe("addLastLoginService", () => {
  it("stamps the last login and resolves with nothing", async () => {
    vi.mocked(model.addLastLoginModel).mockResolvedValue({ userGuid: "g" });

    await expect(addLastLoginService(EMAIL)).resolves.toBeUndefined();
    expect(model.addLastLoginModel).toHaveBeenCalledWith(EMAIL);
  });

  it("resolves even when no row was updated", async () => {
    vi.mocked(model.addLastLoginModel).mockResolvedValue(undefined);

    await expect(addLastLoginService(EMAIL)).resolves.toBeUndefined();
  });

  it("propagates model errors", async () => {
    const err = new Error("db down");
    vi.mocked(model.addLastLoginModel).mockRejectedValue(err);

    await expect(addLastLoginService(EMAIL)).rejects.toBe(err);
  });
});

describe("updateLanguageService", () => {
  it("passes email and language to the model and returns the saved preference", async () => {
    vi.mocked(model.updateLanguageModel).mockResolvedValue({ language: "es" });

    await expect(updateLanguageService(EMAIL, "es")).resolves.toEqual({ language: "es" });
    expect(model.updateLanguageModel).toHaveBeenCalledWith(EMAIL, "es");
  });

  it("returns null when the email is not a registered user", async () => {
    vi.mocked(model.updateLanguageModel).mockResolvedValue(undefined);

    await expect(updateLanguageService(EMAIL, "en")).resolves.toBeNull();
  });

  it("propagates model errors", async () => {
    const err = new Error("db down");
    vi.mocked(model.updateLanguageModel).mockRejectedValue(err);

    await expect(updateLanguageService(EMAIL, "en")).rejects.toBe(err);
  });
});
