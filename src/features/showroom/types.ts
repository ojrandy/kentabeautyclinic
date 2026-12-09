/**
 * A showcased product the showroom can sell, in the visitor's language. `key`
 * is the name of its model and tap areas: the product's `showroom_key`, plus
 * `--large` for a second size (docs/SHOWROOM_3D.md). `slug` is its shop page.
 * A showcased product missing from the list has no tap area.
 */
export type LocalisedProduct = {
  key: string;
  slug: string;
  /** The size the panel sells. */
  variantId: string;
  name: string;
  size: string;
  priceXaf: number;
  /** False shows "Back soon" in place of the add button. */
  inStock: boolean;
  /** The shop category, for "Back soon" suggestions. */
  category: string;
  description?: string;
  benefits?: string[];
  usage?: string;
  precautions?: string;
  /** Only when the client has confirmed the real formula. */
  ingredients?: string;
};

/** A set from the routine table, in the visitor's language. */
export type LocalisedSet = {
  id: string;
  slug: string;
  name: string;
  priceXaf: number;
  inStock: boolean;
  items: {
    productSlug: string;
    name: string;
    size: string;
    quantity: number;
  }[];
};

/** What goes into the cart. The cart itself arrives in 3.4. */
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

export type AddToCart = (item: CartItem, quantity: number) => void;
