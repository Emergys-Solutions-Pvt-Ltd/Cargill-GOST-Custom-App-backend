import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  getDailyActionFilterOptionsService,
  getDailyActionListService,
} from "./daily-action-entry.service.js";
import type {
  GetDailyActionFilterOptionsBody,
  GetDailyActionListBody,
} from "./daily-action-entry.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

/**
 * POST /daily-action-entries/get-data — landing table.
 * Body: { page?, pageSize?, sort?, team?, status?, subsidiary?, farmerName?, assignedUser?,
 *         createdDateFrom?, createdDateTo?, globalSearch? }
 * Returns: { tickets: [...], pagination }
 */
export const getDailyActionList = handler<GetDailyActionListBody>(async (req, res) => {
  const result = await getDailyActionListService(req.body);

  return res.sendResponse(MESSAGES.ticketsFetched, result);
});

/**
 * POST /daily-action-entries/get-filter-options — filter panel dropdowns.
 * Body: same filters as get-data (no paging/sort).
 * Returns: { team: [...], status: [...], subsidiary: [...] }
 */
export const getDailyActionFilterOptions = handler<GetDailyActionFilterOptionsBody>(
  async (req, res) => {
    const result = await getDailyActionFilterOptionsService(req.body);

    return res.sendResponse(MESSAGES.filterOptionsFetched, result);
  },
);
