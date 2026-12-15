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
  userNotFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "User not found.",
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
} as const satisfies Record<string, MessageConfig>;

export type MessageKey = keyof typeof MESSAGES;
