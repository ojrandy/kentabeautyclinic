import type { Locale } from "@/i18n/routing";
import type { Database } from "@/types/database";
import type { OrderStatus, PaymentMethod, StatusCounts } from "./statuses";

export type ProofStatus = Database["public"]["Enums"]["proof_status"];
export type EventType = Database["public"]["Enums"]["order_event_type"];

export type OrderRow = {
  id: string;
  number: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  totalXaf: number | null;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
};

export type OrderList = {
  rows: OrderRow[];
  total: number;
  counts: StatusCounts;
};

export type DeskProof = {
  id: string;
  method: PaymentMethod;
  transactionId: string;
  status: ProofStatus;
  rejectionReason: string | null;
  createdAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
};

/** Other proofs with the same transaction ID and method. */
export type ProofReuse = { orderNumber: string; status: ProofStatus };

export type DeskEvent = {
  id: string;
  type: EventType;
  toStatus: OrderStatus | null;
  note: string | null;
  createdAt: string;
  /** A colleague's name; null when the customer or the system did it. */
  actor: string | null;
};

export type EmailStatus = Database["public"]["Enums"]["email_status"];
export type EmailTemplate = Database["public"]["Enums"]["email_template"];

export type DeskEmail = {
  id: string;
  template: EmailTemplate;
  /** Null for clinic emails, which go to the current order address. */
  recipient: string | null;
  status: EmailStatus;
  attempts: number;
  /** Why the last attempt failed, in words staff can act on. */
  problem: "no_clinic_address" | "refused" | "other" | null;
  sentAt: string | null;
  createdAt: string;
};

export type DeskOrder = {
  id: string;
  number: string;
  status: OrderStatus;
  createdAt: string;
  locale: Locale;
  customer: { name: string; phone: string; email: string | null };
  zone: { en: string; fr: string };
  deliveryMode: "fixed" | "quote";
  address: string;
  customerNote: string | null;
  paymentMethod: PaymentMethod;
  subtotalXaf: number;
  deliveryFeeXaf: number | null;
  totalXaf: number | null;
  items: {
    id: string;
    name: { en: string; fr: string };
    size: { en: string; fr: string } | null;
    unitPriceXaf: number;
    quantity: number;
    lineTotalXaf: number;
  }[];
  /** Newest first. */
  proofs: DeskProof[];
  pendingProof: {
    proof: DeskProof;
    /** A 60-second link to the screenshot, or null if it could not be made. */
    screenshotUrl: string | null;
    reuses: ProofReuse[];
  } | null;
  /** The clinic's account the customer should have paid into. */
  account: { number: string; accountName: string } | null;
  /** Oldest first. */
  events: DeskEvent[];
  /** The customer's private order page. */
  orderLink: string;
  /** A ready message in the customer's language. */
  whatsappMessage: string;
  /** Newest first. */
  emails: DeskEmail[];
  /** False while this deployment has no way to send email. */
  emailReady: boolean;
};
