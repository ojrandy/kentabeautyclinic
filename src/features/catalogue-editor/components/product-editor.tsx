"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Plus, Sparkles, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useFieldArray, useForm, useWatch, type Path } from "react-hook-form";
import { Button, IconButton } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Link, useRouter } from "@/i18n/navigation";
import {
  MAX_SIZES,
  productFormSchema,
  productProblems,
  type ProductFormInput,
  type ProductFormValues,
} from "../schemas";
import { saveProduct } from "../server/actions";
import type { Category, EditableProduct } from "../types";
import { CatalogueFailure } from "./catalogue-failure";
import { PairField } from "./pair-field";
import { PhotoManager } from "./photo-manager";
import { StatusPanel } from "./status-panel";
import { StockAdjust } from "./stock-adjust";
import { useCatalogueAction } from "./use-catalogue-action";
import { useErrorText } from "./use-error-text";
import { useHydrated } from "./use-hydrated";
import { useUnsavedGuard } from "./use-unsaved-guard";

const emptySize = (isDefault: boolean): ProductFormInput["sizes"][number] => ({
  id: "",
  sizeEn: "",
  sizeFr: "",
  price: "",
  isDefault,
  available: true,
  trackStock: false,
  stock: "",
  lowStockAt: "",
});

function toForm(product: EditableProduct | null): ProductFormInput {
  if (!product) {
    return {
      categoryId: "",
      nameEn: "",
      nameFr: "",
      descriptionEn: "",
      descriptionFr: "",
      benefitsEn: "",
      benefitsFr: "",
      usageEn: "",
      usageFr: "",
      precautionsEn: "",
      precautionsFr: "",
      ingredients: "",
      adultsOnly: false,
      sizes: [emptySize(true)],
    };
  }
  const { variants, ...rest } = product;
  return {
    categoryId: rest.categoryId,
    nameEn: rest.nameEn,
    nameFr: rest.nameFr,
    descriptionEn: rest.descriptionEn,
    descriptionFr: rest.descriptionFr,
    benefitsEn: rest.benefitsEn,
    benefitsFr: rest.benefitsFr,
    usageEn: rest.usageEn,
    usageFr: rest.usageFr,
    precautionsEn: rest.precautionsEn,
    precautionsFr: rest.precautionsFr,
    ingredients: rest.ingredients,
    adultsOnly: rest.adultsOnly,
    sizes: variants.map((variant) => ({
      id: variant.id,
      sizeEn: variant.size.en,
      sizeFr: variant.size.fr,
      price: variant.priceXaf === null ? "" : String(variant.priceXaf),
      isDefault: variant.isDefault,
      available: variant.available,
      trackStock: variant.trackStock,
      stock: "",
      lowStockAt: variant.lowStockAt === null ? "" : String(variant.lowStockAt),
    })),
  };
}

/**
 * The whole product in one form: names and text in both languages side by
 * side, sizes with prices and stock, then photos and the status. Saving keeps
 * it as it is (draft or on sale); publishing is a separate, explained step.
 */
export function ProductEditor({
  product,
  categories,
}: {
  product: EditableProduct | null;
  categories: Category[];
}) {
  const t = useTranslations("admin.catalogue");
  const locale = useLocale();
  const router = useRouter();
  const errorText = useErrorText();
  const form = useForm<ProductFormInput, unknown, ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: toForm(product),
  });
  const {
    register,
    control,
    formState,
    setValue,
    setError,
    handleSubmit,
    getValues,
  } = form;
  const sizes = useFieldArray({ control, name: "sizes", keyName: "key" });
  const watched = useWatch({ control, name: "sizes" });
  const dirty = formState.isDirty;
  const hydrated = useHydrated();
  // Fields carry their saved values in the HTML, so they are never empty on
  // arrival, and the form stays disabled until React takes it over: typing
  // before then was merged with the values React filled in.
  const bind = (name: Path<ProductFormInput>) => ({
    ...register(name),
    defaultValue: String(getValues(name) ?? ""),
  });
  const check = (name: Path<ProductFormInput>) => ({
    ...register(name),
    defaultChecked: Boolean(getValues(name)),
  });
  useUnsavedGuard(dirty);
  const save = useCatalogueAction(saveProduct);

  const errorOf = (path: string) => {
    let node: unknown = formState.errors;
    for (const part of path.split(".")) {
      node = (node as Record<string, unknown> | undefined)?.[part];
    }
    return errorText((node as { message?: string } | undefined)?.message);
  };

  const submit = handleSubmit(() => {
    save.run(
      { id: product?.id, updatedAt: product?.updatedAt, values: getValues() },
      {
        success: t("editor.saved"),
        onFields: (fields) => {
          for (const [path, key] of Object.entries(fields)) {
            setError(path as Path<ProductFormInput>, { message: key });
          }
        },
        onDone: ({ id }) => {
          // The page re-renders with the saved version, which resets the form.
          form.reset(getValues());
          if (!product) router.replace(`/admin/products/${id}`);
        },
      },
    );
  });

  const problems = product
    ? productProblems({
        nameFr: product.nameFr,
        prices: product.variants.map((variant) => variant.priceXaf),
      })
    : [];

  return (
    <form
      onSubmit={submit}
      noValidate
      className="grid gap-6 pb-24"
      data-product-editor
    >
      <fieldset disabled={!hydrated} className="contents">
        <div className="grid gap-2">
          <Link
            href="/admin/products"
            className="flex w-fit items-center gap-2 rounded-control py-2 font-semibold text-leaf hover:underline"
          >
            <ArrowLeft aria-hidden className="size-4" />
            {t("editor.back")}
          </Link>
          <h1 className="font-display text-2xl font-semibold text-forest sm:text-3xl">
            {product ? product.nameEn : t("editor.newTitle")}
          </h1>
        </div>
        <CatalogueFailure message={save.message} />

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <aside className="grid gap-6 lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1">
            {product && (
              <StatusPanel
                kind="product"
                id={product.id}
                name={product.nameEn}
                status={product.status}
                ordered={product.ordered}
                dirty={dirty}
                problems={problems}
              />
            )}
            <section className="grid gap-4 rounded-panel border border-line bg-white p-5">
              <Select
                label={t("editor.category")}
                error={errorOf("categoryId")}
                {...bind("categoryId")}
              >
                <option value="">{t("editor.chooseCategory")}</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name[locale]}
                  </option>
                ))}
              </Select>
              <Checkbox
                label={t("editor.adultsOnly")}
                hint={t("editor.adultsOnlyHint")}
                {...check("adultsOnly")}
              />
            </section>
            {product?.inShowroom && (
              <p className="flex gap-2 rounded-panel bg-mint p-4 text-sm text-leaf-deep">
                <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0" />
                {t("editor.showroomNote")}
              </p>
            )}
          </aside>
          <div className="grid gap-6 lg:col-start-1 lg:row-start-1">
            <section className="grid gap-6 rounded-panel border border-line bg-white p-5 sm:p-6">
              <h2 className="font-display text-xl font-semibold text-forest">
                {t("editor.text")}
              </h2>
              <p className="rounded-control bg-mint p-3 text-sm text-leaf-deep">
                {t("editor.claims")}
              </p>
              <PairField legend={t("editor.names")}>
                <Input
                  label={t("editor.nameEn")}
                  error={errorOf("nameEn")}
                  {...bind("nameEn")}
                />
                <Input
                  label={t("editor.nameFr")}
                  lang="fr"
                  error={errorOf("nameFr")}
                  {...bind("nameFr")}
                />
              </PairField>
              <PairField legend={t("editor.description")}>
                <Textarea
                  label={t("editor.descriptionEn")}
                  rows={4}
                  error={errorOf("descriptionEn")}
                  {...bind("descriptionEn")}
                />
                <Textarea
                  label={t("editor.descriptionFr")}
                  lang="fr"
                  rows={4}
                  error={errorOf("descriptionFr")}
                  {...bind("descriptionFr")}
                />
              </PairField>
              <PairField
                legend={t("editor.benefits")}
                hint={t("editor.benefitsHint")}
              >
                <Textarea
                  label={t("editor.benefitsEn")}
                  rows={4}
                  error={errorOf("benefitsEn")}
                  {...bind("benefitsEn")}
                />
                <Textarea
                  label={t("editor.benefitsFr")}
                  lang="fr"
                  rows={4}
                  error={errorOf("benefitsFr")}
                  {...bind("benefitsFr")}
                />
              </PairField>
              <PairField legend={t("editor.usage")}>
                <Textarea
                  label={t("editor.usageEn")}
                  rows={3}
                  error={errorOf("usageEn")}
                  {...bind("usageEn")}
                />
                <Textarea
                  label={t("editor.usageFr")}
                  lang="fr"
                  rows={3}
                  error={errorOf("usageFr")}
                  {...bind("usageFr")}
                />
              </PairField>
              <PairField legend={t("editor.precautions")}>
                <Textarea
                  label={t("editor.precautionsEn")}
                  rows={3}
                  error={errorOf("precautionsEn")}
                  {...bind("precautionsEn")}
                />
                <Textarea
                  label={t("editor.precautionsFr")}
                  lang="fr"
                  rows={3}
                  error={errorOf("precautionsFr")}
                  {...bind("precautionsFr")}
                />
              </PairField>
              <Textarea
                label={t("editor.ingredients")}
                hint={t("editor.ingredientsHint")}
                optional
                rows={3}
                error={errorOf("ingredients")}
                {...bind("ingredients")}
              />
            </section>

            <section
              className="grid gap-4 rounded-panel border border-line bg-white p-5 sm:p-6"
              data-sizes
            >
              <div className="grid gap-1">
                <h2 className="font-display text-xl font-semibold text-forest">
                  {t("editor.sizes")}
                </h2>
                <p className="text-sm text-muted">{t("editor.sizesHint")}</p>
              </div>
              <ol className="grid gap-4">
                {sizes.fields.map((field, index) => {
                  const current = watched?.[index];
                  const saved = product?.variants.find(
                    (variant) => variant.id === field.id,
                  );
                  const label = t("editor.size", { number: index + 1 });
                  return (
                    <li
                      key={field.key}
                      className="grid gap-4 rounded-control border border-line p-4"
                      data-size={index}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold">{label}</h3>
                        <IconButton
                          label={t("editor.removeSize", {
                            size: current?.sizeEn || label,
                          })}
                          icon={<Trash2 aria-hidden className="size-5" />}
                          onClick={() => {
                            const wasDefault = current?.isDefault;
                            sizes.remove(index);
                            if (wasDefault && sizes.fields.length > 1) {
                              setValue("sizes.0.isDefault", true, {
                                shouldDirty: true,
                              });
                            }
                          }}
                        />
                      </div>
                      <div className="grid gap-4 sm:grid-cols-3">
                        <Input
                          label={t("editor.sizeEn")}
                          placeholder={t("editor.sizePlaceholder")}
                          error={errorOf(`sizes.${index}.sizeEn`)}
                          {...bind(`sizes.${index}.sizeEn`)}
                        />
                        <Input
                          label={t("editor.sizeFr")}
                          lang="fr"
                          error={errorOf(`sizes.${index}.sizeFr`)}
                          {...bind(`sizes.${index}.sizeFr`)}
                        />
                        <Input
                          label={t("editor.price")}
                          inputMode="numeric"
                          autoComplete="off"
                          optional
                          error={errorOf(`sizes.${index}.price`)}
                          {...bind(`sizes.${index}.price`)}
                        />
                      </div>
                      <div className="flex flex-wrap gap-x-6 gap-y-3">
                        <label className="flex min-h-11 items-center gap-2 font-semibold">
                          <input
                            type="radio"
                            name="default-size"
                            className="size-5 accent-leaf"
                            checked={Boolean(current?.isDefault)}
                            onChange={() =>
                              sizes.fields.forEach((_, other) =>
                                setValue(
                                  `sizes.${other}.isDefault`,
                                  other === index,
                                  { shouldDirty: true },
                                ),
                              )
                            }
                          />
                          {t("editor.default")}
                        </label>
                        <Checkbox
                          label={t("editor.available")}
                          {...check(`sizes.${index}.available`)}
                        />
                        <Checkbox
                          label={t("editor.trackStock")}
                          hint={t("editor.trackStockHint")}
                          {...check(`sizes.${index}.trackStock`)}
                        />
                      </div>
                      {current?.trackStock && (
                        <div className="grid gap-4 sm:grid-cols-2">
                          {saved ? (
                            saved.trackStock ? (
                              <StockAdjust
                                variantId={saved.id}
                                stock={saved.stock}
                              />
                            ) : (
                              <p className="text-sm text-muted">
                                {t("status.saveFirst")}
                              </p>
                            )
                          ) : (
                            <Input
                              label={t("editor.startingStock")}
                              inputMode="numeric"
                              autoComplete="off"
                              error={errorOf(`sizes.${index}.stock`)}
                              {...bind(`sizes.${index}.stock`)}
                            />
                          )}
                          <Input
                            label={t("editor.lowStockAt")}
                            hint={t("editor.lowStockHint")}
                            inputMode="numeric"
                            autoComplete="off"
                            optional
                            error={errorOf(`sizes.${index}.lowStockAt`)}
                            {...bind(`sizes.${index}.lowStockAt`)}
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
              {sizes.fields.length === 0 && (
                <p className="text-warning">{t("editor.noSizes")}</p>
              )}
              {sizes.fields.length < MAX_SIZES && (
                <Button
                  variant="secondary"
                  className="w-fit"
                  onClick={() =>
                    sizes.append(emptySize(sizes.fields.length === 0))
                  }
                >
                  <Plus aria-hidden className="size-5" />
                  {t("editor.addSize")}
                </Button>
              )}
            </section>

            {product ? (
              <PhotoManager
                productId={product.id}
                productName={{
                  en: product.nameEn,
                  fr: product.nameFr || product.nameEn,
                }}
                images={product.images}
              />
            ) : (
              <p className="rounded-panel border border-dashed border-edge p-5 text-muted">
                {t("editor.photosAfterSave")}
              </p>
            )}
          </div>
        </div>

        {/* Always in reach: the save bar sits at the bottom of the screen. */}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur lg:left-64">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <p
              className="text-sm font-semibold"
              role="status"
              data-dirty={dirty || undefined}
            >
              {dirty ? t("editor.unsaved") : t("editor.allSaved")}
            </p>
            <Button type="submit" loading={save.pending}>
              {t("editor.save")}
            </Button>
          </div>
        </div>
      </fieldset>
    </form>
  );
}
