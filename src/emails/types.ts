import type { Locale } from "@/i18n/routing";
import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];
export type EmailTemplate = Enums["email_template"];
export type PaymentMethod = Enums["payment_method"];
export type OrderStatus = Enums["order_status"];

/** What every order email can show, already in the email's language. */
export type EmailOrder = {
  number: string;
  status: OrderStatus;
  customerName: string;
  /** E.164. */
  customerPhone: string;
  customerEmail: string | null;
  zone: string;
  address: string;
  note: string | null;
  method: PaymentMethod;
  items: {
    name: string;
    /** Null for a set. */
    size: string | null;
    quantity: number;
    lineTotalXaf: number;
  }[];
  subtotalXaf: number;
  deliveryFeeXaf: number | null;
  totalXaf: number | null;
  /** The customer's private order page. */
  orderLink: string;
  /** The order in the dashboard. */
  deskLink: string;
};

export type PaymentAccountState = {
  number: string;
  accountName: string;
  active: boolean;
};

export type EmailContent =
  | { template: "order-received-customer"; order: EmailOrder }
  | { template: "order-received-clinic"; order: EmailOrder }
  | {
      template: "payment-proof-clinic";
      order: EmailOrder;
      proof: { transactionId: string; method: PaymentMethod };
    }
  | { template: "quote-ready"; order: EmailOrder }
  | { template: "payment-confirmed"; order: EmailOrder }
  | { template: "payment-rejected"; order: EmailOrder; reason: string }
  | {
      template: "order-status";
      order: EmailOrder;
      status: "out_for_delivery" | "delivered" | "cancelled";
    }
  | {
      template: "payment-account-clinic";
      change: {
        method: Exclude<PaymentMethod, "cash_on_delivery">;
        changedBy: string;
        changedAt: string;
        before: PaymentAccountState | null;
        after: PaymentAccountState;
      };
      settingsLink: string;
    };

export type EmailContext = {
  locale: Locale;
  /** The clinic's WhatsApp number for questions, E.164. */
  whatsapp: string;
  /** Set outside production: who the email was meant for. */
  testFor?: string | null;
};

export type RenderedEmail = { subject: string; html: string; text: string };
