import Joi from "joi";
import type {
  LsgDetailParams,
  LsgFarmerBankAccountsParams,
  LsgHistoryParams,
  LsgStockpillingParams,
} from "./lsg.types.js";

/** ticketId: daily action ticket id/name (e.g. "DEMODAT00000000004") or LSG id/name. */
export const getLsgDetailSchema = Joi.object<LsgDetailParams>({
  ticketId: Joi.string().trim().max(255).required(),
});

/** ticketId: LSG col_id, the lsgId returned by get-lsg-details (e.g. "DEMOLSG00000000004"). */
export const getLsgHistorySchema = Joi.object<LsgHistoryParams>({
  ticketId: Joi.string().trim().max(255).required(),
});

/** ticketId: LSG col_id; page/pageSize default to 1/10. */
export const getLsgStockpillingSchema = Joi.object<LsgStockpillingParams>({
  ticketId: Joi.string().trim().max(255).required(),
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(10),
});


/** FarmerId: col_id of a farmer / LSG client (e.g. "DEMOFRM00000000004"). */
export const getLsgFarmerBankAccountsSchema = Joi.object<LsgFarmerBankAccountsParams>({
  FarmerId: Joi.string().trim().max(255).required(),
});
