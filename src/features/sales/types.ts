import type { SalesRange } from "./range";

type Pair = { en: string; fr: string };

export type SalesTotals = {
  orders: number;
  /** Products in confirmed, uncancelled orders. Delivery is not included. */
  salesXaf: number;
  deliveryXaf: number;
  /** Sales divided by orders, rounded to the franc; null with no orders. */
  averageXaf: number | null;
};

export type SalesPoint = {
  /** The local start of the hour, day or week, `YYYY-MM-DDTHH:mm:ss`. */
  bucket: string;
  orders: number;
  salesXaf: number;
};

export type BestSeller = {
  key: string;
  name: Pair;
  size: Pair | null;
  isSet: boolean;
  units: number;
  salesXaf: number;
  orders: number;
};

export type SalesReport = {
  range: SalesRange;
  totals: SalesTotals;
  series: SalesPoint[];
  bestSellers: BestSeller[];
};
