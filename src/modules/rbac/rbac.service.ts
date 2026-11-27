import { addUserModel, deleteUsersModel, editUserModel, getUsersModel } from "./rbac.model.js";
import type {
  AddUserInput,
  AddUserResult,
  DeleteUsersInput,
  DeleteUsersResult,
  EditUserInput,
  EditUserResult,
  GetUsersBody,
  GetUsersResult,
} from "./rbac.types.js";

/** Creates a user (sysadmin or user) from the "Add New User" form. */
export const addUserService = async (input: AddUserInput): Promise<AddUserResult> =>
  addUserModel(input);

/** One page of the users table, with pagination info for the footer ("1 – 8 of 40 items"). */
export const getUsersService = async (input: GetUsersBody): Promise<GetUsersResult> => {
  const { rows, totalItems } = await getUsersModel(input);

  return {
    users: rows,
    pagination: {
      page: input.page,
      pageSize: input.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / input.pageSize),
    },
  };
};

/** Partially updates a user. Only fields present in payload are considered. */
export const editUserService = async (input: EditUserInput): Promise<EditUserResult> =>
  editUserModel(input);

/** Hard-deletes the selected users (see deleteUsersModel for the safety rules). */
export const deleteUsersService = async (input: DeleteUsersInput): Promise<DeleteUsersResult> =>
  deleteUsersModel(input);
