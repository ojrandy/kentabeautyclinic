import type { Locale } from "@/i18n/routing";
import type { EmailContent, EmailOrder } from "./types";

// Fake customers for tests and the preview script. The products and prices
// are from the seeded catalogue (supabase/seed/catalogue.ts), so nothing here
// invents a product; zones are examples.

export function sampleOrder(
  locale: Locale,
  overrides: Partial<EmailOrder> = {},
): EmailOrder {
  const fr = locale === "fr";
  return {
    number: "KBC-000123",
    status: "awaiting_payment",
    customerName: "Test Customer",
    customerPhone: "+237670000000",
    customerEmail: "customer@example.com",
    zone: "Buea",
    address: "Test street, near the test junction\nMolyko",
    note: null,
    method: "mtn_momo",
    items: [
      {
        name: fr ? "Nettoyant visage doux" : "Gentle Face Cleanser",
        size: "100 ml",
        quantity: 2,
        lineTotalXaf: 10000,
      },
      {
        name: fr ? "Coffret visage acné" : "Acne Face Set",
        size: null,
        quantity: 1,
        lineTotalXaf: 22000,
      },
    ],
    subtotalXaf: 32000,
    deliveryFeeXaf: 1000,
    totalXaf: 33000,
    orderLink: `https://example.com/${locale}/order/test-token`,
    deskLink: `https://example.com/${locale}/admin/orders/KBC-000123`,
    ...overrides,
  };
}

/** One example of every template, with its variants. */
export function sampleEmails(
  locale: Locale,
): { name: string; content: EmailContent }[] {
  const order = sampleOrder(locale);
  const quoted = sampleOrder(locale, {
    status: "awaiting_quote",
    deliveryFeeXaf: null,
    totalXaf: null,
    zone: "Douala",
  });
  const cash = sampleOrder(locale, {
    status: "new",
    method: "cash_on_delivery",
  });
  return [
    {
      name: "order-received-customer",
      content: { template: "order-received-customer", order },
    },
    {
      name: "order-received-customer-quote",
      content: { template: "order-received-customer", order: quoted },
    },
    {
      name: "order-received-customer-cash",
      content: { template: "order-received-customer", order: cash },
    },
    {
      name: "order-received-clinic",
      content: {
        template: "order-received-clinic",
        order: { ...order, note: "Please call before you come." },
      },
    },
    {
      name: "payment-proof-clinic",
      content: {
        template: "payment-proof-clinic",
        order: { ...order, status: "payment_review" },
        proof: { transactionId: "MP241215.1234.A56789", method: "mtn_momo" },
      },
    },
    {
      name: "quote-ready",
      content: {
        template: "quote-ready",
        order: {
          ...quoted,
          status: "awaiting_payment",
          deliveryFeeXaf: 3500,
          totalXaf: 35500,
        },
      },
    },
    {
      name: "payment-confirmed",
      content: {
        template: "payment-confirmed",
        order: { ...order, status: "confirmed" },
      },
    },
    {
      name: "payment-rejected",
      content: {
        template: "payment-rejected",
        order,
        reason:
          locale === "fr"
            ? "Le montant reçu ne correspond pas au total."
            : "The amount received does not match the total.",
      },
    },
    ...(["out_for_delivery", "delivered", "cancelled"] as const).map(
      (status) => ({
        name: `order-status-${status}`,
        content: {
          template: "order-status" as const,
          order: { ...order, status },
          status,
        },
      }),
    ),
    {
      name: "payment-account-clinic",
      content: {
        template: "payment-account-clinic",
        change: {
          method: "mtn_momo",
          changedBy: "Test Owner",
          changedAt: "2026-12-15T09:30:00Z",
          before: {
            number: "670000001",
            accountName: "Test Account",
            active: true,
          },
          after: {
            number: "670000002",
            accountName: "Test Account",
            active: true,
          },
        },
        settingsLink: `https://example.com/${locale}/admin/settings`,
      },
    },
    {
      name: "payment-account-clinic-added",
      content: {
        template: "payment-account-clinic",
        change: {
          method: "orange_money",
          changedBy: "Test Owner",
          changedAt: "2026-12-15T09:30:00Z",
          before: null,
          after: {
            number: "690000001",
            accountName: "Test Account",
            active: false,
          },
        },
        settingsLink: `https://example.com/${locale}/admin/settings`,
      },
    },
  ];
}
