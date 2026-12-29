import type { ServiceCategory } from "@/config/services";
import type { Pair } from "./catalogue";

/** A published service, as the public pages show it. */
export type Service = {
  id: string;
  slug: string;
  category: ServiceCategory;
  name: Pair;
  /** Missing until the client describes the service in both languages. */
  description?: Pair;
  /** Null is "price on request". */
  priceXaf: number | null;
  /** The price is a starting price. */
  priceFrom: boolean;
  durationMinutes: number | null;
  photo: { url: string; alt: Pair } | null;
};
