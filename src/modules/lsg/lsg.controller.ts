import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  fetchLsgDetail,
  fetchLsgFarmerBankAccounts,
  fetchLsgHistory,
  fetchLsgStockpilling,
  getLsgFilterOptionsService,
  getLsgListService,
} from "./lsg.service.js";
import type {
  GetLsgFilterOptionsBody,
  GetLsgListBody,
  LsgDetailParams,
  LsgFarmerBankAccountsParams,
  LsgHistoryParams,
  LsgStockpillingParams,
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
 * Body: { ticketId } — daily action ticket id/name (e.g. "DEMODAT00000000004"),
 * or an LSG id/name. Validated by Joi.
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
 * Body: { lsgId } — the col_id of the LSG chosen from get-lsg-details.
 * Returns 200 with an empty array when the LSG has no history.
 */
export const getLsgHistory = asyncWrapper(
  async (req, res) => {
    const { lsgId } = req.body as LsgHistoryParams;
    const lsgHistory = await fetchLsgHistory({ lsgId });

    return res.sendResponse(MESSAGES.lsgHistoryFetched, lsgHistory);
  },
);

/**
 * POST /lsg/get-lsg-stockpilling
 * Body: { lsgId, page, pageSize } — page/pageSize defaulted by Joi.
 * Returns 200 with an empty list when the LSG has no lines.
 */
export const getLsgStockpilling = asyncWrapper(
  async (req, res) => {
    const { lsgId, page, pageSize } = req.body as LsgStockpillingParams;
    const stockpilling = await fetchLsgStockpilling({ lsgId, page, pageSize });

    return res.sendResponse(MESSAGES.lsgStockpillingFetched, stockpilling);
  },
);

/**
 * POST /lsg/get-lsg-farmer-bank-accounts
 * Body: { FarmerId } — farmer col_id (LSG client) from get-lsg-details.
 * Returns 404 when the LSG does not exist.
 */
export const getLsgFarmerBankAccounts = asyncWrapper(async (req, res) => {
  const { FarmerId } = req.body as LsgFarmerBankAccountsParams;
  const bankAccounts = await fetchLsgFarmerBankAccounts({ FarmerId });
  if (!bankAccounts) return res.sendResponse(MESSAGES.lsgNotFound);

  return res.sendResponse(MESSAGES.lsgFarmerBankAccountsFetched, bankAccounts);
});
