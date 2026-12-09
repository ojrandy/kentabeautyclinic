import type { Locale } from "@/i18n/routing";

type Localised = Record<Locale, string>;

/**
 * What the showroom needs about a product it can sell. `key` is the
 * product's `showroom_key`, the name of its model and tap areas; a second size
 * adds `--large` (docs/SHOWROOM_3D.md). `slug` is the product's shop page. A
 * showcased product missing from the list has no tap area.
 */
export type ShowroomProduct = {
  key: string;
  slug: string;
  /** The size the panel sells. */
  variantId: string;
  name: Localised;
  size: Localised;
  priceXaf: number;
  description?: Localised;
  benefits?: Record<Locale, string[]>;
  usage?: Localised;
  precautions?: Localised;
  /** Only when the client has confirmed the real formula. */
  ingredients?: Localised;
};

/** The same product in the visitor's language. */
export type LocalisedProduct = {
  key: string;
  slug: string;
  variantId: string;
  name: string;
  size: string;
  priceXaf: number;
  description?: string;
  benefits?: string[];
  usage?: string;
  precautions?: string;
  ingredients?: string;
};

export type AddToCart = (product: LocalisedProduct, quantity: number) => void;
