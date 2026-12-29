"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { updateTag } from "next/cache";
import { z } from "zod";
import { requireStaffAction } from "@/features/admin/server/auth";
import { CATALOGUE_TAG } from "@/features/catalogue/server/queries";
import { SERVICES_TAG } from "@/lib/cache-tags";
import { renderProductPhoto } from "@/lib/images/product-photo";
import { sniffImage } from "@/lib/images/sniff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  productFormSchema,
  productProblems,
  serviceFormSchema,
  serviceProblems,
  setFormSchema,
  setProblems,
  slugify,
  type ProductProblem,
  type ServiceProblem,
  type SetProblem,
} from "../schemas";
import { IMAGE_BUCKET } from "./queries";

export type CatalogueCode =
  | "invalid_input"
  | "unauthorised"
  | "not_found"
  | "edited_elsewhere"
  | "duplicate_size"
  | "duplicate_item"
  | "size_in_use"
  | "in_use"
  | "cannot_publish"
  | "invalid_file"
  | "server_error";

export type CatalogueResult<T = undefined> =
  | { ok: true; data: T }
  | {
      ok: false;
      code: CatalogueCode;
      /** Message keys by field path, such as `sizes.0.price`. */
      fieldErrors?: Record<string, string>;
      /** What stops publishing, when code is cannot_publish. */
      problems?: (ProductProblem | SetProblem | ServiceProblem)[];
    };

const KNOWN = new Set<string>([
  "invalid_input",
  "unauthorised",
  "not_found",
  "edited_elsewhere",
  "duplicate_size",
  "duplicate_item",
  "size_in_use",
]);

function failure(error: PostgrestError): CatalogueResult<never> {
  if (error.message === "active_product_needs_price") {
    return { ok: false, code: "cannot_publish", problems: ["price"] };
  }
  if (error.message === "active_set_needs_items") {
    return { ok: false, code: "cannot_publish", problems: ["items"] };
  }
  // A row that orders or sets still point at.
  if (error.code === "23503") return { ok: false, code: "in_use" };
  if (KNOWN.has(error.message)) {
    return { ok: false, code: error.message as CatalogueCode };
  }
  return { ok: false, code: "server_error" };
}

function invalid(error: z.ZodError): CatalogueResult<never> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path.join(".");
    if (path && !(path in fieldErrors)) fieldErrors[path] = issue.message;
  }
  return { ok: false, code: "invalid_input", fieldErrors };
}

/** The public catalogue is cached; expire it so the shop shows this at once. */
function published() {
  updateTag(CATALOGUE_TAG);
}

const id = z.guid();
const version = z.string().min(1).max(64);
const nullable = (value: string) => value || null;

// ---------------------------------------------------------------- products

const saveProductInput = z.object({
  id: id.optional(),
  updatedAt: version.optional(),
  values: z.unknown(),
});

/** Saves the text and sizes. A new product starts as a draft. */
export async function saveProduct(
  input: unknown,
): Promise<CatalogueResult<{ id: string; updatedAt: string }>> {
  const outer = saveProductInput.safeParse(input);
  if (!outer.success) return { ok: false, code: "invalid_input" };
  const parsed = productFormSchema.safeParse(outer.data.values);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;

  const values = parsed.data;
  const product = {
    id: outer.data.id ?? "",
    updated_at: outer.data.updatedAt ?? "",
    category_id: values.categoryId,
    name_en: values.nameEn,
    name_fr: nullable(values.nameFr),
    description_en: nullable(values.descriptionEn),
    description_fr: nullable(values.descriptionFr),
    benefits_en: nullable(values.benefitsEn),
    benefits_fr: nullable(values.benefitsFr),
    usage_en: nullable(values.usageEn),
    usage_fr: nullable(values.usageFr),
    precautions_en: nullable(values.precautionsEn),
    precautions_fr: nullable(values.precautionsFr),
    ingredients: nullable(values.ingredients),
    adults_only: values.adultsOnly,
  };
  const variants = values.sizes.map((size) => ({
    id: size.id,
    size_label_en: size.sizeEn,
    size_label_fr: size.sizeFr,
    price_xaf: size.price,
    is_default: size.isDefault,
    available: size.available,
    track_stock: size.trackStock,
    stock: size.stock ?? 0,
    low_stock_at: size.lowStockAt,
  }));

  const supabase = await createSupabaseServerClient();
  const base = slugify(values.nameEn);
  // A new product's address comes from its English name; a clash gets a number.
  for (let attempt = 1; attempt <= 9; attempt += 1) {
    const { data, error } = await supabase.rpc("save_product", {
      p_product: {
        ...product,
        slug: attempt === 1 ? base : `${base}-${attempt}`,
      },
      p_variants: variants,
    });
    if (error?.message === "duplicate_slug" && !outer.data.id) continue;
    if (error) return failure(error);
    const saved = data[0];
    if (!saved) return { ok: false, code: "server_error" };
    published();
    return { ok: true, data: { id: saved.id, updatedAt: saved.updated_at } };
  }
  return { ok: false, code: "server_error" };
}

const statusInput = z.object({
  id,
  status: z.enum(["draft", "active", "archived"]),
});

/**
 * Publishes, unpublishes or archives. Publishing first says what is missing,
 * in words, instead of letting the database refuse.
 */
export async function setProductStatus(
  input: unknown,
): Promise<CatalogueResult> {
  const parsed = statusInput.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;
  const supabase = await createSupabaseServerClient();
  const { id: productId, status } = parsed.data;

  if (status === "active") {
    const { data, error } = await supabase
      .from("products")
      .select("name_fr, product_variants (price_xaf)")
      .eq("id", productId)
      .maybeSingle();
    if (error) return failure(error);
    if (!data) return { ok: false, code: "not_found" };
    const problems = productProblems({
      nameFr: data.name_fr,
      prices: data.product_variants.map((variant) => variant.price_xaf),
    });
    if (problems.length) return { ok: false, code: "cannot_publish", problems };
  }

  const { data, error } = await supabase
    .from("products")
    .update({ status })
    .eq("id", productId)
    .select("id");
  if (error) return failure(error);
  if (!data.length) return { ok: false, code: "not_found" };
  published();
  return { ok: true, data: undefined };
}

/** Only for a product nobody ordered; anything ordered is archived instead. */
export async function deleteProduct(input: unknown): Promise<CatalogueResult> {
  const parsed = z.object({ id }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;
  const supabase = await createSupabaseServerClient();

  const { data: images } = await supabase
    .from("product_images")
    .select("path")
    .eq("product_id", parsed.data.id);
  // The database refuses if an order or a set still uses one of its sizes.
  const { data, error } = await supabase
    .from("products")
    .delete()
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return failure(error);
  if (!data.length) return { ok: false, code: "not_found" };
  if (images?.length) {
    await supabase.storage
      .from(IMAGE_BUCKET)
      .remove(images.map((image) => image.path));
  }
  published();
  return { ok: true, data: undefined };
}

// ------------------------------------------------------------ sizes, stock

/** Adds or removes stock by a difference, so a reservation is never lost. */
export async function adjustStock(
  input: unknown,
): Promise<CatalogueResult<{ stock: number }>> {
  const parsed = z
    .object({
      variantId: id,
      delta: z
        .number()
        .int()
        .min(-100_000)
        .max(100_000)
        .refine(Boolean, "delta"),
    })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("adjust_stock", {
    p_variant_id: parsed.data.variantId,
    p_delta: parsed.data.delta,
  });
  if (error) return failure(error);
  published();
  return { ok: true, data: { stock: data } };
}

/** The quick on/off switch in the product list. */
export async function setVariantAvailable(
  input: unknown,
): Promise<CatalogueResult> {
  const parsed = z
    .object({ variantId: id, available: z.boolean() })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("product_variants")
    .update({ available: parsed.data.available })
    .eq("id", parsed.data.variantId)
    .select("product_id");
  if (error) return failure(error);
  const productId = data[0]?.product_id;
  if (!productId) return { ok: false, code: "not_found" };
  // Mark the product changed, so an editor open elsewhere does not save the
  // old switch back over this one.
  await supabase
    .from("products")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", productId);
  published();
  return { ok: true, data: undefined };
}

// ------------------------------------------------------------------ photos

const STAGING_HOURS = 1;

/**
 * A photo stays in staging if its page closed between the upload and this
 * action. Each upload clears those older than an hour; best effort.
 */
async function removeAbandonedStaging(bucket: Bucket) {
  const { data } = await bucket.list("staging", { limit: 100 });
  const cutoff = Date.now() - STAGING_HOURS * 60 * 60 * 1000;
  const old = (data ?? [])
    .filter((file) => file.created_at && Date.parse(file.created_at) < cutoff)
    .map((file) => `staging/${file.name}`);
  if (old.length) await bucket.remove(old);
}

type Bucket = ReturnType<
  Awaited<ReturnType<typeof createSupabaseServerClient>>["storage"]["from"]
>;

/**
 * The shop's 1200 × 1500 WebP made from a photo the browser staged, or null
 * when the file is too large or not a photo. Its bytes decide, not its name.
 */
async function renderStagedPhoto(bucket: Bucket, stagingPath: string) {
  const { data: file } = await bucket.download(stagingPath);
  if (!file || file.size > MAX_UPLOAD_BYTES) return null;
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!sniffImage(bytes)) return null;
  try {
    return await renderProductPhoto(Buffer.from(bytes));
  } catch {
    return null;
  }
}

const altText = z.string().trim().min(1, "required").max(200, "tooLong");
const STAGING = /^staging\/[0-9a-f-]{36}\.(jpg|png|webp)$/;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/**
 * Turns a photo the browser put in `staging/` into the shop's 1200 × 1500
 * WebP, stores it under the product and lists it last. The staged file is
 * removed whatever happens.
 */
export async function addProductImage(
  input: unknown,
): Promise<CatalogueResult> {
  const parsed = z
    .object({
      productId: id,
      stagingPath: z.string().regex(STAGING),
      altEn: altText,
      altFr: altText,
    })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;
  const supabase = await createSupabaseServerClient();
  const { productId, stagingPath, altEn, altFr } = parsed.data;
  const bucket = supabase.storage.from(IMAGE_BUCKET);

  try {
    const { data: product } = await supabase
      .from("products")
      .select("slug, product_images (sort_order)")
      .eq("id", productId)
      .maybeSingle();
    if (!product) return { ok: false, code: "not_found" };

    const photo = await renderStagedPhoto(bucket, stagingPath);
    if (!photo) return { ok: false, code: "invalid_file" };
    const path = `products/${product.slug}/${randomUUID()}.webp`;
    const { error: uploadError } = await bucket.upload(path, photo, {
      contentType: "image/webp",
      cacheControl: "31536000",
    });
    if (uploadError) return { ok: false, code: "server_error" };

    const last = Math.max(
      0,
      ...product.product_images.map((image) => image.sort_order),
    );
    const { error } = await supabase.from("product_images").insert({
      product_id: productId,
      path,
      alt_en: altEn,
      alt_fr: altFr,
      sort_order: last + 10,
    });
    if (error) {
      await bucket.remove([path]);
      return failure(error);
    }
    published();
    return { ok: true, data: undefined };
  } finally {
    await bucket.remove([stagingPath]);
    await removeAbandonedStaging(bucket);
  }
}

export async function updateImageAlt(input: unknown): Promise<CatalogueResult> {
  const parsed = z
    .object({ id, altEn: altText, altFr: altText })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("product_images")
    .update({ alt_en: parsed.data.altEn, alt_fr: parsed.data.altFr })
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return failure(error);
  if (!data.length) return { ok: false, code: "not_found" };
  published();
  return { ok: true, data: undefined };
}

/** Sets the order from the full list of a product's photo ids. */
export async function reorderImages(input: unknown): Promise<CatalogueResult> {
  const parsed = z
    .object({ productId: id, ids: z.array(id).min(1).max(30) })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;
  const supabase = await createSupabaseServerClient();
  const results = await Promise.all(
    parsed.data.ids.map((imageId, index) =>
      supabase
        .from("product_images")
        .update({ sort_order: (index + 1) * 10 })
        .eq("id", imageId)
        .eq("product_id", parsed.data.productId),
    ),
  );
  const failed = results.find((result) => result.error);
  if (failed?.error) return failure(failed.error);
  published();
  return { ok: true, data: undefined };
}

export async function deleteImage(input: unknown): Promise<CatalogueResult> {
  const parsed = z.object({ id }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("product_images")
    .delete()
    .eq("id", parsed.data.id)
    .select("path");
  if (error) return failure(error);
  const path = data[0]?.path;
  if (!path) return { ok: false, code: "not_found" };
  await supabase.storage.from(IMAGE_BUCKET).remove([path]);
  published();
  return { ok: true, data: undefined };
}

// -------------------------------------------------------------------- sets

export async function saveSet(
  input: unknown,
): Promise<CatalogueResult<{ id: string; updatedAt: string }>> {
  const outer = saveProductInput.safeParse(input);
  if (!outer.success) return { ok: false, code: "invalid_input" };
  const parsed = setFormSchema.safeParse(outer.data.values);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;

  const values = parsed.data;
  const set = {
    id: outer.data.id ?? "",
    updated_at: outer.data.updatedAt ?? "",
    name_en: values.nameEn,
    name_fr: nullable(values.nameFr),
    description_en: nullable(values.descriptionEn),
    description_fr: nullable(values.descriptionFr),
    price_xaf: values.price,
  };
  const items = values.items.map((item) => ({
    variant_id: item.variantId,
    quantity: item.quantity,
  }));
  const supabase = await createSupabaseServerClient();
  const base = slugify(values.nameEn);
  for (let attempt = 1; attempt <= 9; attempt += 1) {
    const { data, error } = await supabase.rpc("save_set", {
      p_set: { ...set, slug: attempt === 1 ? base : `${base}-${attempt}` },
      p_items: items,
    });
    if (error?.message === "duplicate_slug" && !outer.data.id) continue;
    if (error) return failure(error);
    const saved = data[0];
    if (!saved) return { ok: false, code: "server_error" };
    published();
    return { ok: true, data: { id: saved.id, updatedAt: saved.updated_at } };
  }
  return { ok: false, code: "server_error" };
}

export async function setSetStatus(input: unknown): Promise<CatalogueResult> {
  const parsed = statusInput.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;
  const supabase = await createSupabaseServerClient();
  const { id: setId, status } = parsed.data;

  if (status === "active") {
    const { data, error } = await supabase
      .from("sets")
      .select("name_fr, price_xaf, set_items (id)")
      .eq("id", setId)
      .maybeSingle();
    if (error) return failure(error);
    if (!data) return { ok: false, code: "not_found" };
    const problems = setProblems({
      nameFr: data.name_fr,
      price: data.price_xaf,
      itemCount: data.set_items.length,
    });
    if (problems.length) return { ok: false, code: "cannot_publish", problems };
  }
  const { data, error } = await supabase
    .from("sets")
    .update({ status })
    .eq("id", setId)
    .select("id");
  if (error) return failure(error);
  if (!data.length) return { ok: false, code: "not_found" };
  published();
  return { ok: true, data: undefined };
}

export async function deleteSet(input: unknown): Promise<CatalogueResult> {
  const parsed = z.object({ id }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("sets")
    .delete()
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return failure(error);
  if (!data.length) return { ok: false, code: "not_found" };
  published();
  return { ok: true, data: undefined };
}

// ---------------------------------------------------------------- services

/** The site's service menus are cached; expire them so they show this at once. */
function servicesChanged() {
  updateTag(SERVICES_TAG);
}

/** Saves a service's words, price and length. A new service starts as a draft. */
export async function saveService(
  input: unknown,
): Promise<CatalogueResult<{ id: string; updatedAt: string }>> {
  const outer = saveProductInput.safeParse(input);
  if (!outer.success) return { ok: false, code: "invalid_input" };
  const parsed = serviceFormSchema.safeParse(outer.data.values);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;

  const values = parsed.data;
  const service = {
    id: outer.data.id ?? "",
    updated_at: outer.data.updatedAt ?? "",
    category: values.category,
    name_en: values.nameEn,
    name_fr: nullable(values.nameFr),
    description_en: nullable(values.descriptionEn),
    description_fr: nullable(values.descriptionFr),
    price_xaf: values.price,
    price_from: values.priceFrom,
    duration_minutes: values.duration,
  };
  const supabase = await createSupabaseServerClient();
  const base = slugify(values.nameEn);
  for (let attempt = 1; attempt <= 9; attempt += 1) {
    const { data, error } = await supabase.rpc("save_service", {
      p_service: {
        ...service,
        slug: attempt === 1 ? base : `${base}-${attempt}`,
      },
    });
    if (error?.message === "duplicate_slug" && !outer.data.id) continue;
    if (error) return failure(error);
    const saved = data[0];
    if (!saved) return { ok: false, code: "server_error" };
    servicesChanged();
    return { ok: true, data: { id: saved.id, updatedAt: saved.updated_at } };
  }
  return { ok: false, code: "server_error" };
}

export async function setServiceStatus(
  input: unknown,
): Promise<CatalogueResult> {
  const parsed = statusInput.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;
  const supabase = await createSupabaseServerClient();
  const { id: serviceId, status } = parsed.data;

  if (status === "active") {
    const { data, error } = await supabase
      .from("services")
      .select("name_fr")
      .eq("id", serviceId)
      .maybeSingle();
    if (error) return failure(error);
    if (!data) return { ok: false, code: "not_found" };
    const problems = serviceProblems({ nameFr: data.name_fr });
    if (problems.length) return { ok: false, code: "cannot_publish", problems };
  }
  const { data, error } = await supabase
    .from("services")
    .update({ status })
    .eq("id", serviceId)
    .select("id");
  if (error) return failure(error);
  if (!data.length) return { ok: false, code: "not_found" };
  servicesChanged();
  return { ok: true, data: undefined };
}

/** Services are never ordered, so any of them can be deleted, photo and all. */
export async function deleteService(input: unknown): Promise<CatalogueResult> {
  const parsed = z.object({ id }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("services")
    .delete()
    .eq("id", parsed.data.id)
    .select("photo_path");
  if (error) return failure(error);
  const row = data[0];
  if (!row) return { ok: false, code: "not_found" };
  if (row.photo_path) {
    await supabase.storage.from(IMAGE_BUCKET).remove([row.photo_path]);
  }
  servicesChanged();
  return { ok: true, data: undefined };
}

/**
 * Makes the service's one photo from a staged upload, replacing any earlier
 * one. It is described by the service's names until staff say more.
 */
export async function setServicePhoto(
  input: unknown,
): Promise<CatalogueResult> {
  const parsed = z
    .object({ serviceId: id, stagingPath: z.string().regex(STAGING) })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;
  const supabase = await createSupabaseServerClient();
  const { serviceId, stagingPath } = parsed.data;
  const bucket = supabase.storage.from(IMAGE_BUCKET);

  try {
    const { data: service } = await supabase
      .from("services")
      .select("slug, name_en, name_fr, photo_path")
      .eq("id", serviceId)
      .maybeSingle();
    if (!service) return { ok: false, code: "not_found" };

    const photo = await renderStagedPhoto(bucket, stagingPath);
    if (!photo) return { ok: false, code: "invalid_file" };
    const path = `services/${service.slug}/${randomUUID()}.webp`;
    const { error: uploadError } = await bucket.upload(path, photo, {
      contentType: "image/webp",
      cacheControl: "31536000",
    });
    if (uploadError) return { ok: false, code: "server_error" };

    const { error } = await supabase
      .from("services")
      .update({
        photo_path: path,
        // A new photo starts described by the name, not by the old photo.
        photo_alt_en: service.name_en,
        photo_alt_fr: service.name_fr ?? service.name_en,
      })
      .eq("id", serviceId);
    if (error) {
      await bucket.remove([path]);
      return failure(error);
    }
    if (service.photo_path) await bucket.remove([service.photo_path]);
    servicesChanged();
    return { ok: true, data: undefined };
  } finally {
    await bucket.remove([stagingPath]);
    await removeAbandonedStaging(bucket);
  }
}

export async function updateServicePhotoAlt(
  input: unknown,
): Promise<CatalogueResult> {
  const parsed = z
    .object({ id, altEn: altText, altFr: altText })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("services")
    .update({
      photo_alt_en: parsed.data.altEn,
      photo_alt_fr: parsed.data.altFr,
    })
    .eq("id", parsed.data.id)
    .not("photo_path", "is", null)
    .select("id");
  if (error) return failure(error);
  if (!data.length) return { ok: false, code: "not_found" };
  servicesChanged();
  return { ok: true, data: undefined };
}

export async function removeServicePhoto(
  input: unknown,
): Promise<CatalogueResult> {
  const parsed = z.object({ id }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const access = await requireStaffAction();
  if (!access.ok) return access;
  const supabase = await createSupabaseServerClient();
  const { data: before } = await supabase
    .from("services")
    .select("photo_path")
    .eq("id", parsed.data.id)
    .maybeSingle();
  if (!before?.photo_path) return { ok: false, code: "not_found" };
  const { error } = await supabase
    .from("services")
    .update({ photo_path: null, photo_alt_en: null, photo_alt_fr: null })
    .eq("id", parsed.data.id);
  if (error) return failure(error);
  await supabase.storage.from(IMAGE_BUCKET).remove([before.photo_path]);
  servicesChanged();
  return { ok: true, data: undefined };
}
