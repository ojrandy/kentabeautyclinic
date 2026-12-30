import { describe, expect, it } from "vitest";
import { serviceData } from "./structured-data";

const base = { slug: "gel-nails", name: "Gel nails", priceFrom: false };

describe("serviceData", () => {
  it("has no offer when the page shows no price", () => {
    const data = serviceData(
      { ...base, priceXaf: null },
      "Nails",
      "en",
      "/services/nails",
    );
    expect(data).not.toHaveProperty("offers");
    expect(data).toMatchObject({
      "@type": "Service",
      name: "Gel nails",
      serviceType: "Nails",
      areaServed: { "@type": "City", name: "Buea" },
    });
  });

  it("gives a price, or a minimum price for a starting price", () => {
    const fixed = serviceData(
      { ...base, priceXaf: 5000 },
      "Nails",
      "en",
      "/services/nails",
    );
    expect(fixed).toMatchObject({
      offers: { price: 5000, priceCurrency: "XAF" },
    });
    const from = serviceData(
      { ...base, priceXaf: 5000, priceFrom: true },
      "Nails",
      "fr",
      "/services/nails",
    );
    expect(from).toMatchObject({
      offers: { priceSpecification: { minPrice: 5000, priceCurrency: "XAF" } },
    });
    expect(String((from as { url: string }).url)).toMatch(
      /\/fr\/services\/nails#gel-nails$/,
    );
  });
});
