export type Customer = {
  phone: string;
  name: string;
  email: string | null;
  orders: number;
  /** Orders confirmed and not cancelled. */
  boughtOrders: number;
  /** Their products in those orders; delivery is not included. */
  boughtXaf: number;
  firstOrderAt: string;
  lastOrderAt: string;
};

export type CustomerList = { rows: Customer[]; total: number };
