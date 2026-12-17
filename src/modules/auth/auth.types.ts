/** UI languages of the EN/ES toggle. Stored lowercase in tbl_gost_app_user.col_language. */
export const LANGUAGES = ["en", "es"] as const;
export type Language = (typeof LANGUAGES)[number];

/** Profile returned by POST /auth/verify-access (one row of the user-profile query). */
export interface UserProfileRow {
  userId: string;
  userName: string;
  roleCode: string;
  roleName: string;
  /** col_language: the UI language the user last chose ("en" for new users) */
  language: Language;
}

/** Body of POST /auth/update-language. */
export interface UpdateLanguageBody {
  language: Language;
}

/** Data returned by POST /auth/update-language. */
export interface LanguagePreference {
  language: Language;
}
