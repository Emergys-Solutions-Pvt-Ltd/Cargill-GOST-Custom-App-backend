import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  fetchSecondaryElevatorDetails,
  fetchSecondaryTicketDetails,
  fetchSecondaryTicketHistory,
} from "./secondarySchoolPayment.service.js";
import type { SspElevatorDetailsBody, SspTicketIdBody } from "./secondarySchoolPayment.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

/**
 * GET /secondary-school-payment/get-secondaryschoolticket-details
 * Body: { spptTicketId } — the record's col_id.
 */
export const getSecondaryTicketDetails = handler<SspTicketIdBody>(async (req, res) => {
  const { spptTicketId } = req.body;
  const result = await fetchSecondaryTicketDetails({ spptTicketId });

  if (!result) return res.sendResponse(MESSAGES.notFound);

  return res.sendResponse(MESSAGES.ticketDetailsFetched, result);
});

/**
 * GET /secondary-school-payment/get-secondaryticket-elevator-details
 * Body: { spptTicketId, page?, pageSize? } — defaults page=1, pageSize=10.
 */
export const getSecondaryElevatorDetails = handler<SspElevatorDetailsBody>(async (req, res) => {
  const { spptTicketId, page, pageSize } = req.body;
  const result = await fetchSecondaryElevatorDetails({ spptTicketId, page, pageSize });

  return res.sendResponse(MESSAGES.elevatorDetailsFetched, result);
});

/**
 * GET /secondary-school-payment/get-secondaryticket-history
 * Body: { spptTicketId } — the record's col_id.
 */
export const getSecondaryTicketHistory = handler<SspTicketIdBody>(async (req, res) => {
  const { spptTicketId } = req.body;
  const history = await fetchSecondaryTicketHistory({ spptTicketId });

  return res.sendResponse(MESSAGES.ticketHistoryFetched, history);
});
