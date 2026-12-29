import type { ServiceCategory } from "@/config/services";
import type { Database } from "@/types/database";

export type PublishStatus = Database["public"]["Enums"]["publish_status"];
type Pair = { en: string; fr: string | null };

export type AdminVariant = {
  id: string;
  size: { en: string; fr: string };
  priceXaf: number | null;
  isDefault: boolean;
  available: boolean;
  trackStock: boolean;
  stock: number;
  lowStockAt: number | null;
};

/** Sold out, low, or fine, from availability and tracked stock. */
export type StockState = "out" | "low" | "ok";

export type AdminProductRow = {
  id: string;
  slug: string;
  name: Pair;
  category: { id: string; name: Pair };
  status: PublishStatus;
  inShowroom: boolean;
  thumbnail: string | null;
  variants: AdminVariant[];
};

export type AdminImage = {
  id: string;
  url: string;
  alt: { en: string; fr: string };
};

export type EditableProduct = {
  id: string;
  slug: string;
  updatedAt: string;
  status: PublishStatus;
  inShowroom: boolean;
  /** Ordered at least once, so it can be archived but not deleted. */
  ordered: boolean;
  categoryId: string;
  nameEn: string;
  nameFr: string;
  descriptionEn: string;
  descriptionFr: string;
  benefitsEn: string;
  benefitsFr: string;
  usageEn: string;
  usageFr: string;
  precautionsEn: string;
  precautionsFr: string;
  ingredients: string;
  adultsOnly: boolean;
  variants: AdminVariant[];
  images: AdminImage[];
};

export type Category = { id: string; name: { en: string; fr: string } };

export type AdminSetRow = {
  id: string;
  slug: string;
  name: Pair;
  status: PublishStatus;
  priceXaf: number | null;
  itemCount: number;
  itemsTotalXaf: number | null;
};

/** A size that can go in a set, with its product's name. */
export type VariantOption = {
  id: string;
  product: { en: string; fr: string };
  size: { en: string; fr: string };
  priceXaf: number | null;
  productStatus: PublishStatus;
};

export type EditableSet = {
  id: string;
  slug: string;
  updatedAt: string;
  status: PublishStatus;
  ordered: boolean;
  nameEn: string;
  nameFr: string;
  descriptionEn: string;
  descriptionFr: string;
  priceXaf: number | null;
  items: { variantId: string; quantity: number }[];
};

/** A size on sale whose tracked stock is low or gone. */
export type LowStockItem = {
  productId: string;
  variantId: string;
  name: Pair;
  size: { en: string; fr: string };
  stock: number;
  state: Exclude<StockState, "ok">;
};

export type AdminServiceRow = {
  id: string;
  slug: string;
  category: ServiceCategory;
  name: Pair;
  status: PublishStatus;
  priceXaf: number | null;
  priceFrom: boolean;
  durationMinutes: number | null;
  hasPhoto: boolean;
};

export type EditableService = {
  id: string;
  slug: string;
  updatedAt: string;
  status: PublishStatus;
  category: ServiceCategory;
  nameEn: string;
  nameFr: string;
  descriptionEn: string;
  descriptionFr: string;
  priceXaf: number | null;
  priceFrom: boolean;
  durationMinutes: number | null;
  photo: AdminImage | null;
};
