import type { Pair } from "./catalogue";

/** What an add button hands to the cart, from the showroom or the shop. */
export type CartItem =
  | {
      kind: "variant";
      variantId: string;
      slug: string;
      name: string;
      size: string;
      priceXaf: number;
    }
  | {
      kind: "set";
      setId: string;
      slug: string;
      name: string;
      priceXaf: number;
    };

/**
 * What adding did. `capped` means the line reached the most one order takes,
 * `full` that the cart holds as many different items as it can.
 */
export type AddOutcome = {
  status: "added" | "capped" | "full";
  /** How many of this item are now in the cart. */
  quantity: number;
};

export type AddToCart = (item: CartItem, quantity: number) => AddOutcome;

/** An item just added from a shop page, which the drawer shows arriving. */
export type CartArrival = {
  /** The line's key, as `lineKey` gives it. */
  key: string;
  /** How many are now in the cart. */
  quantity: number;
  /** The page photo it travels from, already loaded. Null without one. */
  photo: string | null;
  /** New for every add, so the line's highlight plays again. */
  id: number;
};

/**
 * One line as the browser stores it: an ID and a quantity. `seenPriceXaf` is
 * the price the visitor last saw, kept only to say when it changed. It is never
 * sent to the server or used in a total.
 */
export type CartLine = {
  kind: "variant" | "set";
  id: string;
  quantity: number;
  seenPriceXaf?: number;
};

/** A line's name, price and availability, loaded from the server. */
export type CartLineInfo =
  | {
      kind: "variant" | "set";
      id: string;
      status: "available" | "sold_out" | "unpriced";
      slug: string;
      name: Pair;
      /** Null for a set. */
      size: Pair | null;
      priceXaf: number | null;
      image: { url: string; alt: Pair } | null;
    }
  /** No longer sold: the product, size or set was taken off sale. */
  | { kind: "variant" | "set"; id: string; status: "gone" };
