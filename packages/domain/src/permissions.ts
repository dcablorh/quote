import { DomainError } from "./errors";
import type { Role } from "./schemas";

export type Permission =
  | "rfq:create"
  | "rfq:cancel"
  | "rfq:finalize"
  | "rfq:settle"
  | "rfq:expire"
  | "rfq:refund"
  | "rfq:commit"
  | "rfq:reveal"
  | "rfq:read"
  | "collateral:deposit"
  | "settings:manage"
  | "risk:manage"
  | "analytics:read"
  | "api:manage";

const MATRIX: Record<Role, Permission[]> = {
  admin: [
    "rfq:create",
    "rfq:cancel",
    "rfq:finalize",
    "rfq:settle",
    "rfq:expire",
    "rfq:refund",
    "rfq:read",
    "collateral:deposit",
    "settings:manage",
    "risk:manage",
    "analytics:read",
    "api:manage",
  ],
  trader: ["rfq:create", "rfq:cancel", "rfq:finalize", "rfq:settle", "rfq:expire", "rfq:refund", "rfq:read", "collateral:deposit", "analytics:read"],
  risk: ["rfq:read", "risk:manage", "analytics:read", "rfq:cancel", "rfq:expire", "rfq:refund"],
  approver: ["rfq:read", "rfq:settle", "rfq:finalize", "analytics:read", "risk:manage"],
  maker: ["rfq:read", "rfq:commit", "rfq:reveal", "collateral:deposit"],
};

export function can(role: Role, permission: Permission): boolean {
  return MATRIX[role].includes(permission);
}

export function requirePermission(role: Role, permission: Permission): void {
  if (!can(role, permission)) {
    throw new DomainError("FORBIDDEN", `role ${role} lacks permission ${permission}`, 403);
  }
}

export function permissionsFor(role: Role): Permission[] {
  return [...MATRIX[role]];
}
