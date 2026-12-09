import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  getBillingFilterOptionsService,
  getBillingListService,
} from "./billing.service.js";
import type {
  GetBillingFilterOptionsBody,
  GetBillingListBody,
} from "./billing.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

/**
 * POST /billing/get-data — landing table.
 * Body: { page?, pageSize?, sort?, team?, status?, client?, createdDateFrom?, createdDateTo?, globalSearch? }
 * Returns: { tickets: [...], pagination }
 */
export const getBillingList = handler<GetBillingListBody>(async (req, res) => {
  const result = await getBillingListService(req.body);

  return res.sendResponse(MESSAGES.ticketsFetched, result);
});

/**
 * POST /billing/get-filter-options — filter panel dropdowns.
 * Body: same filters as get-data (no paging/sort).
 * Returns: { team: [...], status: [...], client: [...] }
 */
export const getBillingFilterOptions = handler<GetBillingFilterOptionsBody>(async (req, res) => {
  const result = await getBillingFilterOptionsService(req.body);

  return res.sendResponse(MESSAGES.filterOptionsFetched, result);
});
