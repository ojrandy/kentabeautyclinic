import type { StaffRole } from "./types";

export type AdminSection =
  | "overview"
  | "orders"
  | "products"
  | "services"
  | "customers"
  | "settings"
  | "staff";

type NavItem = { section: AdminSection; href: string; role: StaffRole };

// Owner sections are left out of a staff member's menu, and their pages call
// requireOwner as well, so typing the address gives a 404.
export const ADMIN_NAV: readonly NavItem[] = [
  { section: "overview", href: "/admin", role: "staff" },
  { section: "orders", href: "/admin/orders", role: "staff" },
  { section: "products", href: "/admin/products", role: "staff" },
  { section: "services", href: "/admin/services", role: "staff" },
  { section: "customers", href: "/admin/customers", role: "staff" },
  { section: "settings", href: "/admin/settings", role: "owner" },
  { section: "staff", href: "/admin/staff", role: "owner" },
];

export function navFor(role: StaffRole) {
  return ADMIN_NAV.filter((item) => role === "owner" || item.role === "staff");
}

/** The overview matches only itself; every other section owns its subpages. */
export function isCurrent(href: string, pathname: string) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}
