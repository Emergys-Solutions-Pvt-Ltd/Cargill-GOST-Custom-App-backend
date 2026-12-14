import { addLastLoginModel, getUserByEmailModel, updateLanguageModel } from "./auth.model.js";
import type { Language, LanguagePreference, UserProfileRow } from "./auth.types.js";

/**
 * Retrieves active user details by email.
 * Returns null if user not found or is inactive.
 */
export const getUserByEmailService = async (email: string): Promise<UserProfileRow | null> =>
  (await getUserByEmailModel(email)) ?? null;

export const addLastLoginService = async (email: string): Promise<void> => {
  await addLastLoginModel(email);
};

/** Saves the user's UI language; null if the email is not a registered user. */
export const updateLanguageService = async (
  email: string,
  language: Language,
): Promise<LanguagePreference | null> => (await updateLanguageModel(email, language)) ?? null;
