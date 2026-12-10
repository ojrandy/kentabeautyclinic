import { db, deleteTestOrders } from "./db";

/**
 * A safety net after every run: removes any order a test left behind, for
 * example when a cleanup hook timed out. Only orders named "E2E Test …".
 */
export default async function globalTeardown() {
  const { data, error } = await db
    .from("orders")
    .select("customer_name")
    .like("customer_name", "E2E Test %");
  if (error) throw error;
  await deleteTestOrders([...new Set(data.map((row) => row.customer_name))]);
}
