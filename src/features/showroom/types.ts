import type { Locale } from "@/i18n/routing";

export type ProductSlug =
  | "whitening-black-soap"
  | "rejuvenating-and-repair-black-soap"
  | "radiant-glow-oil";

type Localised = Record<Locale, string>;

/** What the showroom needs about a product. The catalogue fills it from 1.3 on. */
export type ShowroomProduct = {
  slug: ProductSlug;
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
  slug: ProductSlug;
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
