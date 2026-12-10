import "server-only";
import { unstable_cache } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { MobileMoney } from "../schemas";

/** Tag to revalidate when the owner saves a payment account (4.4). */
export const PAYMENT_ACCOUNTS_TAG = "payment-accounts";

/**
 * Which mobile money methods have an active account. Visitors cannot read
 * the accounts table, so this reads with the secret key and returns the
 * method names only, never a number or name.
 */
export const getActiveMobileMoney = unstable_cache(
  async (): Promise<MobileMoney[]> => {
    const { data, error } = await createSupabaseAdminClient()
      .from("payment_accounts")
      .select("method")
      .eq("active", true);
    if (error) throw new Error(`Payment accounts: ${error.message}`);
    return data.flatMap(({ method }) =>
      method === "mtn_momo" || method === "orange_money" ? [method] : [],
    );
  },
  ["active-mobile-money"],
  { tags: [PAYMENT_ACCOUNTS_TAG], revalidate: 300 },
);
