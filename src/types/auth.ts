export type Role = 'Admin' | 'User';

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: Role;
  /** Module codes the user may access (DAT, SSPT, PTP, BILL, LSG, ADJ, AFP, RT). */
  assignedApps: string[];
}
