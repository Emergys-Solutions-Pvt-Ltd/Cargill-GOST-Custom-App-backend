import type { RequestHandler } from "express";
import { describe, expect, it, vi } from "vitest";
import { MESSAGES } from "../../constants/message.constants.js";
import { flushPromises, mockNext, mockReq, mockRes } from "../../test/helpers.js";
import type { AuthUser } from "../../types/auth.js";

vi.mock("./rbac.service.js", () => ({
  addUserService: vi.fn(),
  deleteUsersService: vi.fn(),
  editUserService: vi.fn(),
  getUsersService: vi.fn(),
}));

const service = await import("./rbac.service.js");
const { addUser, deleteUsers, editUser, getUsers } = await import("./rbac.controller.js");

const GUID = "11111111-1111-1111-1111-111111111111";

const call = async (handler: RequestHandler, body: unknown, email?: string) => {
  const req = mockReq({ body, ...(email ? { user: { email } as AuthUser } : {}) });
  const { res, sendResponse } = mockRes();
  const next = mockNext();
  handler(req, res, next);
  await flushPromises();
  return { sendResponse, next };
};

describe("addUser", () => {
  const body = { roleCode: "user", userName: "A", email: "a@x.com", phoneNo: "1234567" };

  it("maps roleCode to role, uses the caller's email as createdBy and returns the userGuid", async () => {
    vi.mocked(service.addUserService).mockResolvedValue({ userGuid: GUID });

    const { sendResponse } = await call(addUser, body, "admin@cargill.com");

    expect(service.addUserService).toHaveBeenCalledWith({
      role: "user",
      userName: "A",
      email: "a@x.com",
      phoneNo: "1234567",
      createdBy: "admin@cargill.com",
    });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.userAdded, { userGuid: GUID });
  });

  it("falls back to the test createdBy while auth is disabled", async () => {
    vi.mocked(service.addUserService).mockResolvedValue({ userGuid: GUID });

    await call(addUser, body);

    expect(service.addUserService).toHaveBeenCalledWith(
      expect.objectContaining({ createdBy: "test@gmail.com" }),
    );
  });

  it.each([
    ["EMAIL_EXISTS", MESSAGES.userAlreadyExists],
    ["USER_NAME_EXISTS", MESSAGES.userNameAlreadyExists],
  ] as const)("sends the right message for %s", async (error, message) => {
    vi.mocked(service.addUserService).mockResolvedValue({ error });

    const { sendResponse } = await call(addUser, body);

    expect(sendResponse).toHaveBeenCalledWith(message);
    expect(message.statusCode).toBe(409);
  });

  it("passes a service crash to the error handler", async () => {
    const err = new Error("db down");
    vi.mocked(service.addUserService).mockRejectedValue(err);

    const { next, sendResponse } = await call(addUser, body);

    expect(next).toHaveBeenCalledWith(err);
    expect(sendResponse).not.toHaveBeenCalled();
  });
});

describe("getUsers", () => {
  it("passes only the known fields to the service and returns its result", async () => {
    const result = {
      users: [],
      pagination: { page: 1, pageSize: 8, totalItems: 0, totalPages: 0 },
    };
    vi.mocked(service.getUsersService).mockResolvedValue(result);

    const { sendResponse } = await call(getUsers, {
      search: "a",
      page: 1,
      pageSize: 8,
      sortBy: "email",
      sortOrder: "asc",
    });

    expect(service.getUsersService).toHaveBeenCalledWith({
      search: "a",
      page: 1,
      pageSize: 8,
      sortBy: "email",
      sortOrder: "asc",
    });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.usersFetched, result);
  });
});

describe("editUser", () => {
  const body = { userGuid: GUID, roleCode: "sysadmin", userName: "A", email: "a@x.com" };

  it("passes the caller as updatedBy and requestedBy", async () => {
    vi.mocked(service.editUserService).mockResolvedValue({ userGuid: GUID });

    const { sendResponse } = await call(editUser, body, "admin@cargill.com");

    expect(service.editUserService).toHaveBeenCalledWith({
      userGuid: GUID,
      role: "sysadmin",
      userName: "A",
      email: "a@x.com",
      phoneNo: undefined,
      updatedBy: "admin@cargill.com",
      requestedBy: "admin@cargill.com",
    });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.userUpdated, { userGuid: GUID });
  });

  it("uses the test updatedBy and no requestedBy while auth is disabled", async () => {
    vi.mocked(service.editUserService).mockResolvedValue({ userGuid: GUID });

    await call(editUser, body);

    expect(service.editUserService).toHaveBeenCalledWith(
      expect.objectContaining({ updatedBy: "test@gmail.com", requestedBy: undefined }),
    );
  });

  it.each([
    ["USER_NOT_FOUND", MESSAGES.userNotFound],
    ["EMAIL_EXISTS", MESSAGES.userAlreadyExists],
    ["USER_NAME_EXISTS", MESSAGES.userNameAlreadyExists],
    ["LAST_SYSADMIN", MESSAGES.lastSysadminRoleChange],
    ["CANNOT_EDIT_OWN_EMAIL", MESSAGES.cannotEditOwnEmail],
  ] as const)("sends the right message for %s", async (error, message) => {
    vi.mocked(service.editUserService).mockResolvedValue({ error });

    const { sendResponse } = await call(editUser, body);

    expect(sendResponse).toHaveBeenCalledWith(message);
  });
});

describe("deleteUsers", () => {
  it("passes the caller as requestedBy and returns the delete summary", async () => {
    const result = { deletedCount: 1, deletedUserGuids: [GUID], notFoundUserGuids: [] };
    vi.mocked(service.deleteUsersService).mockResolvedValue(result);

    const { sendResponse } = await call(deleteUsers, { userGuids: [GUID] }, "admin@cargill.com");

    expect(service.deleteUsersService).toHaveBeenCalledWith({
      userGuids: [GUID],
      requestedBy: "admin@cargill.com",
    });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.usersDeleted, result);
  });

  it.each([
    ["USERS_NOT_FOUND", MESSAGES.usersNotFound],
    ["CANNOT_DELETE_SELF", MESSAGES.cannotDeleteSelf],
    ["LAST_SYSADMIN", MESSAGES.lastSysadmin],
  ] as const)("sends the right message for %s", async (error, message) => {
    vi.mocked(service.deleteUsersService).mockResolvedValue({ error });

    const { sendResponse } = await call(deleteUsers, { userGuids: [GUID] });

    expect(sendResponse).toHaveBeenCalledWith(message);
  });
});
