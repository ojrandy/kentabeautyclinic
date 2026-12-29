import { describe, expect, it } from "vitest";
import { isCurrent, navFor } from "./nav";

describe("navFor", () => {
  it("leaves the owner sections out of a staff member's menu", () => {
    const sections = navFor("staff").map((item) => item.section);
    expect(sections).toEqual([
      "overview",
      "orders",
      "products",
      "services",
      "customers",
    ]);
  });

  it("gives the owner every section", () => {
    const sections = navFor("owner").map((item) => item.section);
    expect(sections).toContain("settings");
    expect(sections).toContain("staff");
  });
});

describe("isCurrent", () => {
  it("matches the overview only on itself", () => {
    expect(isCurrent("/admin", "/admin")).toBe(true);
    expect(isCurrent("/admin", "/admin/orders")).toBe(false);
  });

  it("keeps a section current on its subpages, not on look-alikes", () => {
    expect(isCurrent("/admin/orders", "/admin/orders/KBC-000041")).toBe(true);
    expect(isCurrent("/admin/staff", "/admin/staffing")).toBe(false);
  });
});
