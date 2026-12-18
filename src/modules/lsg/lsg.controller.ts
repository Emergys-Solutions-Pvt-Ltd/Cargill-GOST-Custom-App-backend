import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  fetchLsgDetail,
  fetchLsgFarmerBankAccounts,
  fetchLsgHistory,
  fetchLsgStockpiling,
  getLsgFilterOptionsService,
  getLsgListService,
} from "./lsg.service.js";
import type {
  GetLsgFilterOptionsBody,
  GetLsgListBody,
  LsgDetailParams,
  LsgFarmerBankAccountsParams,
  LsgHistoryParams,
  LsgStockpilingParams,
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

/**
 * POST /lsg/get-lsg-details
 * Body: { ticketId } — the LSG col_id (e.g. "DEMOLSG00000000001"), exact match. Validated by Joi.
 * Returns 200 with an empty array when no LSG matches.
 */
export const getLsgDetail = asyncWrapper(
  async (req, res) => {
    const { ticketId } = req.body as LsgDetailParams;
    const lsgDetails = await fetchLsgDetail({ ticketId });

    return res.sendResponse(MESSAGES.lsgDetailsFetched, lsgDetails);
  },
);

/**
 * POST /lsg/get-lsg-history
 * Body: { ticketId } — the LSG col_id (lsgId from get-lsg-details).
 * Returns 200 with an empty array when the LSG has no history.
 */
export const getLsgHistory = asyncWrapper(
  async (req, res) => {
    const { ticketId } = req.body as LsgHistoryParams;
    const lsgHistory = await fetchLsgHistory({ ticketId });

    return res.sendResponse(MESSAGES.lsgHistoryFetched, lsgHistory);
  },
);

/**
 * POST /lsg/get-lsg-stockpiling
 * Body: { ticketId, page, pageSize } — ticketId is the LSG col_id; page/pageSize defaulted by Joi.
 * Returns 200 with an empty list when the LSG has no lines.
 */
export const getLsgStockpiling = asyncWrapper(
  async (req, res) => {
    const { ticketId, page, pageSize } = req.body as LsgStockpilingParams;
    const stockpiling = await fetchLsgStockpiling({ ticketId, page, pageSize });

    return res.sendResponse(MESSAGES.lsgStockpilingFetched, stockpiling);
  },
);

/**
 * POST /lsg/get-lsg-farmer-bank-accounts
 * Body: { FarmerId } — despite the name, this is the LSG col_id (lsgId from get-lsg-details).
 * Returns 404 when the LSG does not exist.
 */
export const getLsgFarmerBankAccounts = asyncWrapper(async (req, res) => {
  const { FarmerId } = req.body as LsgFarmerBankAccountsParams;
  const bankAccounts = await fetchLsgFarmerBankAccounts({ FarmerId });
  if (!bankAccounts) return res.sendResponse(MESSAGES.lsgNotFound);

  return res.sendResponse(MESSAGES.lsgFarmerBankAccountsFetched, bankAccounts);
});
