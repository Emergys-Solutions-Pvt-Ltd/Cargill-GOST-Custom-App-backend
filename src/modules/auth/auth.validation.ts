import Joi from "joi";
import { LANGUAGES } from "./auth.types.js";
import type { UpdateLanguageBody } from "./auth.types.js";

/** Language chosen in the EN/ES toggle: "en" or "es", case-insensitive, saved lowercase. */
export const updateLanguageSchema = Joi.object<UpdateLanguageBody>({
  language: Joi.string()
    .trim()
    .lowercase()
    .valid(...LANGUAGES)
    .required(),
});
