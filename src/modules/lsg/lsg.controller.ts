import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  getLsgFilterOptionsService,
  getLsgListService,
} from "./lsg.service.js";
import type {
  GetLsgFilterOptionsBody,
  GetLsgListBody,
} from "./lsg.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

/**
 * POST /lsg/get-data — landing table.
 * Body: { page?, pageSize?, sort?, team?, status?, client?, createdDateFrom?, createdDateTo?, globalSearch? }
 * Returns: { tickets: [...], pagination }
 */
export const getLsgList = handler<GetLsgListBody>(async (req, res) => {
  const result = await getLsgListService(req.body);

  return res.sendResponse(MESSAGES.ticketsFetched, result);
});

/**
 * POST /lsg/get-filter-options — filter panel dropdowns.
 * Body: same filters as get-data (no paging/sort).
 * Returns: { team: [...], status: [...], client: [...] }
 */
export const getLsgFilterOptions = handler<GetLsgFilterOptionsBody>(async (req, res) => {
  const result = await getLsgFilterOptionsService(req.body);

  return res.sendResponse(MESSAGES.filterOptionsFetched, result);
});
