import { describe, expect, it } from "vitest";
import type { Service } from "@/types/services";
import { isServiceCategory, servicesByCategory } from "./categories";

const service = (slug: string, category: Service["category"]) =>
  ({ id: slug, slug, category, name: { en: slug, fr: slug } }) as Service;

describe("servicesByCategory", () => {
  it("keeps the menu order and leaves out empty categories", () => {
    const groups = servicesByCategory([
      service("braids", "hair"),
      service("gel", "nails"),
      service("wigs", "hair"),
    ]);
    expect(groups.map((group) => group.category)).toEqual(["hair", "nails"]);
    expect(groups[0]?.items.map((item) => item.slug)).toEqual([
      "braids",
      "wigs",
    ]);
  });
});

describe("isServiceCategory", () => {
  it("accepts only the four categories", () => {
    expect(isServiceCategory("spa-massage")).toBe(true);
    expect(isServiceCategory("tattoos")).toBe(false);
  });
});
