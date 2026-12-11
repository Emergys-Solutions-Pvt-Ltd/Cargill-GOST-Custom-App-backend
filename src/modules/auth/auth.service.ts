import { getConfig } from "../../config/env.config.js";
import { addLastLoginModel, getUserByEmailModel, updateLanguageModel } from "./auth.model.js";
import type { Language, LanguagePreference, UserProfile, UserProfileRow } from "./auth.types.js";

const withAppType = (user: UserProfileRow | undefined): UserProfile | null =>
  user ? { ...user, appType: getConfig().appType } : null;

/**
 * Retrieves active user details by email.
 * Returns null if user not found or is inactive.
 */
export const getUserByEmailService = async (email: string): Promise<UserProfile | null> =>
  withAppType(await getUserByEmailModel(email));

export const addLastLoginService = async (email: string): Promise<void> => {
  await addLastLoginModel(email);
};

/** Saves the user's UI language; null if the email is not a registered user. */
export const updateLanguageService = async (
  email: string,
  language: Language,
): Promise<LanguagePreference | null> => (await updateLanguageModel(email, language)) ?? null;
