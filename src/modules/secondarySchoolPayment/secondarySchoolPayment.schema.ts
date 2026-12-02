import Joi from "joi";
import type { SspTicketIdBody } from "./secondarySchoolPayment.types.js";

export const getSecondaryTicketDetailsSchema = Joi.object<SspTicketIdBody>({
  spptTicketId: Joi.string().trim().max(255).required(),
});
