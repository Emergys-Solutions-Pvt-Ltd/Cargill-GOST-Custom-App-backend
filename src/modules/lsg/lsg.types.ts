import type { Pagination } from "../../types/common.js";

// LSG app — table gost.tbl_gost_stl_lsg (data team mapping).

// ─── Details, history, stockpiling, farmer bank accounts (POST /lsg/get-lsg-*) ───

export interface LsgDetailParams {
  /** LSG col_id (e.g. "DEMOLSG00000000004"); exact match only. */
  ticketId: string;
}

/** LSG header (gost.tbl_gost_stl_lsg). */
export interface LsgDetails {
  /** LSG col_id — pass this to get-lsg-history. */
  lsgId: string;
  /** Name */
  ticketNumber: string | null;
  /** Owner (col_ownerid) */
  assignedEquipment: string | null;
  /** BMCRF_Cliente__r.BMCRF_Farmer_Name__c */
  client: string | null;
  /** BMCRF_BU_Name__c */
  buName: string | null;
  /** BMCRF_Cliente__r.Name (farmer_detail.col_name, numeric) */
  abNumber: number | null;
  /** BMCRF_CreatedDate_Clone__c (DATE, "YYYY-MM-DD") */
  creationDate: string | null;
  /** BMCRF_Corredor__r.BMCRF_Farmer_Name__c */
  brokerName: string | null;
  countryStation: string | null;
  assignedUser: string | null;
  status: string | null;
  buObservation: string | null;
  certificationObservation: string | null;
  settlementObservation: string | null;
  paymentObservation: string | null;
  settlementControlObservation: string | null;
  paymentControlObservation: string | null;
}

/** One attachment (gost.tbl_gost_attachment) on the LSG. */
export interface LsgAttachment {
  /** col_id */
  attachmentId: string;
  /** col_name */
  fileName: string | null;
  /** col_s3relativepath — used to view/download */
  relativePath: string | null;
  /** col_contenttype, e.g. application/pdf */
  contentType: string | null;
  /** col_bodylength, in bytes */
  size: number | null;
  /** col_createddate */
  createdDate: Date | null;
}

/** Row of the LSG details query. */
export interface LsgDetailRow {
  lsgDetails: LsgDetails;
}

/** One LSG with its attachments nested. */
export interface LsgRow extends LsgDetailRow {
  attachments: LsgAttachment[];
}

export interface LsgStockpilingParams {
  /** LSG col_id (the lsgId returned by get-lsg-details). */
  ticketId: string;
  page: number;
  pageSize: number;
}

/** One stockpiling line (gost.tbl_gost_stl_lsg_line). */
export interface LsgStockpilingRow {
  lineId: string;
  lineNumber: string | null;
  /** BMCRF_Acopio__c */
  stockpiling: string | null;
  /** BMCRF_Consignatario__c */
  consignee: boolean | null;
  /** Nro_de_documento__c (L# or H7) */
  documentNumber: number | null;
  /** BMCRF_Tipo_de_carga__c */
  loadType: string | null;
  /** Accion_de_pago_liquidacion__c */
  settlementPaymentAction: string | null;
  /** True when the line has at least one attachment. */
  attached: boolean;
}

export interface LsgStockpilingList {
  stockpiling: LsgStockpilingRow[];
  pagination: Pagination;
}

export interface LsgHistoryParams {
  /** LSG col_id (the lsgId returned by get-lsg-details). */
  ticketId: string;
}

/** One field-change entry from the LSG history table. */
export interface LsgHistoryRow {
  historyId: string;
  lsgId: string;
  field: string | null;
  fieldLabel: string | null;
  action: string | null;
  createdByName: string | null;
  createdDate: Date | null;
}

export interface LsgFarmerBankAccountsParams {
  /** Despite the name, the LSG col_id (the lsgId returned by get-lsg-details). */
  FarmerId: string;
}

/** One Farmer Bank Account slot (1..15) on the LSG. Empty slots have null values. */
export interface FarmerBankAccount {
  /** Slot number 1..15. */
  slot: number;
  /** Farmer bank account N — farmer_detail.col_bmcrf_stl_bank_account_N__c (fallback: LSG bank account N). */
  bankAccount: string | null;
  /** Quantity N / Cantidad N — BMCRF_Cantidad_N__c */
  quantity: string | null;
  /** Payment Detail N / Detalle de Pago N — BMCRF_Payment_Detail_N__c (as text; slots 5-9 are integers in the DB). */
  paymentDetail: string | null;
}

/** Farmer Bank Accounts of an LSG (always 15 slots). */
export interface LsgFarmerBankAccountsRow {
  /** LSG col_id. */
  lsgId: string;
  /** LSG name, e.g. "LSG-0017198" (modal title). */
  lsgName: string | null;
  /** LSG client — col_bmcrf_cliente__c (farmer_detail col_id). */
  farmerId: string | null;
  farmerName: string | null;
  farmerBankAccounts: FarmerBankAccount[];
}
