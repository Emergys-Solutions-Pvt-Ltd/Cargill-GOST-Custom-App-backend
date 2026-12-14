import type { MessageConfig } from "../types/common.js";

export const MESSAGES = {
  healthCheck: {
    statusCode: 200,
    statusFlag: true,
    messageText: "Server is running.",
  },
  internalServerError: {
    statusFlag: false,
    statusCode: 500,
    messageText: "Internal Server Error",
  },
  invalidJson: {
    statusFlag: false,
    statusCode: 400,
    messageText: "Request body is not valid JSON.",
  },
  payloadTooLarge: {
    statusFlag: false,
    statusCode: 413,
    messageText: "Request body is too large.",
  },
  badRequest: {
    statusFlag: false,
    statusCode: 400,
    messageText: "Bad request.",
  },
  unauthorized: {
    statusFlag: false,
    statusCode: 401,
    messageText: "Unauthorized request.",
  },
  forbidden: {
    statusFlag: false,
    statusCode: 403,
    messageText: "Access forbidden.",
  },
  validationError: {
    statusFlag: false,
    statusCode: 422,
    messageText: "Validation failed. Please check the errors and try again.",
  },
  lsgDetailsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "LSG details fetched successfully.",
  },
  lsgHistoryFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "LSG history fetched successfully.",
  },
  lsgStockpilingFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "LSG stockpiling details fetched successfully.",
  },
  lsgNotFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "LSG not found.",
  },
  lsgFarmerBankAccountsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "LSG farmer bank account details fetched successfully.",
  },
  ticketsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Tickets fetched successfully.",
  },
  ticketDetailsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Ticket details fetched successfully.",
  },
  paymentTicketDetailsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Payment ticket details fetched successfully.",
  },
  countryDetailsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Country details fetched successfully.",
  },
  stockpilingDetailsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Stockpiling details fetched successfully.",
  },
  bankAccountDetailsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Bank account details fetched successfully.",
  },
  historyFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "History fetched successfully.",
  },
  adjustmentNotFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "Adjustment ticket not found.",
  },
  afPaymentNotFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "AF payment ticket not found.",
  },
  rtNotFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "RT ticket not found.",
  },
  historyDetailsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "History details fetched successfully.",
  },
  pendingPaymentDetailsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Pending payment details fetched successfully.",
  },
  billingDetailsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Billing details fetched successfully.",
  },
  billingHistoryFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Billing history fetched successfully.",
  },
  elevatorDetailsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Elevator details fetched successfully.",
  },
  ticketHistoryFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Ticket history fetched successfully.",
  },
  filterOptionsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Filter options fetched successfully.",
  },
  userDetailsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "User details fetched successfully.",
  },
  departmentsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Departments fetched successfully.",
  },
  usersFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Users fetched successfully.",
  },
  userAdded: {
    statusFlag: true,
    statusCode: 200,
    messageText: "User added successfully.",
  },
  userAlreadyExists: {
    statusFlag: false,
    statusCode: 409,
    messageText: "A user with this email already exists.",
  },
  userNameAlreadyExists: {
    statusFlag: false,
    statusCode: 409,
    messageText: "User name already exists.",
  },
  deptAdminAlreadyExists: {
    statusFlag: false,
    statusCode: 409,
    messageText: "Department already has a Department Admin.",
  },
  notFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "Resource not found.",
  },
  accessVerified: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Access verified successfully.",
  },
  languageUpdated: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Language preference updated successfully.",
  },
  userStatusUpdated: {
    statusFlag: true,
    statusCode: 200,
    messageText: "User status updated successfully.",
  },
  adminChanged: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Department admin changed successfully.",
  },
  newAdminNotFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "New admin user not found in this department.",
  },
  oldAdminNotFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "Old admin user not found in this department.",
  },
  queuesFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Queues fetched successfully.",
  },
  queueRemoved: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Queue removed successfully.",
  },
  queuesAssigned: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Queues assigned successfully.",
  },
  usersOverviewFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Users overview fetched successfully.",
  },
  departmentSupervisorsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Department supervisors fetched successfully.",
  },
  groupsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Groups fetched successfully.",
  },
  groupAdded: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Group created successfully.",
  },
  groupAlreadyExists: {
    statusFlag: false,
    statusCode: 409,
    messageText: "This group name is already in use. Please enter a different name.",
  },
  invalidDepartment: {
    statusFlag: false,
    statusCode: 404,
    messageText: "Department not found.",
  },
  invalidQueues: {
    statusFlag: false,
    statusCode: 422,
    messageText: "One or more queues are invalid or do not belong to the selected department.",
  },
  groupNotFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "Group not found.",
  },
  queuesAddedToGroup: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Queues added to group successfully.",
  },
  userNotFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "User not found.",
  },
  invalidGroups: {
    statusFlag: false,
    statusCode: 422,
    messageText:
      "One or more groups are invalid, inactive, or do not belong to the user's department.",
  },
  groupsAssignedToUser: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Groups assigned to user successfully.",
  },
  tooManyGroupsForUser: {
    statusFlag: false,
    statusCode: 422,
    messageText: "A user with role USER can be assigned to at most one group.",
  },
  usersDeleted: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Users deleted successfully.",
  },
  usersNotFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "None of the selected users exist.",
  },
  cannotDeleteSelf: {
    statusFlag: false,
    statusCode: 403,
    messageText: "You cannot delete your own account.",
  },
  lastSysadmin: {
    statusFlag: false,
    statusCode: 409,
    messageText: "At least one sysadmin must remain. Nothing was deleted.",
  },
  lastSysadminRoleChange: {
    statusFlag: false,
    statusCode: 409,
    messageText: "At least one sysadmin must remain. The role was not changed.",
  },
  cannotEditOwnEmail: {
    statusFlag: false,
    statusCode: 403,
    messageText: "You cannot change your own email address.",
  },
  userUpdated: {
    statusFlag: true,
    statusCode: 200,
    messageText: "User updated successfully.",
  },
  groupDetailsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Group details fetched successfully.",
  },
  queuesRemovedFromGroup: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Queues removed from group successfully.",
  },
  groupUpdated: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Group updated successfully.",
  },
  groupsRemovedFromUser: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Groups removed from user successfully.",
  },
  queuesAssignedToUser: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Queues assigned to user successfully.",
  },
  queuesRemovedFromUser: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Queues removed from user successfully.",
  },
  invalidQueuesForUser: {
    statusFlag: false,
    statusCode: 422,
    messageText: "One or more queues are invalid or not accessible via the user's group.",
  },
  s3SignedUrl: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Pre-signed URL generated successfully.",
  },
  logoutSuccess: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Logged out successfully.",
  },

  // ─── Daily Action Entries ──────────────────────────────────────────────────
  dailyActionTicketNotFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "Daily action ticket not found.",
  },
  dailyActionTicketDetailsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Daily action ticket details fetched successfully.",
  },
  authorizationSalesOutstandingFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Authorization sales outstanding fetched successfully.",
  },
  balanceProducerFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Balance producer fetched successfully.",
  },
  servicesPendingBillsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Services pending bills fetched successfully.",
  },
  billPendingFreightsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Bill pending freights fetched successfully.",
  },
  unsoldStocksFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Unsold stocks fetched successfully.",
  },
  dailyActionTicketAttachmentsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Daily action ticket attachments fetched successfully.",
  },
  dailyActionTicketHistoryFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Daily action ticket history fetched successfully.",
  },
} as const satisfies Record<string, MessageConfig>;

export type MessageKey = keyof typeof MESSAGES;
