/** UI languages of the EN/ES toggle. Stored lowercase in tbl_gost_app_user.col_language. */
export const LANGUAGES = ["en", "es"] as const;
export type Language = (typeof LANGUAGES)[number];

/** Row returned by the user-profile queries in auth.model. */
export interface UserProfileRow {
  userId: string;
  userName: string;
  roleCode: string;
  roleName: string;
  departmentId: string | null;
  departmentCode: string | null;
  departmentName: string | null;
  /** col_language: the UI language the user last chose ("en" for new users) */
  language: Language;
}

/** Profile returned to the client by POST /auth/verify-access. */
export interface UserProfile extends UserProfileRow {
  appType: string;
}

/** Body of POST /auth/update-language. */
export interface UpdateLanguageBody {
  language: Language;
}

/** Data returned by POST /auth/update-language. */
export interface LanguagePreference {
  language: Language;
}
