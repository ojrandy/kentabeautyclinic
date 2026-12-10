import type { Locale } from "@/i18n/routing";

/** Text in both languages. Undefined when either is missing. */
export type Pair = Record<Locale, string>;

export type CatalogueVariant = {
  id: string;
  size: Pair;
  /** Null until the client gives a price; such a size cannot be bought. */
  priceXaf: number | null;
  isDefault: boolean;
  /** Switched on, and in stock when stock is tracked. */
  inStock: boolean;
};

export type CatalogueImage = { url: string; alt: Pair };

export type CatalogueProduct = {
  id: string;
  slug: string;
  category: string;
  name: Pair;
  description?: Pair;
  benefits?: Record<Locale, string[]>;
  usage?: Pair;
  precautions?: Pair;
  /** One language: ingredient names as printed. */
  ingredients?: string;
  adultsOnly: boolean;
  showroomKey: string | null;
  /** The default size first. */
  variants: CatalogueVariant[];
  images: CatalogueImage[];
};

export type CatalogueSetItem = {
  productSlug: string;
  name: Pair;
  size: Pair;
  quantity: number;
  /** This exact size can be bought today. */
  inStock: boolean;
};

export type CatalogueSet = {
  id: string;
  slug: string;
  name: Pair;
  description?: Pair;
  priceXaf: number;
  items: CatalogueSetItem[];
  /** Every item can be bought today. */
  inStock: boolean;
};

export type DeliveryZone = {
  id: string;
  name: Pair;
  mode: "fixed" | "quote";
  feeXaf: number | null;
  codAllowed: boolean;
};

export type Catalogue = {
  categories: { slug: string; name: Pair; count: number }[];
  products: CatalogueProduct[];
  sets: CatalogueSet[];
  zones: DeliveryZone[];
};
