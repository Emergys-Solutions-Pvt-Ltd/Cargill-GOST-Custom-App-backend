import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import { fetchSecondaryTicketDetails } from "./secondarySchoolPayment.service.js";
import type { SspTicketIdBody } from "./secondarySchoolPayment.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

/**
 * POST /secondary-school-payment/get-secondaryticket-details
 * Body: { spptTicketId } — the record's col_id.
 */
export const getSecondaryTicketDetails = handler<SspTicketIdBody>(async (req, res) => {
  const { spptTicketId } = req.body;
  const result = await fetchSecondaryTicketDetails({ spptTicketId });

  if (!result) return res.sendResponse(MESSAGES.notFound);

  return res.sendResponse(MESSAGES.ticketDetailsFetched, result);
});
