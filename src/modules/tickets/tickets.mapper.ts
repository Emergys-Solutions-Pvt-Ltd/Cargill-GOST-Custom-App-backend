import { signedAttachmentUrl } from '../../utils/fileUrl.js';
import { toDisplayDateTime, toIsoDate, toMoney, toNumberString } from '../../utils/format.js';
import type {
  TicketAttachmentRow,
  TicketDetail,
  TicketHistoryRow,
  TicketLineRow,
  TicketRow,
  TicketSection,
} from './tickets.repository.js';

/** app.ticket_lines.section -> key of `sections` in the Detail response (one table / page each). */
export const SECTION_KEYS: Record<TicketSection, string> = {
  CERTIFICATION: 'certifications',
  SETTLEMENT: 'settlements',
  PAYMENT: 'payments',
  AUTH_SALES_OUTSTANDING: 'authorizationsSalesOutstanding',
  BALANCE_PRODUCER: 'balanceProducer',
  SERVICE_PENDING_BILL: 'servicesPendingBill',
  BILL_PENDING_FREIGHT: 'billPendingFreights',
  UNSOLD_STOCK: 'unsoldStocks',
  PENDING_PAYMENT: 'pendingPayments',
  LOAD: 'loads',
  ADVANCE: 'advances',
};

const formatSize = (bytes: number | null) => {
  if (bytes === null) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/** Landing Page row. */
export const toTicketListItem = (row: TicketRow) => ({
  id: row.ticketCode,
  moduleId: row.applicationCode,
  status: row.status,
  team: row.team,
  isHighlighted: row.isHighlighted,
  producerName: row.producerName,
  producerTaxId: row.producerTaxId,
  contractNumber: row.contractNumber,
  product: row.product,
  campaign: row.campaign,
  branch: row.branch,
  ticketDate: toIsoDate(row.ticketDate),
  dueDate: toIsoDate(row.dueDate),
  currencyCode: row.currencyCode,
  amount: toMoney(row.amount),
  pendingAmount: toMoney(row.pendingAmount),
  assignedUser: row.assignedUserId === null ? null : { id: row.assignedUserId, name: row.assignedUserName },
  attachmentCount: row.attachmentCount,
  createdAt: toDisplayDateTime(row.createdAt),
  details: row.details,
});

export const toTicketLine = (line: TicketLineRow) => ({
  id: line.id,
  lineNo: line.lineNo,
  documentNumber: line.documentNumber,
  reference: line.reference,
  description: line.description,
  documentDate: toIsoDate(line.documentDate),
  dueDate: toIsoDate(line.dueDate),
  quantity: toNumberString(line.quantity),
  amount: toMoney(line.amount),
  balance: toMoney(line.balance),
  status: line.status,
  data: line.data,
});

export const toTicketAttachment = (att: TicketAttachmentRow) => ({
  id: att.id,
  fileName: att.fileName,
  url: signedAttachmentUrl(att.id),
  title: att.title,
  type: att.mimeType,
  size: formatSize(att.sizeBytes),
  category: att.category,
  uploadedBy: att.uploadedByName,
  uploadedAt: toDisplayDateTime(att.uploadedAt),
});

export const toTicketHistory = (h: TicketHistoryRow) => ({
  id: h.id,
  action: h.action,
  fromStatus: h.fromStatus,
  toStatus: h.toStatus,
  comment: h.comment,
  fieldName: h.fieldName,
  oldValue: h.oldValue,
  newValue: h.newValue,
  performedBy: h.performedByName,
  performedAt: toDisplayDateTime(h.performedAt),
});

/** Every page of a ticket: header, `sections` (every section key, empty when unused), attachments, history. */
export const toTicketDetail = ({ ticket, lines, attachments, history }: TicketDetail) => {
  const sections = Object.fromEntries(Object.values(SECTION_KEYS).map((key) => [key, [] as ReturnType<typeof toTicketLine>[]]));
  for (const line of lines) sections[SECTION_KEYS[line.section]].push(toTicketLine(line));
  return {
    ...toTicketListItem(ticket),
    moduleName: ticket.applicationName,
    description: ticket.description,
    updatedAt: toDisplayDateTime(ticket.updatedAt),
    sections,
    attachments: attachments.map(toTicketAttachment),
    history: history.map(toTicketHistory),
  };
};
