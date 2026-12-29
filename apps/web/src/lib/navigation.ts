
import { can, type Permission, type Role } from "@sealquote/domain";

export const NAV: { href: string; label: string; permission?: Permission }[] = [
  { href: "/terminal", label: "Terminal" },
  { href: "/rfqs/new", label: "New RFQ", permission: "rfq:create" },
  { href: "/maker", label: "Maker desk", permission: "rfq:commit" },
  { href: "/collateral", label: "Collateral" },
  { href: "/risk", label: "Risk" },
  { href: "/analytics", label: "Analytics", permission: "analytics:read" },
  { href: "/settings", label: "Settings" },
  { href: "/developers", label: "Developers" },
  { href: "/testnet", label: "Testnet console" },
];

export function navigationFor(role: Role | null | undefined) {
  return NAV.filter((item) => !item.permission || Boolean(role && can(role, item.permission)));
}
