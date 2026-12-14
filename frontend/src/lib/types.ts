export type UserStatus = "pending" | "active" | "suspended";

/** Who stands above whom: super > admin > agent > customer */
export type Tier = "super" | "admin" | "agent" | "customer";

/** The signed-in user, from GET /auth/me. */
export interface Me {
  id: number;
  email: string;
  phone: string | null;
  fullName: string;
  /** The branch a staff member works at; null for head office and customers */
  branchId: number | null;
  branchName: string | null;
  roles: string[];
  permissions: string[];
  /** The highest tier among the user's roles */
  tier: Tier;
}

export interface RoleRef {
  id: number;
  name: string;
  tier: Tier;
  isActive: boolean;
}

export interface User {
  id: number;
  email: string;
  phone: string | null;
  fullName: string;
  status: UserStatus;
  lastLoginAt: string | null;
  createdAt: string;
  deletedAt: string | null;
  roles: RoleRef[];
  branchId: number | null;
  branchName: string | null;
  /** Only on GET /admin/users/:id */
  permissions?: string[];
}

export interface Paged {
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface UserList extends Paged {
  users: User[];
}

export interface Role {
  id: number;
  name: string;
  description: string | null;
  tier: Tier;
  isSystem: boolean;
  isActive: boolean;
  createdAt: string;
  deletedAt: string | null;
  userCount: number;
  /** Only on the list endpoint */
  permissionIds?: number[];
}

export interface Permission {
  id: number;
  name: string;
  module: string;
  description: string | null;
  /** The staff tiers that may hold it (empty for self-service ones) */
  tiers?: Tier[];
  /** Self-service: a customer's own records */
  own?: boolean;
}

// ── Files ──────────────────────────────────────────────

/** A file sent with a report or one of its updates. */
export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  isImage: boolean;
  isVideo?: boolean;
  url: string;
}
