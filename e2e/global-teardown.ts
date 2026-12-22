import {
  db,
  deleteTestAccounts,
  deleteTestCatalogue,
  deleteTestOrders,
  deleteTestSettings,
} from "./db";

/**
 * A safety net after every run: removes any order, product, set, payment
 * account, delivery zone or dashboard login a test left behind, for example
 * when a cleanup hook timed out. Only rows named "E2E Test …" and logins whose
 * address starts with "e2e-".
 */
export default async function globalTeardown() {
  const { data, error } = await db
    .from("orders")
    .select("customer_name")
    // The overview test names one "=E2E Test …" to check the CSV export.
    .or("customer_name.like.E2E Test %,customer_name.like.=E2E Test %");
  if (error) throw error;
  await deleteTestOrders([...new Set(data.map((row) => row.customer_name))]);
  // After the orders: a product an order still points at cannot be deleted.
  await deleteTestCatalogue();
  await deleteTestSettings();

  const { data: users, error: usersError } = await db.auth.admin.listUsers({
    perPage: 1000,
  });
  if (usersError) throw usersError;
  await deleteTestAccounts(
    users.users
      .filter((user) => user.email?.startsWith("e2e-"))
      .map((user) => user.id),
  );
}
