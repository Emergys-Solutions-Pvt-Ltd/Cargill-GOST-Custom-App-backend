import type { ParamsDictionary } from "express-serve-static-core";
import {
  addLastLoginService,
  getUserByEmailService,
  revokeTokenService,
  updateLanguageService,
} from "./auth.service.js";
import type { UpdateLanguageBody } from "./auth.types.js";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";

/**
 * POST /auth/verify-access
 *
 * Called once by the frontend after SSO login.
 * Reads email from the JWT (set by authenticateJwt middleware).
 * Looks up user in app_user — returns profile (including the saved UI language),
 * or 403 if not found/inactive.
 *
 * No body params required. Email comes from JWT payload (req.user.email).
 */
export const verifyUserAccess = asyncWrapper(async (req, res) => {
  const email = req.user?.email;
  if (!email) {
    return res.sendResponse(MESSAGES.unauthorized);
  }

  const user = await getUserByEmailService(email);

  if (!user) {
    return res.sendResponse(MESSAGES.forbidden);
  }
  await addLastLoginService(email);

  return res.sendResponse(MESSAGES.accessVerified, user);
});

/**
 * POST /auth/update-language
 *
 * Body: { language: "en" | "es" } (validated by updateLanguageSchema).
 * Saves it for the logged-in user and returns { language }. The user comes from the JWT,
 * so users can only change their own language; 403 if that email is not in app_user.
 */
export const updateLanguage = asyncWrapper<ParamsDictionary, unknown, UpdateLanguageBody>(
  async (req, res) => {
    const email = req.user?.email;
    if (!email) {
      return res.sendResponse(MESSAGES.unauthorized);
    }

    const preference = await updateLanguageService(email, req.body.language);
    if (!preference) {
      return res.sendResponse(MESSAGES.forbidden);
    }

    return res.sendResponse(MESSAGES.languageUpdated, preference);
  },
);

/**
 * POST /auth/logout
 *
 * No body. Logs out the token the request was made with: its hash is stored until the token
 * expires, and authenticateJwt answers 401 for it from then on. Other tokens of the same user
 * (other tabs or devices) keep working. Microsoft sign-out stays with the frontend (MSAL).
 */
export const logout = asyncWrapper(async (req, res) => {
  const email = req.user?.email;
  const tokenHash = req.user?.tokenHash;
  if (!email || !tokenHash) {
    return res.sendResponse(MESSAGES.unauthorized);
  }

  await revokeTokenService({ tokenHash, email, exp: req.user?.exp });

  return res.sendResponse(MESSAGES.loggedOut);
});
