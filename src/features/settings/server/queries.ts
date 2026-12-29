import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  AUDIT_AREAS,
  auditChanges,
  isAuditEntity,
  namesNeeded,
  type AuditArea,
  type AuditChange,
  type AuditEntity,
} from "../audit";
import { MOBILE_MONEY, type MobileMoneyMethod } from "../schemas";

// Every read runs as the signed-in owner, so row level security applies.
// Pages call requireOwner first.

export type PaymentAccountRow = {
  method: MobileMoneyMethod;
  number: string;
  accountName: string;
  active: boolean;
  updatedAt: string;
};

/** The account each method uses: its active row, or else its newest. */
export async function getPaymentAccounts(): Promise<
  Record<MobileMoneyMethod, PaymentAccountRow | null>
> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("payment_accounts")
    .select("method, number, account_name, active, updated_at")
    .order("active", { ascending: false })
    .order("updated_at", { ascending: false });
  if (error) throw new Error(`Payment accounts: ${error.message}`);

  const accounts = { mtn_momo: null, orange_money: null } as Record<
    MobileMoneyMethod,
    PaymentAccountRow | null
  >;
  for (const row of data) {
    const method = MOBILE_MONEY.find((known) => known === row.method);
    if (!method || accounts[method]) continue;
    accounts[method] = {
      method,
      number: row.number,
      accountName: row.account_name,
      active: row.active,
      updatedAt: row.updated_at,
    };
  }
  return accounts;
}

export type ZoneRow = {
  id: string;
  nameEn: string;
  nameFr: string;
  mode: "fixed" | "quote";
  feeXaf: number | null;
  codAllowed: boolean;
  active: boolean;
  updatedAt: string;
};

export async function listZones(): Promise<ZoneRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("delivery_zones")
    .select(
      "id, name_en, name_fr, mode, fee_xaf, cod_allowed, active, updated_at",
    )
    .order("sort_order")
    .order("created_at");
  if (error) throw new Error(`Delivery zones: ${error.message}`);
  return data.map((row) => ({
    id: row.id,
    nameEn: row.name_en,
    nameFr: row.name_fr,
    mode: row.mode,
    feeXaf: row.fee_xaf,
    codAllowed: row.cod_allowed,
    active: row.active,
    updatedAt: row.updated_at,
  }));
}

export type ClinicRow = {
  orderEmail: string;
  whatsapp: string[];
  announcementEn: string;
  announcementFr: string;
  updatedAt: string;
};

export async function getClinicSettings(): Promise<ClinicRow> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("site_settings")
    .select(
      "order_email, whatsapp_numbers, announcement_en, announcement_fr, updated_at",
    )
    .single();
  if (error) throw new Error(`Site settings: ${error.message}`);
  return {
    orderEmail: data.order_email ?? "",
    whatsapp: data.whatsapp_numbers,
    announcementEn: data.announcement_en ?? "",
    announcementFr: data.announcement_fr ?? "",
    updatedAt: data.updated_at,
  };
}

export const AUDIT_PAGE_SIZE = 30;

export type AuditEntry = {
  id: string;
  createdAt: string;
  action: "insert" | "update" | "delete";
  entity: AuditEntity;
  /** Who did it; null for the system (seed, migrations, the server). */
  actor: string | null;
  /** The thing that changed, in both languages where it has two names. */
  subject: { en: string; fr: string } | null;
  /** For payment accounts, the method; for profiles, nothing. */
  method: string | null;
  changes: AuditChange[];
};

type Json = Record<string, unknown> | null;
const asJson = (value: unknown): Json =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
const textOf = (row: Json, field: string) => {
  const value = row?.[field];
  return typeof value === "string" ? value : null;
};

function subjectOf(
  entity: AuditEntity,
  row: Json,
  products: Map<string, { en: string; fr: string }>,
): AuditEntry["subject"] {
  switch (entity) {
    case "delivery_zones":
    case "sets":
    case "services": {
      const en = textOf(row, "name_en");
      return en ? { en, fr: textOf(row, "name_fr") ?? en } : null;
    }
    case "profiles": {
      const name = textOf(row, "full_name");
      return name ? { en: name, fr: name } : null;
    }
    case "product_variants": {
      const product = products.get(textOf(row, "product_id") ?? "");
      const sizeEn = textOf(row, "size_label_en") ?? "";
      const sizeFr = textOf(row, "size_label_fr") ?? sizeEn;
      return product
        ? { en: `${product.en}, ${sizeEn}`, fr: `${product.fr}, ${sizeFr}` }
        : { en: sizeEn, fr: sizeFr };
    }
    default:
      return null;
  }
}

/** One page of the audit log, newest first, with names instead of ids. */
export async function listAudit({
  area,
  page,
}: {
  area: AuditArea | null;
  page: number;
}): Promise<{ entries: AuditEntry[]; total: number }> {
  const supabase = await createSupabaseServerClient();
  const from = (page - 1) * AUDIT_PAGE_SIZE;
  const entities: readonly string[] = area
    ? AUDIT_AREAS[area]
    : Object.values(AUDIT_AREAS).flat();
  const { data, error, count } = await supabase
    .from("audit_log")
    .select("id, actor_id, action, entity, before, after, created_at", {
      count: "exact",
    })
    .in("entity", entities)
    .order("created_at", { ascending: false })
    .range(from, from + AUDIT_PAGE_SIZE - 1);
  if (error) throw new Error(`Audit log: ${error.message}`);

  const rows = data.map((row) => ({
    ...row,
    before: asJson(row.before),
    after: asJson(row.after),
  }));
  const needed = namesNeeded(rows);
  const [people, products] = await Promise.all([
    needed.actors.length
      ? supabase.from("profiles").select("id, full_name").in("id", needed.actors)
      : Promise.resolve({ data: [], error: null }),
    needed.products.length
      ? supabase
          .from("products")
          .select("id, name_en, name_fr")
          .in("id", needed.products)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (people.error) throw new Error(`Audit names: ${people.error.message}`);
  if (products.error) {
    throw new Error(`Audit products: ${products.error.message}`);
  }
  const names = new Map(
    (people.data ?? []).map((person) => [person.id, person.full_name]),
  );
  const productNames = new Map(
    (products.data ?? []).map((product) => [
      product.id,
      { en: product.name_en, fr: product.name_fr ?? product.name_en },
    ]),
  );

  const entries = rows.flatMap((row): AuditEntry[] => {
    if (!isAuditEntity(row.entity)) return [];
    const action =
      row.action === "insert" || row.action === "delete"
        ? row.action
        : "update";
    const current = row.after ?? row.before;
    return [
      {
        id: row.id,
        createdAt: row.created_at,
        action,
        entity: row.entity,
        actor: row.actor_id ? (names.get(row.actor_id) ?? null) : null,
        subject: subjectOf(row.entity, current, productNames),
        method: textOf(current, "method"),
        changes: auditChanges(row.entity, row.before, row.after),
      },
    ];
  });
  return { entries, total: count ?? entries.length };
}
