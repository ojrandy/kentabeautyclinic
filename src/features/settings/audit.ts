/**
 * Turns audit log rows (whole rows before and after, as JSON) into what a
 * person reads: which thing changed, and each field from its old value to its
 * new one. Wording and value formatting happen in the component.
 */

export const AUDIT_AREAS = {
  payments: ["payment_accounts"],
  delivery: ["delivery_zones"],
  clinic: ["site_settings"],
  staff: ["profiles"],
  prices: ["product_variants", "sets", "services"],
} as const;
export type AuditArea = keyof typeof AUDIT_AREAS;
export type AuditEntity = (typeof AUDIT_AREAS)[AuditArea][number];

export function isAuditArea(value: unknown): value is AuditArea {
  return typeof value === "string" && Object.hasOwn(AUDIT_AREAS, value);
}

/** The fields shown for each table, in reading order. Others are left out. */
export const AUDIT_FIELDS: Record<AuditEntity, readonly string[]> = {
  payment_accounts: ["number", "account_name", "active"],
  delivery_zones: [
    "name_en",
    "name_fr",
    "mode",
    "fee_xaf",
    "cod_allowed",
    "active",
    "sort_order",
  ],
  site_settings: [
    "order_email",
    "whatsapp_numbers",
    "announcement_en",
    "announcement_fr",
  ],
  profiles: ["full_name", "role", "active"],
  product_variants: ["price_xaf"],
  sets: ["price_xaf"],
  services: ["price_xaf"],
};

export function isAuditEntity(value: string): value is AuditEntity {
  return Object.hasOwn(AUDIT_FIELDS, value);
}

export type AuditValue = string | number | boolean | string[] | null;

export type AuditChange = {
  field: string;
  before: AuditValue;
  after: AuditValue;
};

type Json = Record<string, unknown> | null;

function value(row: Json, field: string): AuditValue {
  const raw = row?.[field];
  if (raw === undefined || raw === null || raw === "") return null;
  if (
    typeof raw === "string" ||
    typeof raw === "number" ||
    typeof raw === "boolean"
  ) {
    return raw;
  }
  if (Array.isArray(raw)) return raw.map(String);
  return JSON.stringify(raw);
}

const same = (a: AuditValue, b: AuditValue) =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * The shown fields that differ. A new row lists what it was created with; a
 * deleted row lists what it held.
 */
export function auditChanges(
  entity: AuditEntity,
  before: Json,
  after: Json,
): AuditChange[] {
  return AUDIT_FIELDS[entity].flatMap((field) => {
    const old = value(before, field);
    const now = value(after, field);
    if (same(old, now)) return [];
    return [{ field, before: old, after: now }];
  });
}

/** Whether every change is a place in the list, so it reads as a move. */
export function isReorder(changes: AuditChange[]) {
  return (
    changes.length > 0 && changes.every((change) => change.field === "sort_order")
  );
}

/** The ids a page of entries needs names for. */
export function namesNeeded(
  rows: { entity: string; actor_id: string | null; before: Json; after: Json }[],
) {
  const actors = new Set<string>();
  const products = new Set<string>();
  for (const row of rows) {
    if (row.actor_id) actors.add(row.actor_id);
    if (row.entity === "product_variants") {
      const id = (row.after ?? row.before)?.product_id;
      if (typeof id === "string") products.add(id);
    }
  }
  return { actors: [...actors], products: [...products] };
}
