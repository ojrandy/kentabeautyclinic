import { z } from "zod";
import { SERVICE_CATEGORIES, type ServiceCategory } from "@/config/services";

export const MAX_SIZES = 10;
export const MAX_SET_ITEMS = 20;
const MAX_PRICE = 10_000_000;

/** Trimmed text; empty means "not given". */
const text = (max: number) => z.string().trim().max(max, "tooLong");
const required = (max: number) => text(max).min(1, "required");

/** A price field as typed: empty is "no price yet", which keeps a size unsellable. */
const price = z
  .string()
  .trim()
  .refine((value) => value === "" || /^\d{1,8}$/.test(value), "price")
  .transform((value) => (value === "" ? null : Number(value)))
  .refine(
    (value) => value === null || (value >= 1 && value <= MAX_PRICE),
    "price",
  );

const count = (max: number) =>
  z
    .string()
    .trim()
    .refine((value) => value === "" || /^\d{1,6}$/.test(value), "count")
    .transform((value) => (value === "" ? null : Number(value)))
    .refine((value) => value === null || value <= max, "count");

export const sizeSchema = z.object({
  /** Empty for a size added in this edit. */
  id: z.string(),
  sizeEn: required(40),
  sizeFr: required(40),
  price,
  isDefault: z.boolean(),
  available: z.boolean(),
  trackStock: z.boolean(),
  /** Only read for a new size; existing stock moves through adjustStock. */
  stock: count(100_000),
  lowStockAt: count(100_000),
});

export const productFormSchema = z
  .object({
    categoryId: z.string().min(1, "category"),
    nameEn: required(120),
    nameFr: text(120),
    descriptionEn: text(4000),
    descriptionFr: text(4000),
    benefitsEn: text(4000),
    benefitsFr: text(4000),
    usageEn: text(4000),
    usageFr: text(4000),
    precautionsEn: text(4000),
    precautionsFr: text(4000),
    ingredients: text(4000),
    adultsOnly: z.boolean(),
    sizes: z.array(sizeSchema).max(MAX_SIZES, "tooMany"),
  })
  .superRefine((value, context) => {
    const seen = new Set<string>();
    value.sizes.forEach((size, index) => {
      const key = size.sizeEn.toLowerCase();
      if (seen.has(key)) {
        context.addIssue({
          code: "custom",
          message: "duplicateSize",
          path: ["sizes", index, "sizeEn"],
        });
      }
      seen.add(key);
    });
  });

export type ProductFormInput = z.input<typeof productFormSchema>;
export type ProductFormValues = z.output<typeof productFormSchema>;

export const setFormSchema = z
  .object({
    nameEn: required(120),
    nameFr: text(120),
    descriptionEn: text(4000),
    descriptionFr: text(4000),
    price,
    items: z
      .array(
        z.object({
          variantId: z.string().min(1, "required"),
          quantity: z
            .string()
            .trim()
            .regex(/^\d{1,2}$/, "quantity")
            .transform(Number)
            .refine((value) => value >= 1 && value <= 20, "quantity"),
        }),
      )
      .max(MAX_SET_ITEMS, "tooMany"),
  })
  .superRefine((value, context) => {
    const seen = new Set<string>();
    value.items.forEach((item, index) => {
      if (item.variantId && seen.has(item.variantId)) {
        context.addIssue({
          code: "custom",
          message: "duplicateItem",
          path: ["items", index, "variantId"],
        });
      }
      seen.add(item.variantId);
    });
  });

export type SetFormInput = z.input<typeof setFormSchema>;
export type SetFormValues = z.output<typeof setFormSchema>;

export const serviceFormSchema = z
  .object({
    category: z
      .string()
      .refine(
        (value): value is ServiceCategory =>
          (SERVICE_CATEGORIES as readonly string[]).includes(value),
        "category",
      ),
    nameEn: required(120),
    nameFr: text(120),
    descriptionEn: text(2000),
    descriptionFr: text(2000),
    /** Empty is "price on request". */
    price,
    priceFrom: z.boolean(),
    duration: z
      .string()
      .trim()
      .refine((value) => value === "" || /^\d{1,3}$/.test(value), "duration")
      .transform((value) => (value === "" ? null : Number(value)))
      .refine(
        (value) => value === null || (value >= 5 && value <= 720),
        "duration",
      ),
  })
  .superRefine((value, context) => {
    if (value.priceFrom && value.price === null) {
      context.addIssue({
        code: "custom",
        message: "priceFrom",
        path: ["priceFrom"],
      });
    }
  });

export type ServiceFormInput = z.input<typeof serviceFormSchema>;
export type ServiceFormValues = z.output<typeof serviceFormSchema>;

/** What a product still needs before it can go on sale. */
export type ProductProblem = "nameFr" | "price";
export type SetProblem = "nameFr" | "price" | "items";
/** A service needs only its French name; a price is optional. */
export type ServiceProblem = "nameFr";

const blank = (value: string | null | undefined) => !value?.trim();

export function productProblems(product: {
  nameFr: string | null;
  prices: (number | null)[];
}): ProductProblem[] {
  const problems: ProductProblem[] = [];
  if (blank(product.nameFr)) problems.push("nameFr");
  if (!product.prices.some((value) => value !== null)) problems.push("price");
  return problems;
}

export function setProblems(set: {
  nameFr: string | null;
  price: number | null;
  itemCount: number;
}): SetProblem[] {
  const problems: SetProblem[] = [];
  if (blank(set.nameFr)) problems.push("nameFr");
  if (set.price === null) problems.push("price");
  if (set.itemCount === 0) problems.push("items");
  return problems;
}

export function serviceProblems(service: {
  nameFr: string | null;
}): ServiceProblem[] {
  return blank(service.nameFr) ? ["nameFr"] : [];
}

/** "Crème éclat 2" → "creme-eclat-2". The database accepts the same shape. */
export function slugify(name: string) {
  const slug = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return slug || "product";
}

/** The admin list's filters, read from the address. */
export const STATUS_FILTERS = ["all", "active", "draft", "archived"] as const;
export const STOCK_FILTERS = ["all", "low", "out"] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];
export type StockFilter = (typeof STOCK_FILTERS)[number];

export function parseProductFilters(
  params: Record<string, string | string[] | undefined>,
) {
  const one = (value: string | string[] | undefined) =>
    (Array.isArray(value) ? value[0] : value) ?? "";
  const status = one(params.status);
  const stock = one(params.stock);
  return {
    q: one(params.q).trim().slice(0, 60),
    category: one(params.category).slice(0, 60),
    status: (STATUS_FILTERS as readonly string[]).includes(status)
      ? (status as StatusFilter)
      : "all",
    stock: (STOCK_FILTERS as readonly string[]).includes(stock)
      ? (stock as StockFilter)
      : "all",
  };
}
export type ProductFilters = ReturnType<typeof parseProductFilters>;
