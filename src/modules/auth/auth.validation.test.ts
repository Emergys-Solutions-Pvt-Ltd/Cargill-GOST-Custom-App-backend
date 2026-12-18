import { describe, expect, it } from "vitest";
import { updateLanguageSchema } from "./auth.validation.js";

/** Same options as the validate middleware. */
const check = (body: unknown) =>
  updateLanguageSchema.validate(body, { abortEarly: false, stripUnknown: true, convert: true });

/** The distinct failing field paths (Joi may report a field twice). */
const errorPaths = (body: unknown) => [
  ...new Set((check(body).error?.details ?? []).map((d) => d.path.join("."))),
];

describe("updateLanguageSchema", () => {
  it.each(["en", "es"])("accepts %s as is", (language) => {
    const { error, value } = check({ language });

    expect(error).toBeUndefined();
    expect(value).toEqual({ language });
  });

  it.each([
    ["EN", "en"],
    ["Es", "es"],
    [" es ", "es"],
    ["\tEN\n", "en"],
  ])("trims and lowercases %j to %s", (input, expected) => {
    const { error, value } = check({ language: input });

    expect(error).toBeUndefined();
    expect(value).toEqual({ language: expected });
  });

  it("strips unknown fields", () => {
    const { error, value } = check({ language: "en", email: "other@cargill.com", userId: 1 });

    expect(error).toBeUndefined();
    expect(value).toEqual({ language: "en" });
  });

  it.each([
    ["a missing language", {}],
    ["an empty language", { language: "" }],
    ["a blank language", { language: "   " }],
    ["a null language", { language: null }],
    ["an unknown language", { language: "fr" }],
    ["a locale code", { language: "en-US" }],
    ["a full language name", { language: "english" }],
    ["a number", { language: 1 }],
    ["a boolean", { language: true }],
    ["an array", { language: ["en"] }],
    ["an object", { language: { code: "en" } }],
    ["a NUL character", { language: "en\u0000" }],
  ])("rejects %s", (_label, body) => {
    expect(errorPaths(body)).toEqual(["language"]);
  });

  it("rejects a non-object body", () => {
    expect(check("en").error).toBeDefined();
    expect(check(null).error).toBeDefined();
  });

  it("names the allowed values in the error message", () => {
    const { error } = check({ language: "fr" });

    expect(error?.details[0]?.message).toBe('"language" must be one of [en, es]');
  });
});
