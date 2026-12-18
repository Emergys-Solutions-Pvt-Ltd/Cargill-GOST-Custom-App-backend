import { describe, expect, it, vi } from "vitest";
import type { AddUserInput, UserListItem } from "./rbac.types.js";

vi.mock("./rbac.model.js", () => ({
  addUserModel: vi.fn(),
  deleteUsersModel: vi.fn(),
  editUserModel: vi.fn(),
  getUsersModel: vi.fn(),
}));

const model = await import("./rbac.model.js");
const { addUserService, deleteUsersService, editUserService, getUsersService } =
  await import("./rbac.service.js");

describe("getUsersService", () => {
  const body = { page: 2, pageSize: 8, sortBy: "createdAt" as const, sortOrder: "desc" as const };

  it.each([
    [0, 0],
    [8, 1],
    [9, 2],
    [40, 5],
  ])("with %d users gives %d pages", async (totalItems, totalPages) => {
    vi.mocked(model.getUsersModel).mockResolvedValue({ rows: [], totalItems });

    const result = await getUsersService(body);

    expect(result.pagination).toEqual({ page: 2, pageSize: 8, totalItems, totalPages });
  });

  it("returns the rows as users and passes the input through", async () => {
    const rows: UserListItem[] = [
      { userGuid: "g", roleCode: "user", userName: "A", email: "a@x.com", phoneNo: null },
    ];
    vi.mocked(model.getUsersModel).mockResolvedValue({ rows, totalItems: 1 });

    const result = await getUsersService({ ...body, search: "a" });

    expect(result.users).toBe(rows);
    expect(model.getUsersModel).toHaveBeenCalledWith({ ...body, search: "a" });
  });
});

describe("pass-through services", () => {
  it("addUserService returns the model result", async () => {
    const input: AddUserInput = {
      role: "user",
      userName: "A",
      email: "a@x.com",
      phoneNo: "1234567",
      createdBy: "b",
    };
    vi.mocked(model.addUserModel).mockResolvedValue({ error: "EMAIL_EXISTS" });

    await expect(addUserService(input)).resolves.toEqual({ error: "EMAIL_EXISTS" });
    expect(model.addUserModel).toHaveBeenCalledWith(input);
  });

  it("editUserService returns the model result", async () => {
    const input = { userGuid: "g", userName: "A", email: "a@x.com", updatedBy: "b" };
    vi.mocked(model.editUserModel).mockResolvedValue({ userGuid: "g" });

    await expect(editUserService(input)).resolves.toEqual({ userGuid: "g" });
    expect(model.editUserModel).toHaveBeenCalledWith(input);
  });

  it("deleteUsersService returns the model result", async () => {
    vi.mocked(model.deleteUsersModel).mockResolvedValue({ error: "LAST_SYSADMIN" });

    await expect(deleteUsersService({ userGuids: ["g"] })).resolves.toEqual({
      error: "LAST_SYSADMIN",
    });
  });
});
