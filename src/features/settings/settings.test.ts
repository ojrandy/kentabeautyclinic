import { describe, expect, it } from "vitest";
import { auditChanges, isAuditArea, isReorder, namesNeeded } from "./audit";
import {
  clinicSchema,
  fieldErrors,
  normaliseMobileMoney,
  paymentAccountSchema,
  zoneSchema,
} from "./schemas";

describe("normaliseMobileMoney", () => {
  it.each([
    ["675527368", "675527368"],
    ["6 75 52 73 68", "675527368"],
    ["+237 675 527 368", "675527368"],
    ["00237690000000", "690000000"],
  ])("reads %s", (input, expected) => {
    expect(normaliseMobileMoney(input)).toBe(expected);
  });

  it.each(["233000000", "67552736", "+33612345678", "MOMO-123", ""])(
    "refuses %s",
    (input) => {
      expect(normaliseMobileMoney(input)).toBeNull();
    },
  );
});

describe("paymentAccountSchema", () => {
  it("stores the nine digits and a trimmed name", () => {
    expect(
      paymentAccountSchema.parse({
        method: "mtn_momo",
        number: "+237 675 527 368",
        accountName: "  Kenta Beauty ",
        active: true,
      }),
    ).toEqual({
      method: "mtn_momo",
      number: "675527368",
      accountName: "Kenta Beauty",
      active: true,
    });
  });

  it("refuses cash on delivery and names the bad fields", () => {
    const result = paymentAccountSchema.safeParse({
      method: "cash_on_delivery",
      number: "12",
      accountName: " ",
      active: true,
    });
    expect(result.success).toBe(false);
    expect(fieldErrors(result.error!)).toMatchObject({
      number: "momoNumber",
      accountName: "required",
    });
  });
});

describe("zoneSchema", () => {
  const zone = {
    nameEn: "Limbe",
    nameFr: "Limbé",
    mode: "fixed" as const,
    fee: "1 500",
    codAllowed: true,
    active: true,
  };

  it("reads a fee written with spaces", () => {
    expect(zoneSchema.parse(zone).fee).toBe(1500);
  });

  it("needs a fee for a fixed zone; an empty field is not 0", () => {
    const result = zoneSchema.safeParse({ ...zone, fee: "" });
    expect(fieldErrors(result.error!)).toEqual({ fee: "fee" });
  });

  it("accepts free delivery", () => {
    expect(zoneSchema.parse({ ...zone, fee: "0" }).fee).toBe(0);
  });

  it("drops the fee and cash on delivery from a quoted zone", () => {
    expect(zoneSchema.parse({ ...zone, mode: "quote" })).toMatchObject({
      fee: null,
      codAllowed: false,
    });
  });

  it.each(["-500", "1.5", "99999999"])("refuses the fee %s", (fee) => {
    expect(zoneSchema.safeParse({ ...zone, fee }).success).toBe(false);
  });
});

describe("clinicSchema", () => {
  const clinic = {
    orderEmail: "orders@example.com",
    whatsapp: ["675 527 368", ""],
    announcementEn: "",
    announcementFr: "",
  };

  it("stores WhatsApp numbers in E.164 and drops empty rows", () => {
    expect(clinicSchema.parse(clinic).whatsapp).toEqual(["+237675527368"]);
  });

  it("allows no order email", () => {
    expect(clinicSchema.parse({ ...clinic, orderEmail: "" }).orderEmail).toBe(
      "",
    );
  });

  it("names a bad email, a bad number and a repeated number", () => {
    const result = clinicSchema.safeParse({
      ...clinic,
      orderEmail: "orders",
      whatsapp: ["675527368", "12", "+237675527368"],
    });
    expect(fieldErrors(result.error!)).toEqual({
      orderEmail: "email",
      "whatsapp.1": "phone",
      "whatsapp.2": "duplicatePhone",
    });
    const repeated = clinicSchema.safeParse({
      ...clinic,
      whatsapp: ["675527368", "", "+237675527368"],
    });
    expect(fieldErrors(repeated.error!)).toEqual({
      "whatsapp.2": "duplicatePhone",
    });
  });

  it("needs the announcement in both languages or neither", () => {
    const result = clinicSchema.safeParse({
      ...clinic,
      announcementEn: "Closed on Monday",
    });
    expect(fieldErrors(result.error!)).toEqual({
      announcementFr: "announcementBoth",
    });
  });

  it("limits the announcement to one line's length", () => {
    const long = "a".repeat(161);
    expect(
      clinicSchema.safeParse({
        ...clinic,
        announcementEn: long,
        announcementFr: long,
      }).success,
    ).toBe(false);
  });
});

describe("auditChanges", () => {
  it("lists only the shown fields that changed", () => {
    expect(
      auditChanges(
        "payment_accounts",
        {
          id: "a",
          number: "670000001",
          account_name: "Kenta",
          active: true,
          updated_at: "1",
        },
        {
          id: "a",
          number: "670000002",
          account_name: "Kenta",
          active: true,
          updated_at: "2",
        },
      ),
    ).toEqual([{ field: "number", before: "670000001", after: "670000002" }]);
  });

  it("lists what a new row was created with", () => {
    expect(
      auditChanges("profiles", null, {
        full_name: "Ama",
        role: "staff",
        active: true,
      }),
    ).toEqual([
      { field: "full_name", before: null, after: "Ama" },
      { field: "role", before: null, after: "staff" },
      { field: "active", before: null, after: true },
    ]);
  });

  it("compares lists by their contents", () => {
    const row = { whatsapp_numbers: ["+237675527368"] };
    expect(auditChanges("site_settings", row, { ...row })).toEqual([]);
    expect(
      auditChanges("site_settings", row, {
        whatsapp_numbers: ["+237675527368", "+237690000000"],
      }),
    ).toHaveLength(1);
  });

  it("treats an empty text as no value", () => {
    expect(
      auditChanges(
        "site_settings",
        { announcement_en: null },
        { announcement_en: "" },
      ),
    ).toEqual([]);
  });

  it("knows a move in the list", () => {
    const changes = auditChanges(
      "delivery_zones",
      { sort_order: 1 },
      { sort_order: 2 },
    );
    expect(isReorder(changes)).toBe(true);
    expect(isReorder([])).toBe(false);
  });
});

describe("namesNeeded", () => {
  it("collects people and the products of changed sizes", () => {
    expect(
      namesNeeded([
        {
          entity: "product_variants",
          actor_id: "p1",
          before: { product_id: "x" },
          after: { product_id: "x" },
        },
        { entity: "profiles", actor_id: "p1", before: null, after: {} },
        { entity: "site_settings", actor_id: null, before: {}, after: {} },
      ]),
    ).toEqual({ actors: ["p1"], products: ["x"] });
  });
});

describe("isAuditArea", () => {
  it("accepts the filters and nothing else", () => {
    expect(isAuditArea("payments")).toBe(true);
    expect(isAuditArea("toString")).toBe(false);
    expect(isAuditArea(undefined)).toBe(false);
  });
});
