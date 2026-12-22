import { searchTerm } from "@/lib/validation/search";

export const PAGE_SIZE = 20;

export type CustomerParams = { q: string; page: number };

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export function parseCustomerParams(params: Params): CustomerParams {
  const page = Number.parseInt(one(params.page) ?? "1", 10);
  return {
    q: searchTerm(one(params.q)),
    page: Number.isSafeInteger(page) && page > 0 ? Math.min(page, 10_000) : 1,
  };
}

export function customersHref({ q, page }: Partial<CustomerParams>) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (page && page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/customers?${query}` : "/admin/customers";
}

/**
 * A customer's page is their phone number without the plus, which keeps the
 * address free of characters that need escaping: /admin/customers/237675527368.
 */
export const customerHref = (phone: string) =>
  `/admin/customers/${phone.replace(/\D/g, "")}`;

/** The E.164 number from a customer page address, or null. */
export function phoneFromParam(param: string) {
  return /^[1-9]\d{7,14}$/.test(param) ? `+${param}` : null;
}
