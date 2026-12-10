import { createClient } from "@supabase/supabase-js";
import { join } from "node:path";

// Browser tests that need orders write them to the linked development
// project under "E2E Test" names, and delete exactly those afterwards.
process.loadEnvFile(join(process.cwd(), ".env.local"));

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export const db = createClient(SUPABASE_URL, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
});

export const testName = (label: string) =>
  `E2E Test ${label} ${Math.random().toString(36).slice(2, 8)}`;

/** Deletes the named test orders, their rows and their uploaded files. */
export async function deleteTestOrders(names: string[]) {
  if (names.length === 0) return;
  const { data } = await db
    .from("orders")
    .select("id")
    .in("customer_name", names);
  for (const { id } of data ?? []) {
    const { data: files } = await db.storage.from("payment-proofs").list(id);
    if (files?.length) {
      await db.storage
        .from("payment-proofs")
        .remove(files.map((file) => `${id}/${file.name}`));
    }
  }
  await db.from("orders").delete().in("customer_name", names);
}
