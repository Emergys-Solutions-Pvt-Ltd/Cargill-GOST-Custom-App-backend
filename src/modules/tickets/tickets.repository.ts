import { callFunction, toPageMeta, type PageColumns } from '../../db/procedures.js';

/** A ticket module of the "Menu Apps" sidebar (app.applications), e.g. DAT = Daily Action Ticket. */
export interface TicketModule {
  id: number;
  code: string;
  name: string;
  ticketPrefix: string | null;
}

/** A code from app.statuses, e.g. 'Pending'. */
export type TicketStatus = string;

/** app.ticket_lines.section: which page / table of a ticket a document row belongs to. */
export type TicketSection =
  | 'CERTIFICATION'
  | 'SETTLEMENT'
  | 'PAYMENT'
  | 'AUTH_SALES_OUTSTANDING'
  | 'BALANCE_PRODUCER'
  | 'SERVICE_PENDING_BILL'
  | 'BILL_PENDING_FREIGHT'
  | 'UNSOLD_STOCK'
  | 'PENDING_PAYMENT'
  | 'LOAD'
  | 'ADVANCE';

/** Module-specific fields / columns (tickets.details, ticket_lines.data); keys as in frontend/src/config/modules.js. */
export type JsonObject = Record<string, unknown>;

export interface TicketRow {
  id: number;
  ticketCode: string;
  applicationCode: string;
  applicationName: string;
  status: TicketStatus;
  producerName: string;
  producerTaxId: string | null;
  contractNumber: string | null;
  product: string | null;
  campaign: string | null;
  branch: string | null;
  ticketDate: Date;
  dueDate: Date | null;
  currencyCode: string;
  amount: number;
  pendingAmount: number;
  assignedUserId: number | null;
  assignedUserName: string | null;
  description: string | null;
  attachmentCount: number;
  createdAt: Date;
  updatedAt: Date;
  team: string | null;
  isHighlighted: boolean;
  details: JsonObject;
}

export interface TicketLineRow {
  id: number;
  section: TicketSection;
  lineNo: number;
  documentNumber: string | null;
  reference: string | null;
  description: string | null;
  documentDate: Date | null;
  dueDate: Date | null;
  quantity: number | null;
  amount: number | null;
  balance: number | null;
  status: string | null;
  data: JsonObject;
}

export interface TicketAttachmentRow {
  id: number;
  ticketId: number;
  fileName: string;
  title: string | null;
  category: string;
  mimeType: string;
  sizeBytes: number | null;
  storagePath: string;
  uploadedByName: string | null;
  uploadedAt: Date;
  applicationCode: string;
}

export interface TicketHistoryRow {
  id: number;
  action: string;
  fromStatus: string | null;
  toStatus: string | null;
  comment: string | null;
  performedByName: string | null;
  performedAt: Date;
  fieldName: string | null;
  oldValue: string | null;
  newValue: string | null;
}

export interface TicketDetail {
  ticket: TicketRow;
  lines: TicketLineRow[];
  attachments: TicketAttachmentRow[];
  history: TicketHistoryRow[];
}

// ---- Function result shapes (app.udt_*_result) ----

/**
 * Typed columns arrive as Date (see db/pool.ts); values nested in the jsonb columns of
 * udt_ticket_list_result / udt_ticket_detail_result arrive as ISO strings, numbers as numbers.
 */
type DbDate = Date | string;

const toDate = (value: DbDate | null): Date | null => {
  if (value === null || value instanceof Date) return value;
  return new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
};

const toNumber = (value: number | string | null): number | null => (value === null ? null : Number(value));

interface ModuleResult {
  id: number;
  code: string;
  name: string;
  ticket_prefix: string | null;
}

interface TicketResult {
  id: number;
  ticket_code: string;
  application_code: string;
  application_name: string;
  status: TicketStatus;
  producer_name: string;
  producer_tax_id: string | null;
  contract_number: string | null;
  product: string | null;
  campaign: string | null;
  branch: string | null;
  ticket_date: DbDate;
  due_date: DbDate | null;
  currency_code: string;
  amount: number;
  pending_amount: number;
  assigned_user_id: number | null;
  assigned_user_name: string | null;
  description: string | null;
  attachment_count: number;
  created_at: DbDate;
  updated_at: DbDate;
  team: string | null;
  is_highlighted: boolean | null;
  details: JsonObject | null;
}

interface TicketLineResult {
  id: number;
  section: TicketSection;
  line_no: number;
  document_number: string | null;
  reference: string | null;
  description: string | null;
  document_date: DbDate | null;
  due_date: DbDate | null;
  quantity: number | null;
  amount: number | null;
  balance: number | null;
  status: string | null;
  data: JsonObject | null;
}

interface TicketAttachmentResult {
  id: number;
  ticket_id: number;
  file_name: string;
  title: string | null;
  category: string;
  mime_type: string;
  size_bytes: number | null;
  storage_path: string;
  uploaded_by_name: string | null;
  uploaded_at: DbDate;
  application_code: string;
}

interface TicketHistoryResult {
  id: number;
  action: string;
  from_status: string | null;
  to_status: string | null;
  comment: string | null;
  performed_by_name: string | null;
  performed_at: DbDate;
  field_name: string | null;
  old_value: string | null;
  new_value: string | null;
}

const toTicket = (r: TicketResult): TicketRow => ({
  id: r.id,
  ticketCode: r.ticket_code,
  applicationCode: r.application_code,
  applicationName: r.application_name,
  status: r.status,
  producerName: r.producer_name,
  producerTaxId: r.producer_tax_id,
  contractNumber: r.contract_number,
  product: r.product,
  campaign: r.campaign,
  branch: r.branch,
  ticketDate: toDate(r.ticket_date)!,
  dueDate: toDate(r.due_date),
  currencyCode: r.currency_code,
  amount: Number(r.amount),
  pendingAmount: Number(r.pending_amount),
  assignedUserId: r.assigned_user_id,
  assignedUserName: r.assigned_user_name,
  description: r.description,
  attachmentCount: r.attachment_count,
  createdAt: toDate(r.created_at)!,
  updatedAt: toDate(r.updated_at)!,
  team: r.team,
  isHighlighted: r.is_highlighted ?? false,
  details: r.details ?? {},
});

const toLine = (r: TicketLineResult): TicketLineRow => ({
  id: r.id,
  section: r.section,
  lineNo: r.line_no,
  documentNumber: r.document_number,
  reference: r.reference,
  description: r.description,
  documentDate: toDate(r.document_date),
  dueDate: toDate(r.due_date),
  quantity: toNumber(r.quantity),
  amount: toNumber(r.amount),
  balance: toNumber(r.balance),
  status: r.status,
  data: r.data ?? {},
});

const toAttachment = (r: TicketAttachmentResult): TicketAttachmentRow => ({
  id: r.id,
  ticketId: r.ticket_id,
  fileName: r.file_name,
  title: r.title,
  category: r.category,
  mimeType: r.mime_type,
  sizeBytes: r.size_bytes,
  storagePath: r.storage_path,
  uploadedByName: r.uploaded_by_name,
  uploadedAt: toDate(r.uploaded_at)!,
  applicationCode: r.application_code,
});

const toHistory = (r: TicketHistoryResult): TicketHistoryRow => ({
  id: r.id,
  action: r.action,
  fromStatus: r.from_status,
  toStatus: r.to_status,
  comment: r.comment,
  performedByName: r.performed_by_name,
  performedAt: toDate(r.performed_at)!,
  fieldName: r.field_name,
  oldValue: r.old_value,
  newValue: r.new_value,
});

/** Module by route slug / permission code (case-insensitive); null when unknown or inactive. */
export const findModuleByCode = async (code: string): Promise<TicketModule | null> => {
  if (!code) return null;
  const [row] = await callFunction<ModuleResult>('usp_application_get_by_code', { p_code: code });
  return row ? { id: row.id, code: row.code, name: row.name, ticketPrefix: row.ticket_prefix } : null;
};

export interface TicketListFilters {
  search: string;
  status: string;
  team: string;
  /** Ticket date, YYYY-MM-DD */
  date: string | null;
  page: number;
  limit: number;
}

export const listTickets = async (moduleId: number, f: TicketListFilters) => {
  // app.udt_ticket_list_result: ticket (jsonb of udt_ticket_result) + paging columns
  const rows = await callFunction<{ ticket: TicketResult } & PageColumns>('usp_ticket_list', {
    p_application_id: moduleId,
    p_search: f.search || null,
    p_status: f.status,
    p_team: f.team,
    p_date: f.date,
    p_page: f.page,
    p_page_size: f.limit,
  });
  return { rows: rows.map((r) => toTicket(r.ticket)), ...toPageMeta(rows[0], f.limit) };
};

/** Header, document rows of every section, attachments and history in one round trip. */
export const getTicketDetail = async (code: string): Promise<TicketDetail | null> => {
  const [row] = await callFunction<{
    ticket: TicketResult;
    lines: TicketLineResult[];
    attachments: TicketAttachmentResult[];
    history: TicketHistoryResult[];
  }>('usp_ticket_get_by_code', { p_ticket_code: code });
  if (!row) return null;
  return {
    ticket: toTicket(row.ticket),
    lines: row.lines.map(toLine),
    attachments: row.attachments.map(toAttachment),
    history: row.history.map(toHistory),
  };
};

export const findAttachmentById = async (id: number): Promise<TicketAttachmentRow | null> => {
  const [row] = await callFunction<TicketAttachmentResult>('usp_ticket_attachment_get_by_id', { p_attachment_id: id });
  return row ? toAttachment(row) : null;
};
