import { describe, expect, it } from "vitest";
import {
  customerHref,
  customersHref,
  parseCustomerParams,
  phoneFromParam,
} from "./schemas";

describe("customer addresses", () => {
  it("reads the search and page, cleaning both", () => {
    expect(parseCustomerParams({})).toEqual({ q: "", page: 1 });
    expect(parseCustomerParams({ q: ' Awa"),x ', page: "3" })).toEqual({
      q: "Awa x",
      page: 3,
    });
    expect(parseCustomerParams({ page: "-2" }).page).toBe(1);
  });

  it("keeps only what differs from the default", () => {
    expect(customersHref({})).toBe("/admin/customers");
    expect(customersHref({ q: "awa", page: 2 })).toBe(
      "/admin/customers?q=awa&page=2",
    );
  });

  it("puts the phone in the address without the plus, and back", () => {
    expect(customerHref("+237675527368")).toBe("/admin/customers/237675527368");
    expect(phoneFromParam("237675527368")).toBe("+237675527368");
    expect(phoneFromParam("0237")).toBeNull();
    expect(phoneFromParam("+237675527368")).toBeNull();
    expect(phoneFromParam("237675527368; drop")).toBeNull();
  });
});
