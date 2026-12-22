import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PAGE_SIZE, type CustomerParams } from "../schemas";
import type { Customer, CustomerList } from "../types";

// Customers have no accounts: `customer_list` groups orders by phone number in
// the database, as the signed-in person, so row level security applies.

type Row = {
  phone: string;
  name: string;
  email: string | null;
  orders: number;
  bought_orders: number;
  bought_xaf: number;
  first_order_at: string;
  last_order_at: string;
  total: number;
};

const toCustomer = (row: Row): Customer => ({
  phone: row.phone,
  name: row.name,
  email: row.email,
  orders: Number(row.orders),
  boughtOrders: Number(row.bought_orders),
  boughtXaf: Number(row.bought_xaf),
  firstOrderAt: row.first_order_at,
  lastOrderAt: row.last_order_at,
});

export async function listCustomers({
  q,
  page,
}: CustomerParams): Promise<CustomerList> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("customer_list", {
    p_q: q,
    p_limit: PAGE_SIZE,
    p_offset: (page - 1) * PAGE_SIZE,
  });
  if (error) throw new Error(`Customers: ${error.message}`);
  return {
    rows: data.map(toCustomer),
    total: Number(data[0]?.total ?? 0),
  };
}

/** One customer by exact phone number, or null if they never ordered. */
export async function getCustomer(phone: string): Promise<Customer | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("customer_list", {
    p_phone: phone,
    p_limit: 1,
  });
  if (error) throw new Error(`Customer: ${error.message}`);
  return data[0] ? toCustomer(data[0]) : null;
}
