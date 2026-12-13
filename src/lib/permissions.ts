import type { AdminRole } from "./types";

export type PermissionKey =
  | "dashboard:read"
  | "transactions:read"
  | "transactions:cancel"
  | "payments:read"
  | "payments:confirm"
  | "tickets:check"
  | "tickets:redeem"
  | "reports:read"
  | "settings:read"
  | "settings:write"
  | "users:manage"
  | "logs:read";

const ROLE_PERMISSIONS: Record<AdminRole, PermissionKey[]> = {
  SUPER_ADMIN: [
    "dashboard:read",
    "transactions:read",
    "transactions:cancel",
    "payments:read",
    "payments:confirm",
    "tickets:check",
    "tickets:redeem",
    "reports:read",
    "settings:read",
    "settings:write",
    "users:manage",
    "logs:read",
  ],
  KASIR: [
    "dashboard:read",
    "transactions:read",
    "transactions:cancel",
    "payments:read",
    "payments:confirm",
    "tickets:check",
    "reports:read",
  ],
  PETUGAS_PINTU: [
    "dashboard:read",
    "transactions:read",
    "tickets:check",
    "tickets:redeem",
  ],
};

export function hasPermission(role: AdminRole, permission: PermissionKey): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}
